# Algorithmic Feed Blocker – Technical Overview

Firefox MV3 extension. The design goal is that almost everything is **data** (rules) plus a
**pure function** (`plan`) that turns rules + settings + URL into a description of effects,
and a thin **content script** that applies that description.

## Layout
- `static/`: `manifest.json`, `settings.html`, `settings.css` (copied into `dist/`).
- `src/types.ts`: the data model (`Site`, `Rule`, `Target`, `Settings`, `Plan`).
- `src/sites.ts`: built-in sites and rules. Small helpers (`classEnds`, `parentOf`) only build selector strings.
- `src/core.ts`: pure logic: host/path matching, `isEnabled` (toggles per id prefix, `defaultOff`), `plan`, rule validation. Unit-tested.
- `src/settings.ts`: defaults, load/save/watch (`storage.local.get(defaults)` fills in defaults).
- `src/content.ts`: content script (isolated world).
- `src/page.ts`: page-world script (`world: "MAIN"`): media guard and navigation hook.
- `src/shorts.ts`: YouTube Shorts redirect/prompt. `src/ui.ts`: notice and Shorts prompt.
- `src/panel.ts`: the settings UI, used as both toolbar popup and options page. Elm-style: one state,
  `render()` rebuilds the DOM from it, `update()` saves and re-renders. One tab per site (opens on the current
  site's tab), feature switches with nested options, custom rules per site, and a ⚙ tab for general settings.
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
`data-afb-mute`, it blocks `HTMLMediaElement.play()`, pauses `autoplay` via a capturing `play` listener,
suspends `AudioContext`s, and sweeps every 250 ms to pause any media (in the DOM or detached but tracked via
`src`/`load`) that started another way. It also runs in same-origin frames, so media created with an iframe's
pristine prototypes obeys the top page's mute state.
