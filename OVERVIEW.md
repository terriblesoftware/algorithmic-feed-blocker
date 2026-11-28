# Algorithmic Feed Blocker – Technical Overview

Firefox MV3 extension. The design goal is that almost everything is **data** (rules) plus a
**pure function** (`plan`) that turns rules + settings + URL into a description of effects,
and a thin **content script** that applies that description.

## Layout
- `static/`: `manifest.json`, `popup.html`, `options.html`, `popup.css` (copied into `dist/`).
- `src/types.ts`: the data model (`Site`, `Rule`, `Target`, `Settings`, `Plan`).
- `src/sites.ts`: built-in sites and rules. Small helpers (`classEnds`, `parentOf`) only build selector strings.
- `src/core.ts`: pure logic: host/path matching, prefix disabling, `plan`, rule validation. Unit-tested.
- `src/settings.ts`: defaults, load/save/watch (`storage.local.get(defaults)` fills in defaults).
- `src/content.ts`: content script (isolated world).
- `src/page.ts`: page-world script (`world: "MAIN"`): media guard and navigation hook.
- `src/shorts.ts`: YouTube Shorts redirect/prompt. `src/ui.ts`: notice and Shorts prompt.
- `src/form.ts`, `src/popup.ts`, `src/options.ts`: settings UI, bound declaratively via `data-key` / `data-rule` attributes.
- `tests/core.test.ts`: unit tests (Node's built-in TS support). `tests/css-fixtures.ts`: browser fixture page for selector semantics.

## Runtime flow
1. At `document_start`, `content.ts` finds the site for the host, computes `plan(...)` with default
   settings and injects one `<style>`, so feeds are hidden before first paint. Real settings load
   asynchronously and re-plan.
2. On every route change (`afb:navigate` from `page.ts`'s `pushState`/`replaceState` hook, `popstate`, or
   a pathname change seen by the MutationObserver), the plan is recomputed and applied: the stylesheet text,
   the `data-afb-mute` attribute on `<html>`, the notice, and Shorts handling.
3. The MutationObserver otherwise only does cheap work: it compares the pathname and, if the route has any,
   runs JS targets (text filters, `remove`) and injects styles into matching shadow roots.

## Targets
- Pure CSS targets (`css`, optionally `andAfter`) go into the stylesheet: zero JS cost.
- JS targets (`text`, `notText`, `action: "remove"`) are evaluated in the MutationObserver callback, which runs
  before paint. Hidden matches get `data-afb-hidden` (or `="after"` for `andAfter`); the stylesheet hides those.
- `shadow` targets get the same CSS injected into the host's shadow root (`openOrClosedShadowRoot`).

## Media guard
`page.ts` runs in the page's JS world, so its patches are the ones the site calls. While `<html>` has
`data-afb-mute`, it blocks `HTMLMediaElement.play()` (including detached elements), pauses `autoplay` via a
capturing `play` listener, and suspends `AudioContext`s. Turning mute on pauses everything already tracked.
