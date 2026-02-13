# Algorithmic Feed Blocker (Firefox)

Minimal Firefox extension that blocks algorithmic/recommended feeds on X (Twitter), Reddit, YouTube, TikTok, and Instagram. It uses a small content script plus an optional in-page notice and a popup for settings.

## AI-assisted project notice
This project is intentionally AI-assisted ("vibe coded"). See `overview.md` for onboarding and `AGENTS.md` for agent-specific rules.

## What it does
- **Blocks feeds** by combining CSS-based hiding with targeted DOM removal rules.
- **Stops autoplay** on blocked surfaces (pause, mute, clear sources, reload).
- **Prevents flashes** during SPA navigation with a short nav-hold window.
- **No network calls**; settings stored only in `browser.storage.local`.

## Supported surfaces
- **X/Twitter**: For You timeline (leaves Following intact).
- **Reddit**: frontpage-style feeds (`/`, `/best`, `/hot`, `/new`, `/top`, `/rising`, `/r/all`, `/r/popular`).
- **YouTube**: home recommendations; watch-page "Up next" sidebar (desktop + mobile);
  shorts redirects handled per your settings.
- **TikTok**: For You feed.
- **Instagram**: home feed, Explore, Reels, and video pages.

## How it works (high level)
- **Host routing** is in `src/hostRegistry.ts` (matchers, prime flags, handler wiring).
- **Rule engine + monad builder** are in `src/selectorRules.ts`. The `m()` builder supports
  chainable steps (`select`, `parent`, `children`, `closest`, `filter`, `first`, `last`, `nth`)
  and actions (`hide`, `remove`, `stopMedia`, `removeFirstChild`, `once`, `whenState`).
- **Selectors** live in `src/hostRules.ts` using the fluent monad syntax, keeping host handlers thin.
- **CSS flags** (`data-algoblock-*`) hide major surfaces without JS-heavy DOM traversal.

## Settings (popup)
- Show in-page notice.
- Notice auto-hide duration (0 keeps it visible).
- YouTube Shorts mode: prompt / home / watch.
- Shorts prompt duration.
- Theme: system / light / dark.

## Install (temporary load)
1) Generate `content.js` (recommended: `nix develop -c npm run build`).
2) Open Firefox and go to `about:debugging#/runtime/this-firefox`.
3) Click **Load Temporary Add-on…** and select `manifest.json`.
4) Keep the tab open while testing; Firefox unloads temporary add-ons after restart.

## Development
- Recommended Nix dev shell: `nix develop` (provides Node.js, TypeScript, esbuild, zip).
- Build: `nix develop -c npm run build` (typecheck + bundle via esbuild).
- Package XPI: `nix develop -c npm run pack` (creates `algorithmic-feed-blocker.xpi`).
- Tests: `nix develop -c npm run test` (Node built-in test runner).
- Non-Nix fallback: `npm install` once, then `npm run build`.

## Repo notes
- `content.js` is generated; do not hand-edit it.
- Build artifacts (`content.js`, `.xpi`) are intentionally ignored by git.

Remove the add-on to return sites to normal behavior.
