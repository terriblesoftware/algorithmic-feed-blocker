# Selector API

This document describes the selector rules API used by the content script. The API is designed for **structured**, composable selectors, with explicit traversal steps and actions.

## Mental model
- A rule is **steps + actions**.
- Steps resolve to a **set of elements** (not a single element).
- Actions run **in order** on each element in that set.
- `remove()` is **terminal**: later actions on that element are skipped.

`m()` builds rules with a chainable API:

```ts
const rules = m()
  .root()
  .select(cond.attr("aria-label", "Timeline: Explore"))
  .parent(2)
  .remove()
  .build();
```

## Conditions (`cond`)
Conditions compile to CSS selectors (no regex here).

Basics:
- `cond.tag("nav")`
- `cond.id("main")`
- `cond.className("foo")`
- `cond.attr("aria-label", "Trending")`
- `cond.attr("aria-label")` (presence)

Attribute matches:
- `cond.attrPrefix("aria-label", "Broadcast")`
- `cond.attrSuffix("data-testid", "sidebar")`
- `cond.attrContains("class", "promo")`

Composition:
- `cond.and(a, b, c)` → all must match
- `cond.or(a, b)` → any may match
- `cond.not(a)`
- `cond.has(a)` → descendant match (via `:has(...)`)
- `cond.child(a)` → direct child match (via `:has(> ...)`)

### Tag matching
Tag matching is built-in via `cond.tag("div")`, `cond.tag("nav")`, etc. This is a normal (non-regex) tag selector.

## Chain steps (selection/traversal)
- `root()` – start at document root (required for the builder).
- `select(cond)` – find **descendants** matching `cond` under the current set.
- `children(cond?)` – direct children (optionally filtered).
- `shadowRoot()` – replace current elements with their shadow roots (open or closed via `openOrClosedShadowRoot` when available). Elements without a shadow root are dropped.
- `shadowPath(cond1, cond2, ...)` – shorthand for `select(cond1).shadowRoot().select(cond2).shadowRoot()...`
- `parent(levels?)` – climb up `levels` (default 1).
- `closest(cond)` – nearest ancestor matching `cond`.
- `nextSibling()` / `prevSibling()` / `siblings()` – sibling navigation.
- `filter(cond)` – keep only elements in the current set that match `cond`.
- `trace(label?)` – log the current selection count and chain to the console (for debugging).
- `traceShadow(label?)` – log shadow-root access details for the current selection.
- `assertNonEmpty(label?)` – log an error + stack trace if the current selection is empty.
- `first()` / `last()` / `nth(index)` – pick a single element from the set.

Note: the engine does **not** automatically traverse shadow DOM. Use `shadowRoot()` explicitly after selecting a shadow host.
Debug steps are **opt-in**: the engine only logs when you add `trace(...)` / `traceShadow(...)` / `assertNonEmpty(...)` and enable **Debug tracing** in the extension settings.

### Regex filters
Regex is explicit and runs **after** CSS-based selection:
- `filterAttrRegex(name, pattern, flags?)` – filter current set by attribute regex.
- `filterTextRegex(pattern, flags?)` – filter by element text.
- `filterHasAttrRegex(name, pattern, flags?)` – keep elements with a descendant whose attribute matches.

Performance note: prefer a CSS prefilter (`select(cond.attr(...))`, `children(cond.tag(...))`, etc.) before regex filters to keep the candidate set small.

## `where` helpers (syntactic sugar)
`where(...)` composes multiple filters into one call:

```ts
.where({
  cond: [cond.tag("div"), cond.attr("aria-label")],
  attrRegex: { name: "aria-label", pattern: "^Broadcast", flags: "i" },
  textRegex: { pattern: "update", flags: "i" }
})
```

Helpers:
- `where({ cond, attrRegex, textRegex, hasAttrRegex })`
- `childrenWhere(...)` – applies `where` after `children()`.
- `whereAll(...conds)` / `childrenWhereAll(...)` – shorthand for `cond.and(...)`.

## Actions (mutations)
- `hide()` – set `display: none !important` (available, but built-in rules prefer `remove()`).
- `remove()` – remove node from DOM (**terminal**).
- `stopMedia()` – pause/mute/clear media sources.
- `retainChildren(cond)` – keep only children that match.
- `retainChildrenUntil(cond)` – keep children **before** the first match (match is removed).
- `removeChildren(cond)` – remove children that match.
- `removeChildrenUntil(cond)` – remove children **before** first match (no-op if none).
- `removeChildrenAfter(cond)` – remove children **after** first match (no-op if none).
- `branch(fn)` – run a sub-chain rooted at the current element, then resume the original chain.
  - The branch sub-chain starts from the **current element** (implicit root).
  - If the branch removes the current element, the main chain stops for that element.

To remove the first child, use:
```ts
.branch((b) => b.children().first().remove())
```

Example:
```ts
m()
  .root()
  .select(cond.attr("noun", "games_drawer"))
  .branch((b) => b.nextSibling().remove())
  .remove()
  .build();
```

## State
- `setState(key, value)`
- `whenState(key, equals, fn, set?)`
- `once(key, fn)` – runs `fn` once per element.

State is stored on elements as `data-algoblock-state-*` attributes.
