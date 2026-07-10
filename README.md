# Human Web Observer Skill

A small Codex skill that makes an agent inspect the rendered page, not just its source.

It combines real Chromium screenshots, repeated samples, visible DOM text, page regions, controls, media state, and semantic clues so the agent can report what a person would actually see. It is useful for visual layouts, banners, videos, livestreams, comments, chat, ads, dashboards, and other dynamic pages.

## Install

Copy `human-web-observer` into your Codex skills directory:

```bash
git clone https://github.com/Roguetomato1/human-web-observer-skill.git
cp -R human-web-observer-skill/human-web-observer ~/.codex/skills/
cd ~/.codex/skills/human-web-observer
npm install
npx playwright install chromium
```

Then invoke it with a prompt such as:

```text
Use $human-web-observer to inspect this livestream page and tell me what is visibly happening, what the comments are focused on, and which parts you could not observe.
```

## Verify

```bash
cd human-web-observer
npm install
npx playwright install chromium
npm run check
```

The check uses a local page; it does not contact an external website.

## What it does not pretend to do

- A screenshot samples a moment; it is not continuous video understanding.
- Audio is not analyzed unless another tool transcribes it.
- Login walls, CAPTCHAs, paywalls, DRM-black video frames, and inaccessible content are reported, not bypassed.
- The bundled script uses a clean browser profile. Use an authorized interactive browser tool when an existing session is required.

## 中文简介

这个 Skill 让 Agent 先通过真实浏览器截图“看网页”，再结合可见文本、页面结构、控件和媒体状态进行判断。它不会仅凭 HTML 猜测直播画面、评论氛围或广告内容，并会明确区分实际看到、DOM 确认、合理推断和无法观察的部分。

## License

MIT
