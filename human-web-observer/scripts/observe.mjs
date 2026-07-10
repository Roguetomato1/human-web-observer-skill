#!/usr/bin/env node

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { access, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";

const usage = `Usage:
  node scripts/observe.mjs <url> [--output <dir>] [--wait-ms <ms>]
    [--samples <count>] [--interval-ms <ms>] [--headed]
  node scripts/observe.mjs --self-check`;

function parseArgs(argv) {
  if (argv.includes("--self-check")) return { selfCheck: true };
  const options = {
    url: argv[0],
    output: path.resolve(`web-observation-${Date.now()}`),
    waitMs: 1500,
    samples: 1,
    intervalMs: 3000,
    headed: false,
  };

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--headed") {
      options.headed = true;
      continue;
    }
    const key = {
      "--output": "output",
      "--wait-ms": "waitMs",
      "--samples": "samples",
      "--interval-ms": "intervalMs",
    }[arg];
    if (!key || argv[i + 1] === undefined) throw new Error(`Unknown or incomplete option: ${arg}`);
    options[key] = key === "output" ? path.resolve(argv[++i]) : Number(argv[++i]);
  }

  if (!options.url) throw new Error(usage);
  const url = new URL(options.url);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http:// and https:// URLs are allowed");
  for (const key of ["waitMs", "samples", "intervalMs"]) {
    if (!Number.isInteger(options[key]) || options[key] < (key === "samples" ? 1 : 0)) {
      throw new Error(`${key} must be ${key === "samples" ? "a positive" : "a non-negative"} integer`);
    }
  }
  return options;
}

async function inspectPage(page) {
  return page.evaluate(() => {
    const limit = (value, size = 500) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, size);
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    };
    const describe = (element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName.toLowerCase(),
        role: element.getAttribute("role") || undefined,
        label: limit(element.getAttribute("aria-label") || element.innerText || element.getAttribute("alt"), 240),
        rect: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
      };
    };
    const take = (selector, count = 40) => [...document.querySelectorAll(selector)].filter(visible).slice(0, count);
    const media = {
      images: take("img", 30).map((element) => ({
        ...describe(element),
        alt: limit(element.alt, 240),
        src: limit(element.currentSrc || element.src, 500),
      })),
      videos: take("video", 10).map((element) => ({
        ...describe(element),
        paused: element.paused,
        muted: element.muted,
        currentTime: Number(element.currentTime.toFixed(2)),
        duration: Number.isFinite(element.duration) ? Number(element.duration.toFixed(2)) : null,
        src: limit(element.currentSrc || element.src, 500),
      })),
      audio: take("audio", 10).map((element) => ({
        ...describe(element),
        paused: element.paused,
        muted: element.muted,
        currentTime: Number(element.currentTime.toFixed(2)),
      })),
      iframes: take("iframe", 20).map((element) => ({
        ...describe(element),
        title: limit(element.title, 240),
        src: limit(element.src, 500),
      })),
    };
    const semanticPattern = /\b(ad|ads|advert|advertisement|banner|sponsor|sponsored|comment|comments|chat|danmaku|livestream|live)\b/i;
    const semanticClues = [...document.querySelectorAll("[id], [class], [aria-label]")]
      .filter(visible)
      .map((element) => ({ element, signal: `${element.id} ${element.className} ${element.getAttribute("aria-label") || ""}`.replace(/[-_:]/g, " ") }))
      .filter(({ signal }) => semanticPattern.test(signal))
      .slice(0, 30)
      .map(({ element, signal }) => ({ ...describe(element), signal: limit(signal, 240) }));
    const controls = take("a[href], button, input, select, textarea", 60).map((element) => ({
      ...describe(element),
      type: element.getAttribute("type") || undefined,
      href: element instanceof HTMLAnchorElement ? limit(element.href, 500) : undefined,
      disabled: "disabled" in element ? element.disabled : undefined,
    }));

    return {
      capturedAt: new Date().toISOString(),
      url: location.href,
      title: document.title,
      viewport: { width: innerWidth, height: innerHeight, scrollX, scrollY },
      visibleText: limit(document.body?.innerText, 15000),
      headings: take("h1, h2, h3", 50).map(describe),
      landmarks: take("header, nav, main, aside, footer, [role='dialog'], [role='banner'], [role='main'], [role='complementary']", 40).map(describe),
      controls,
      media,
      semanticClues,
    };
  });
}

async function observe(options) {
  await mkdir(options.output, { recursive: true });
  const browser = await chromium.launch({ headless: !options.headed });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(options.url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(options.waitMs);
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});

    const samples = [];
    for (let index = 0; index < options.samples; index += 1) {
      if (index > 0) await page.waitForTimeout(options.intervalMs);
      const screenshot = `viewport-${String(index + 1).padStart(3, "0")}.png`;
      await page.screenshot({ path: path.join(options.output, screenshot), animations: "disabled" });
      samples.push({ screenshot, ...(await inspectPage(page)) });
    }
    const fullPageScreenshot = "full-page.png";
    await page.screenshot({ path: path.join(options.output, fullPageScreenshot), fullPage: true, animations: "disabled" });
    const result = {
      requestedUrl: options.url,
      fullPageScreenshot,
      samples,
    };
    await writeFile(path.join(options.output, "observation.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8");
    return result;
  } finally {
    await browser.close();
  }
}

async function selfCheck() {
  const server = createServer((_, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html><html><head><title>Observer self-check</title></head><body>
      <header><strong>Demo site</strong></header><main><h1>Visible headline</h1>
      <section class="sponsored-banner">Sponsored banner</section>
      <video aria-label="Demo video"></video><section class="live-comments">Live comments <span id="tick">0</span></section>
      </main><script>setInterval(() => document.querySelector('#tick').textContent++, 50)</script></body></html>`);
  });
  const output = await mkdtemp(path.join(tmpdir(), "human-web-observer-"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address();
    const result = await observe({
      url: `http://127.0.0.1:${port}`,
      output,
      waitMs: 100,
      samples: 2,
      intervalMs: 100,
      headed: false,
    });
    const saved = JSON.parse(await readFile(path.join(output, "observation.json"), "utf8"));
    assert.equal(saved.samples[0].title, "Observer self-check");
    assert.equal(saved.samples[0].media.videos.length, 1);
    assert(saved.samples[0].semanticClues.some(({ signal }) => /comments/i.test(signal)));
    assert.notEqual(saved.samples[0].visibleText, saved.samples[1].visibleText);
    await Promise.all([result.fullPageScreenshot, ...result.samples.map(({ screenshot }) => screenshot)].map((file) => access(path.join(output, file))));
    console.log("Self-check passed: screenshots, dynamic samples, DOM evidence, and media evidence are valid.");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(output, { recursive: true, force: true });
  }
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.selfCheck) await selfCheck();
  else {
    await observe(options);
    console.log(`Observation saved to ${options.output}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
