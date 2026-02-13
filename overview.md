# Algorithmic Feed Blocker – Project Overview

Purpose: a Firefox MV2 extension that hides algorithmic/recommended feeds on X (Twitter), Reddit, YouTube, TikTok, and Instagram. It adds minimal UI (toolbar popup and optional in-page notice) and avoids all network traffic.

## Repository layout
- `manifest.json`: MV2 manifest; injects `content.js` at `document_start` on the target hosts; requests only `storage`; ships the popup as `browser_action`.
- `content.js`: single bundled content script used by the manifest. Generated from the TypeScript sources via `tsc` (`outFile`). Do not edit directly; rebuild from `src/`.
- `src/`: modular TypeScript sources that map to the content script.
  - `content.ts`: entry point that wires scheduling, routing, notice handling, settings, and host detection.
  - `dom.ts`: DOM utilities (`setAttr`, `appendToRoot`, `injectStyle`).
  - `style.ts`: namespaced CSS string applied to `documentElement`.
  - `settings.ts`: defaults, load/save wiring to `browser.storage.local`, and in-memory settings cache.
  - `prompt.ts`: lightweight in-page prompt component (used for YouTube Shorts flow).
  - `location.ts`: URL helpers (normalized `pathname`).
  - `selectorRules.ts`: selector rule engine (chainable steps + hide/remove/stop actions).
  - `hostRules.ts`: per-host rule sets (selectors for remove/stop actions).
  - `hostRegistry.ts`: host detection + prime flags + handler wiring.
  - `hosts/`: per-site handlers (`youtube.ts`, `x.ts`, `reddit.ts`, `tiktok.ts`, `instagram.ts`).
- `popup.html/css/js`: toolbar popup that edits settings in `browser.storage.local`.
- `package.json` + `tsconfig.json`: TypeScript build setup (`npm run build` → `tsc` bundles to `content.js`).
- `algorithmic-feed-blocker.xpi`: packaged add-on.

## Runtime flow (content script)
1. Host detection via regex on `location.hostname` to choose a handler (X, Reddit, YouTube, TikTok, Instagram). Unknown hosts clear all flags and notices.
2. Global style injected (`injectStyle`) defines `data-algoblock-*` selectors that hide feed surfaces and style the notice/prompt.
3. A persistent notice element (`#algoblock-notice`) is created on demand. `setNotice` only shows when `settings.showNotice` is true and a handler returns a non-empty message; it auto-hides after `noticeDurationSec` (unless set to 0).
4. Scheduling:
   - `update()` runs host handler and updates notice/attributes.
   - Heartbeat intervals: 1.2s steady plus a 200ms burst for the first 5s after init to catch SPA churn.
   - A `MutationObserver` on `documentElement` subtree triggers `scheduleUpdate` (rAF-throttled).
   - Navigation hooks: `pageshow`, `popstate`, `hashchange`, `DOMContentLoaded`, `readystatechange`, and patched `history.pushState/replaceState` call `startNavHold` (adds `data-algoblock-navhold`) and prime blocking to avoid flashes during SPA route changes.
   - `beforeunload` cleans intervals/observer.
5. Settings are loaded from `browser.storage.local` before starting intervals; storage `onChanged` listener reapplies settings and re-runs `update`. Fallback to defaults if storage is unavailable.
6. `primeBlocking()` sets all relevant `data-algoblock-*` attributes for the detected host immediately on load/nav to hide feeds before handler logic finishes.

## DOM utilities and markers
- `setAttr(name, active)`: toggles empty data attributes on `documentElement`; CSS uses these to hide specific host elements.
- `injectStyle(id, css)`: ensures a single `<style>` tag with the provided CSS is attached to `documentElement`.
- `selectorRules.ts`: rule engine that can `hide`, `remove`, or `stop-media` for elements targeted by chainable steps (`select`, `parent`, `children`, `closest`, etc.).
- Marker attributes: `data-algoblock-x-for-you`, `data-algoblock-reddit-home`, `data-algoblock-youtube-home`, `data-algoblock-youtube-watch`, `data-algoblock-youtube-shorts`, `data-algoblock-tiktok-recs`, `data-algoblock-instagram-feed`, `data-algoblock-navhold`.

