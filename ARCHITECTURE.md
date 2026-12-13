# Architecture

The extension is mostly data. Sites and rules are plain JSON-shaped values; one pure function turns them, the
settings and the current address into a description of what the page should look like; a thin content script
applies that description.

```
sites + rules + settings + URL ──plan()──▶ Plan { css, shadow, targets, js, mute, message, shorts }
                                                │
                    content.ts: <style>, data-afb-mute, notice, Shorts, JS targets
                                                │
                       page.ts (page world): blocks media while data-afb-mute is set
```

## Data

All types are in [`src/types.ts`](src/types.ts).

- **Site**: `id`, `name`, `hosts` (`example.com` or `*.example.com`), optional `exclude` hosts and `note`.
- **Rule**: `id` (`<site>.<name>`), `site`, `paths` (page patterns), `targets`, and optional `label`, `hint`, `mute`,
  `message` and `defaultOff`. Built-in rules may also carry `special` behaviour (the Shorts redirect), which user
  data can't set. A rule whose id extends another's (`youtube.shorts.channels`) is its sub-rule: the parent's switch
  governs it, and the settings UI shows it nested under the parent.
- **Target**: one thing to hide, as a pipeline. Find `css` matches (inside the `shadow` roots of a host selector, if
  set), keep those whose text passes `text`/`notText`, step `up` to an ancestor, then hide it, or `remove` it,
  optionally with every following sibling (`andAfter`). A target's own `paths` replace its rule's.
- **Settings**: switches (`toggles`, by id prefix, so `tiktok` governs `tiktok.*`), the user's `sites` and `custom`
  rules, edits to built-ins (`siteOverrides`, `overrides`, keyed by id; reset means deleting the entry), plus General
  options, among them an optional `lock` (a PIN hash). Stored flat in `storage.local`; `get(defaults)` fills in
  anything missing, so new keys need no migration.

Built-in sites and rules live in [`src/sites.ts`](src/sites.ts), written in exactly the format users edit. Anything
that comes from storage or an import is validated (`isSite`, `isRule`, `isTarget`) before use.

## Modules

| File | Role |
| --- | --- |
| `core.ts` | Pure logic: host and page matching, switches, `plan`, merging built-ins with user data, validation. No DOM or browser APIs; unit-tested. |
| `sites.ts` | Built-in sites and rules. |
| `settings.ts` | Defaults, load/save/watch, the effective site and rule lists. |
| `content.ts` | Content script: applies plans, follows navigation, runs JS targets, answers the settings page. |
| `page.ts` | Page-world script: media guard and navigation events. |
| `background.ts` | Registers content scripts for addresses the manifest doesn't cover. |
| `popup.ts`, `manager.ts`, `ui/dom.ts` | The toolbar popup and the settings page. |
| `lock.ts` | The settings lock for both: PIN hashing and checking, the shared temporary unlock. |
| `picker.ts`, `suggest.ts` | The in-page element picker; `suggest` is the pure, tested selector heuristic. |
| `shorts.ts`, `ui.ts` | YouTube Shorts redirect and prompt; the in-page notice. |

## Content script

At `document_start` the content script finds the site for the host and applies a plan built from default settings,
so the stylesheet is there before the first paint. When the real settings load, it resolves the site again (its
addresses may have been edited, or this host excluded, in which case the plan is empty) and re-plans.

It re-plans whenever the path changes: on `afb:navigate` (dispatched by `page.ts` from `pushState`/`replaceState`), on
`popstate`, or when the MutationObserver sees a new pathname. Otherwise the observer only does cheap work. It
injects styles into new shadow roots and runs the few targets that need JS.

- Targets with only `css`, `up`, `andAfter` and `paths` compile to CSS (`up` becomes `:has(> * > …)`) and cost
  nothing at runtime.
- Targets with `text`, `notText` or `remove` go through `resolve()`, which runs inside the observer callback, before
  paint. Matches get `data-afb-hidden`, which the stylesheet hides.
- Single-page sites change the URL first and keep the old page on screen until the new one is ready (Reddit: a second
  or more). So on navigation, in the same task as the re-plan, everything the old plan's `targets` hid is marked
  `data-afb-hidden="stale"`. The site's own teardown removes those elements; a timer releases any it keeps (3 s), in
  case it reuses them on the new page. Selectors that can only match one page can still use `paths: ["*"]`, which
  needs no timer.

The settings page asks the content script for `count`, which runs each target through the same `resolve()` and
returns the tab's path. It can also send `pick`, which starts the picker.

## Media guard

`page.ts` runs in the page's own JS world, so its patches are the functions the site actually calls. While the top
document's `<html>` has `data-afb-mute`, it:

- rejects `play()`;
- pauses `autoplay` media through a capturing `play` listener;
- suspends `AudioContext`s;
- sweeps every 250 ms for anything that started another way, including detached elements it has seen through their
  `src` or `load()`.

It also runs in same-origin frames, which sites use to get unpatched prototypes.

## Addresses and permissions

The manifest's content scripts cover the built-in sites' domains. Any other address needs Firefox's permission
(`optional_host_permissions`): a user site, or an address added to a built-in site such as a mirror. Once that's
granted, `background.ts` registers the same two scripts for it with `scripting.registerContentScripts`.
`uncovered()` in core decides which addresses need this. A unit test keeps the manifest and the built-in sites in
sync.

## Settings UI

The popup and the settings page share one pattern. There is a single state value, `render()` rebuilds the DOM from it
(`replace` keeps focus), and `update()` saves a settings patch and re-renders. The rule editor writes into a draft
copy while you type and only re-renders on structural changes. The Help text is static HTML in
`static/manager.html`.

While a `lock` is set, the pages disable every control whose change `loosens()` (core) says could block less: the
switches of things that are on (asked per switch, by trying the toggle), the Shorts options, editing, deleting, import
and reset. Switching things on and adding things stay enabled. `update()` refuses such patches anyway, as a backstop,
and flows with side effects (removing a site's permissions) check with `guarded()` before acting. The PIN, entered in
General, unlocks for a chosen number of minutes; that's kept in `storage.session`, so the popup and the settings page
share it and quitting Firefox locks again. The lock only guards against impulses, not someone with the browser's
developer tools; Help explains the Firefox policies that close those gaps.

## Tests

- `tests/core.test.ts` and `tests/suggest.test.ts` run on Node's built-in TypeScript support (`npm test`). They cover
  matching, switches, planning, built-in rule validity, overrides, address coverage and selector suggestions.
- `tests/css-fixtures.ts` writes a page of small DOM fixtures with the planned CSS applied. Opening it in Firefox
  checks that each selector hides exactly what it should.
