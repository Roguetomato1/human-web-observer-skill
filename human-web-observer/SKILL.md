---
name: human-web-observer
description: Inspect webpages as a person sees them by combining real-browser screenshots, repeated visual samples, visible DOM text, layout regions, media state, and interaction evidence. Use for URLs where the user asks what is visibly happening, how a page looks, what a video or livestream shows, what comments or ads are present, or when HTML/API extraction alone misses rendered or dynamic content.
---

# Human Web Observer

Observe before interpreting. Never describe visual content from HTML alone.

## Choose the browser

- Use an available interactive browser tool for pages that need an existing login, consent handling, playback controls, scrolling, or targeted screenshots.
- Use `scripts/observe.mjs` for repeatable capture of public pages in a clean Chromium session.
- Report the obstruction instead of bypassing a login wall, CAPTCHA, paywall, or DRM protection.

## Capture a public page

Install the bundled dependency once from this skill directory:

```bash
npm install
npx playwright install chromium
```

Capture one visual state:

```bash
node scripts/observe.mjs "https://example.com" --output output/example
```

Capture dynamic content three times, three seconds apart:

```bash
node scripts/observe.mjs "https://example.com" --output output/example --samples 3 --interval-ms 3000
```

The output contains viewport screenshots, one full-page screenshot, and `observation.json` with visible text, headings, landmarks, controls, media state, and semantic clues such as comments, chat, banners, sponsorship, or live elements.

## Observe like a person

1. Capture the initial viewport before analyzing the DOM.
2. Open each screenshot with the available image-vision tool. Do not merely list the files.
3. Identify the page's visual hierarchy: primary content, surrounding navigation, overlays, sidebars, and calls to action.
4. Inspect `observation.json` to confirm text, links, controls, media state, and structural roles.
5. For video, livestreams, chats, dashboards, or animations, compare at least three samples. State what changed and what remained stable.
6. Use targeted browser screenshots when an important region is too small, hidden below the fold, or visually ambiguous.
7. Reconcile evidence. Prefer visible pixels for appearance and DOM evidence for exact text, URLs, labels, and control state.

## Interact conservatively

- Scroll, expand a visible section, switch a local tab, or start playback only when needed to answer the request.
- Preserve an initial screenshot before dismissing an overlay or changing playback.
- Do not submit forms, post messages, purchase, follow, like, or change account state unless the user explicitly asks.
- Keep captures local when they may contain personal or authenticated content.

## Report evidence, not confidence theater

Separate the result into:

- **Seen:** directly visible in screenshots.
- **Confirmed:** exact details supported by DOM or control state.
- **Inferred:** a cautious interpretation from both sources.
- **Unavailable:** content blocked, off-screen, inaudible, encrypted, or not observed long enough.

For video, describe only sampled moments; do not imply continuous viewing. Mention missing audio unless audio was separately transcribed or analyzed.

## Verify the installation

```bash
npm run check
```

The self-check serves a local dynamic page, captures two states, and verifies its screenshots and DOM/media evidence.
