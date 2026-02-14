# Algorithmic Feed Blocker – Technical Overview

Purpose: a Firefox MV2 extension that blocks algorithmic/recommended feeds on X (Twitter), Reddit, YouTube, TikTok, and Instagram. It adds minimal UI (toolbar popup and optional in-page notice) and avoids all network traffic.

## Repository layout
- `manifest.json`: MV2 manifest; injects `algoblock-content.js` at `document_start` on target hosts; requests only `storage`.
- `algoblock-content.js`: bundled content script generated from `src/`. Do not edit directly.
- `src/`: TypeScript sources.
  - `content.ts`: entry point (routing, scheduling, notice, settings).
  - `dom.ts`: DOM utilities (`setAttr`, `appendToRoot`, `injectStyle`).
  - `style.ts`: namespaced UI CSS (notice/prompt only; no feed hiding).
  - `debug.ts`: debug tracing toggle (gates `trace`/`traceShadow`/`assertNonEmpty`).
  - `settings.ts`: defaults + `browser.storage.local` wiring.
  - `prompt.ts`: YouTube Shorts prompt UI.
  - `location.ts`: URL/path helpers.
  - `selectorRules.ts`: public facade; re-exports the selector engine API.
  - `selector/`: selector internals (conditions, builder, steps, resolver).
  - `hostRules.ts`: per-host selector rule sets (data-driven).
  - `hostRegistry.ts`: host detection + handler wiring.
  - `hosts/`: per-site handlers (`x.ts`, `reddit.ts`, `youtube.ts`, `tiktok.ts`, `instagram.ts`).
- `popup.html/css/js`: settings UI for the add-on toolbar.
- `algorithmic-feed-blocker.xpi`: packaged output (generated).

## Runtime flow (content script)
1. Detect host (`hostRegistry.ts`) using hostname regexes.
2. Inject UI CSS (`injectStyle`) for the notice/prompt only (no feed hiding).
3. Load settings once; apply theme and start scheduler.
4. `update()` runs the active host handler, applies rules, and updates notice text.
5. Scheduling: steady heartbeat + short initial burst, plus a `MutationObserver` and navigation hooks.

## Selector engine (structured, typed)
All selectors are **structured conditions**, not raw strings.

### Condition DSL (`cond`)
- `cond.tag("nav")`, `cond.id("main")`, `cond.className("foo")`.
- `cond.attr("aria-label", "Trending")`.
- `cond.empty()` for elements with no child nodes and no text.
- `cond.attrCount(n)` for JS-only attribute count checks (primarily in child-mutation actions).
- `cond.childCount(n)` for JS-only child count checks.
- `cond.attrWord` / `cond.attrDash` for `[attr~=]` / `[attr|=]` matching.
- Structural pseudo‑classes (e.g., `firstChild`, `nthChild`, `firstOfType`) and state pseudo‑classes (e.g., `checked`, `disabled`).
- Prefix/suffix/contains: `cond.attrPrefix`, `cond.attrSuffix`, `cond.attrContains`.
- Composition: `cond.and(...)`, `cond.or(...)`, `cond.not(...)`.
- Descendants: `cond.has(...)` and direct child: `cond.child(...)`.

These compile to CSS selectors internally (e.g., `:has(...)`, `:is(...)`).

### Builder phases (enforced)
- `m()` returns an **entry** builder: only `.root()` is allowed.
- `.root()` yields a **chain** builder: step operations (`select`, `children`, `shadowRoot`, `shadowPath`, `parent`, `closest`, `filter`, `filterAttrCount`, `filterChildCount`, `first`, `last`, `nth`, plus `nextSibling`, `prevSibling`, `siblings`, `trace`, `traceShadow`, `assertNonEmpty`).
- Shadow DOM is explicit: use `shadowRoot()` after selecting a host (no automatic shadow scanning). `shadowPath(...)` is shorthand for stepping through multiple hosts.
- Actions yield an **action** builder: `hide`, `remove`, `stopMedia`, `retainChildren`, `retainChildrenUntil`, `removeChildren`, `removeChildrenUntil`, `removeChildrenAfter`, `branch`, `setState`, `whenState`, `once`.
- `remove()` is **terminal** (no further actions allowed in the chain). Runtime enforcement also stops additional actions after removal.
  - Convenience: `where({ cond, attrRegex, textRegex, hasAttrRegex })` composes multiple filters; `childrenWhere(...)` applies it after `children()`.
  - `whereAll(...)` / `childrenWhereAll(...)` are shorthand for `cond.and(...)`.

### Rule execution model
- Steps are resolved **once per rule**, producing a concrete element set.
- Actions are applied **in order** to each element.
- If an action removes an element, later actions on that element are skipped.

### Regex filters (opt-in)
Regex matching is provided as explicit filter steps that run **after** CSS prefiltering:
- `filterAttrRegex(name, pattern, flags?)`
- `filterTextRegex(pattern, flags?)`
- `filterHasAttrRegex(name, pattern, flags?)`
- `filterAttrCount(count)` for exact attribute counts.
- `filterChildCount(count)` for exact child counts.

### State
- `whenState(key, equals, fn, set?)` gates an action chain based on per-element state.
- `once(key, fn)` is a convenience: it only runs the action chain the first time.
- State is stored on elements as `data-algoblock-state-*` attributes.

Example patterns:
- **One‑time mutation**: prune a tab row only once per element.
- **Two‑pass filtering**: mark keepers with a JS‑only filter (e.g., `filterAttrCount`) and then remove everything else via `removeChildren(not(...))`.

## Host handlers
- **X/Twitter (`hosts/x.ts`)**: blocks For You, Following, Explore, and “Discover more” surfaces; applies conversation cleanup.
- **Reddit (`hosts/reddit.ts`)**: blocks frontpage-style feeds.
- **YouTube (`hosts/youtube.ts`)**: blocks homepage recommendations, Shorts (with prompt option), and up-next/related on watch.
- **TikTok (`hosts/tiktok.ts`)**: blocks For You.
- **Instagram (`hosts/instagram.ts`)**: blocks feed-like routes (excluding DMs).

## Styling
- UI styling is namespaced (`algoblock-*`) and injected at startup.
- Feed blocking is done via DOM removal only (no CSS feed hiding).
- Per-element state is stored on `data-algoblock-state-*` attributes.

## Build/test
- Build: `nix develop -c npm run build` → generates `algoblock-content.js`.
- Package: `nix develop -c npm run pack` → `algorithmic-feed-blocker.xpi`.
- Tests: `XDG_CACHE_HOME=/tmp/xdg-cache nix develop -c npm run test`.

## Documentation
- `README.md`: overview + dev commands.
- `SELECTOR_API.md`: selector DSL/chain reference.
- `ROADMAP.md`: planned work.
- `AGENTS.md`: agent rules and commit conventions.
