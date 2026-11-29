# Algorithmic Feed Blocker – Technical Overview

Firefox MV3 extension. The design goal is that almost everything is **data** (rules) plus a
**pure function** (`plan`) that turns rules + settings + URL into a description of effects,
and a thin **content script** that applies that description.

## Layout
- `static/`: `manifest.json`, `popup.html`, `manager.html` (includes the Help text), `ui.css` (copied into `dist/`).
- `src/types.ts`: the data model (`Site`, `Rule`, `Target`, `Settings`, `Plan`).
- `src/sites.ts`: built-in sites and rules, in the same format users write. Small helpers (`classEnds`, `tiktokNav`) only build data.
- `src/core.ts`: pure logic: host/path matching, `isEnabled` (toggles per id prefix, `defaultOff`), `plan`,
  `effectiveSites`/`effectiveRules` (built-ins with the user's `siteOverrides`/`overrides` applied, plus user sites and
  rules), site `exclude` lists, address coverage (`covers`/`uncovered`), validation. Unit-tested.
- `src/suggest.ts`: pure selector suggestion for the element picker. Unit-tested.
- `src/settings.ts`: defaults, load/save/watch (`storage.local.get(defaults)` fills in defaults), `allSites`/`allRules`.
- `src/background.ts`: registers content scripts for every address the manifest doesn't cover (user sites, and
  addresses added to built-in sites) once Firefox grants it (`optional_host_permissions` +
  `scripting.registerContentScripts`; `uncovered` in core decides which).
- `src/content.ts`: content script (isolated world).
- `src/page.ts`: page-world script (`world: "MAIN"`): media guard and navigation hook.
- `src/shorts.ts`: YouTube Shorts redirect/prompt. `src/ui.ts`: notice and Shorts prompt. `src/picker.ts`: in-page element picker.
- `src/popup.ts`: toolbar popup (switches for the current site, all-sites list, picker button).
- `src/manager.ts`: options page: site/rule editor, add sites, General, Import/Export, Help. Hash-routed.
- `src/ui/dom.ts`: shared view helpers. Both pages are Elm-style: one state value, `render()` rebuilds the DOM
  from it, `update()` saves and re-renders.
- `tests/*.test.ts`: unit tests (Node's built-in TS support). `tests/css-fixtures.ts`: browser fixture page for selector semantics.

## Runtime flow
1. At `document_start`, `content.ts` finds the site for the host, computes `plan(...)` with default
   settings and injects one `<style>`, so feeds are hidden before first paint. Real settings load
   asynchronously, re-resolve the site (its addresses may be edited or this host excluded; then the plan is `idle`)
   and re-plan. Sites only known from settings start after they load.
2. On every route change (`afb:navigate` from `page.ts`'s `pushState`/`replaceState` hook, `popstate`, or
   a pathname change seen by the MutationObserver), the plan is recomputed and applied: the stylesheet text,
   the `data-afb-mute` attribute on `<html>`, the notice, and Shorts handling.
3. The MutationObserver otherwise only does cheap work: it compares the pathname and, if the route has any,
   runs JS targets (text filters, `remove`) and injects styles into matching shadow roots.

## Targets
- A target is a pipeline: find `css` matches (inside `shadow` roots), keep those passing `text`/`notText`,
  step `up` to an ancestor, then hide (or `remove`), optionally with every following sibling (`andAfter`).
- Pure CSS targets (`css`, optionally `andAfter` and `up`) go into the stylesheet: zero JS cost.
- JS targets (`text`, `notText`, `action: "remove"`) are evaluated in the MutationObserver callback, which runs
  before paint. Hidden matches get `data-afb-hidden` (or `="after"` for `andAfter`); the stylesheet hides those.
- `shadow` targets get the same CSS injected into the host's shadow root (`openOrClosedShadowRoot`).
- A target's own `paths` override its rule's pages. Selectors that can only match one page (e.g. YouTube's
  `[page-subtype="home"]`) use `*`, so they stay hidden while a single-page app is still swapping pages.

## Messages
The content script answers `count` (how many elements each target would act on, via the same `resolve` the
JS pass uses, plus the tab's path) and `pick` (start the picker; sent by the popup and the manager).

## Media guard
`page.ts` runs in the page's JS world, so its patches are the ones the site calls. While `<html>` has
`data-afb-mute`, it blocks `HTMLMediaElement.play()`, pauses `autoplay` via a capturing `play` listener,
suspends `AudioContext`s, and sweeps every 250 ms to pause any media (in the DOM or detached but tracked via
`src`/`load`) that started another way. It also runs in same-origin frames, so media created with an iframe's
pristine prototypes obeys the top page's mute state.