## Host handlers (return status message or empty string)
- **X/Twitter (`hosts/x.ts`)**: Detects home timeline and whether the active tab is “Following”; blocks (sets `data-algoblock-x-for-you`) unless on Following. Applies removal rules (see `hostRules.ts`) to prevent bleed-through. Message: `“For You blocked.”`
- **Reddit (`hosts/reddit.ts`)**: Identifies frontpage-style paths (`/`, `/best`, `/hot`, `/new`, `/top`, `/rising`, `/r/all`, `/r/popular`). Sets `data-algoblock-reddit-home` and applies removal rules (see `hostRules.ts`). Message: `“Front page blocked.”`
- **YouTube (`hosts/youtube.ts`)**:
  - Shorts interception: if on `/shorts/{id}`, redirect according to `settings.shortsRedirectMode` (`watch` → `watch?v={id}`; `home`/`prompt` → store ID in `sessionStorage` under `algoblockPendingShortId` and redirect to home). When landing on home with a pending ID, mode `watch` auto-opens the watch page; mode `prompt` shows the in-page prompt (`createPrompt`); mode `home` simply clears the pending ID.
  - Home block (path `/`, `/feed/explore`, `/feed/what_to_watch`, `/feed/today`): set `data-algoblock-youtube-home`, apply removal/stop-media rules for home selectors, message `“Recommendations blocked.”`
  - Watch page block (`/watch`): set `data-algoblock-youtube-watch`, hide related/up-next/merch/autoplay sidebars (desktop + mobile), message `“Up next blocked.”`
  - `data-algoblock-youtube-shorts` is primed during nav holds to hide Shorts containers during SPA transitions; CSS hides numerous Shorts-specific elements.
- **TikTok (`hosts/tiktok.ts`)**: Treats `/` or `/foryou*` as the For You feed. Sets `data-algoblock-tiktok-recs`, applies stop-media rules for videos/audio/canvas, message `“For You blocked.”`
- **Instagram (`hosts/instagram.ts`)**: Blocks feed-like routes (`/`, `/explore*`, `/reels*`, `/video*`) unless in DMs (`/direct*`). Sets `data-algoblock-instagram-feed`, message `“Feed blocked.”`

## Styling (`src/style.ts`)
- Notice: dark pill centered at top with high z-index; hidden via `.hidden`.
- Shorts prompt: fixed top-right card with progress bar, Open/Dismiss buttons, and auto-hide animation tied to prompt duration.
- Host CSS selectors hide feed containers, timelines, Shorts components, Reddit sort UIs, TikTok feeds/sidebars/skeletons, Instagram feed roots, and applies `data-algoblock-navhold` to temporarily hide YouTube content during nav holds.

## Settings and popup
- Settings schema (`settings.ts` & popup):
  - `showNotice` (bool, default `false`)
  - `noticeDurationSec` (number, default `5`; `0` keeps notice visible)
  - `shortsRedirectMode` (`"prompt" | "home" | "watch"`, default `"prompt"`)
  - `shortsPromptDurationSec` (number, default `8`)
- `loadSettings()` and `wireSettings()` use `browser.storage.local`; defensive against missing APIs and promise/callback differences.
- Popup (`popup.js/html/css`): reads settings on DOMContentLoaded, populates controls, validates numbers, saves changes to storage, and shows a transient “Saved” status.

## Build and development
- Recommended: `nix develop` (provides Node.js + TypeScript).
- Build bundle: `nix develop -c npm run build` (typecheck + bundle via esbuild) – outputs `content.js` from `src/content.ts`.
- Package XPI: `nix develop -c npm run pack` (creates `algorithmic-feed-blocker.xpi`).
- Non-Nix fallback: `npm install` once, then `npm run build`.
- Tests: `nix develop -c npm run test` (uses Node's built-in test runner).
- Package for Firefox: `zip -r algorithmic-feed-blocker.xpi manifest.json content.js popup.html popup.js popup.css` (same command with `.zip` if you prefer). Keep `content.js` freshly built before zipping; the manifest only references that file.
- Temporary install: load `manifest.json` via `about:debugging#/runtime/this-firefox` in Firefox. The packaged `.xpi` is also present for quick loading.

## Notable implementation details / gotchas
- `navHold` window (default 1200ms) hides YouTube containers during SPA navigation to prevent recommendation flashes; it is extended on nav events and patched history calls.
- `suppressed` notice logic prevents repeated re-show of the same message immediately after auto-hide.
- The `stop-media` rule action aggressively clears sources to prevent autoplay audio even if elements briefly appear.
- Shorts flow uses `sessionStorage` so pending IDs are per-tab and cleared once handled.
- `content.js` is generated from `src/`; rebuild before shipping or packaging.

This overview should give enough context for continuing development (e.g., adding hosts, refining selectors, or extending the settings/prompt behavior).
