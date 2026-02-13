# Algorithmic Feed Blocker – Modular TypeScript Rewrite Plan

Note: Current plans live in `ROADMAP.md`. This document reflects the original modular rewrite plan.

## Objectives
- Deterministic blocking across X, Reddit, YouTube, TikTok, Instagram.
- Shorts flow never loads `/shorts`; honors user mode (watch/home/prompt) with an in-page prompt when chosen.
- Modular, typed, well-documented code; easy to debug and extend.
- Minimal performance overhead: scoped observers, light heartbeat only on matched hosts.

## Architecture (modules → bundled `content.js`)
- `settings.ts`: typed settings/defaults; async load (await before first update); change listener.
- `dom.ts`: `setAttr`, `appendToRoot`, `injectStyle` helpers.
- `selectorRules.ts`: chainable selector rules + monad builder with stateful actions.
- `hostRules.ts`: per-host selector rule sets.
- `hostRegistry.ts`: host detection + prime flags + handler wiring.
- `location.ts`: normalized `pathname` helper.
- `prompt.ts`: in-page prompt component (message, actions, auto-dismiss with configurable duration).
- `style.ts`: namespaced CSS string.
- `hosts/`: per-site handlers returning a status message:
  - `youtube.ts`: shorts resolver (desktop + mobile), home/watch blocks, shorts entrypoint hides.
  - `reddit.ts`, `x.ts`, `tiktok.ts`, `instagram.ts`: feed detection + hides.
- `content.ts`: router/scheduler (rAF-throttled mutation observer, ~1s heartbeat), nav hooks (visibilitychange, pageshow, popstate/hashchange, history patch), notice handling.

## Shorts Flow
1) Intercept `/shorts/{id}` immediately. Mode=`watch` → `watch?v={id}`; mode=`home`/`prompt` → store ID, redirect to home.
2) On home with pending ID: mode=`watch` → watch; mode=`home` → clear; mode=`prompt` → show prompt for configured duration, Open → watch, Dismiss → stay home.
3) Hide Shorts entrypoints on home (desktop + mobile). No confirm dialogs.

## Performance & Scheduling
- Observer: documentElement subtree, rAF-throttled; active only on matched hosts.
- Heartbeat: ~1s interval, started after settings load; optional short burst on init.
- Nav hooks: visibilitychange, pageshow, popstate/hashchange, patched history push/replace.
- Avoid redundant updates; central `scheduleUpdate`.

## Settings & UI
- Keys: `showNotice`, `noticeDurationSec`, `shortsRedirectMode`, `shortsPromptDurationSec`.
- Popup: grouped, mobile-friendly; validate numbers (min 1s). Defaults: prompt, 8s.

## Build/Tooling
- `npm run build` performs typecheck + esbuild bundling into `content.js`.

## Testing & Validation
- Unit tests for shorts resolver/host routing (optional harness).
- Manual checklist per host; verify shorts per mode and prompt duration; ensure Shorts tiles hidden.
- Perf sanity: observer/interval active only on matched hosts.

## Migration Steps
1) Implement modules (`settings`, `dom`, `prompt`, `style`, `hosts/*`, `content`).
2) Bundle to `content.js`; update manifest if needed.
3) Manual validation per checklist; adjust selectors.
4) Remove legacy monolith once validated.
