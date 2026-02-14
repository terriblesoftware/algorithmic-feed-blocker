# Algorithmic Feed Blocker (Firefox)

Minimal, efficient Firefox extension that blocks algorithmic/recommended feeds on X (Twitter), Reddit, YouTube, TikTok, and Instagram. It uses a single content script, a small optional notice, and a tiny settings popup. No network calls. The selector engine is powerful but still scoped for tight, deliberate removals.

## AI-assisted project notice
This project is intentionally AI-assisted ("vibe coded"). See `OVERVIEW.md` for the technical deep dive, `SELECTOR_API.md` for the selector API, and `AGENTS.md` for agent-specific rules.

## What it does
- **Blocks feeds** via targeted DOM removal (no feed hiding via CSS).
- **Uses a powerful selector engine** to surgically remove only what’s needed.
- **Stops autoplay** on blocked surfaces (pause, mute, clear sources, reload).
- **Runs early** at `document_start` with a short initial burst + observer to catch dynamic hydration.
- **No tracking/network**: settings live in `browser.storage.local` only.

## Supported surfaces
- **X/Twitter**: For You, Following, Explore, and “Discover more” on tweets.
- **Reddit**: frontpage-style feeds.
- **YouTube**: homepage recommendations, Shorts (optional prompt to open in regular player), and up-next/related on watch (desktop + mobile).
- **TikTok**: For You feed.
- **Instagram**: feed-like routes (home/explore/reels).

## Selector engine (quick glance)
Selectors are **structured**, not raw strings. The API uses a builder plus a condition DSL:

```ts
import { m, cond } from "./selectorRules";

const rules = m()
  .root()
  .select(cond.attr("aria-label", "Timeline: Explore"))
  .parent(2)
  .remove()
  .build();

const broadcast = m()
  .root()
  .select(cond.attr("aria-label")) // prefilter to elements that have the attribute
  .filterAttrRegex("aria-label", "^Broadcast", "i")
  .parent(2)
  .remove()
  .build();
```

Key ideas:
- `m()` returns an entry builder. You must call `.root()` before any selection.
- `cond.*` builds conditions (attributes, tags, `has`, `child`, `and`, `or`, `not`, plus prefix/suffix/contains matches).
- `select(...)` always returns **all** matches; later steps/filter actions run across that set.
- Shadow DOM is explicit: use `.shadowRoot()` after selecting a host (no automatic shadow scanning). `shadowPath(...)` is shorthand for stepping through multiple shadow hosts.
- `trace(...)`, `traceShadow(...)`, and `assertNonEmpty(...)` log chain diagnostics to the console for debugging long selector paths.
  - These logs are gated by the **Debug tracing** toggle in the extension settings (off by default).
- Regex filters are explicit steps (`filterAttrRegex`, `filterTextRegex`, `filterHasAttrRegex`) and are meant to run after a CSS prefilter.
- `where({ cond, attrRegex, textRegex, hasAttrRegex })` is syntactic sugar for composing multiple filters; `childrenWhere(...)` applies it after `children()`.
- `whereAll(...)` / `childrenWhereAll(...)` are convenience helpers for `cond.and(...)`.
- Actions are ordered; **`remove()` is terminal** (later actions on that element will not run).
- Project policy: prefer `remove()` over `hide()`; hiding is available but not used in built-in rules.
- `retainChildren(cond)` keeps only matching direct children.
- `retainChildrenUntil(cond)` keeps children **before** the first match (match is removed).
- `removeChildren(cond)` removes matching direct children (inverse of retain).
- `removeChildrenUntil(cond)` removes children **before** the first match (no-op if no match).
- `removeChildrenAfter(cond)` removes children **after** the first match (no-op if no match).
- `branch(fn)` runs a sub-chain rooted at the current element, then resumes the original chain.
  - Example: remove first child via `branch((b) => b.children().first().remove())`
- `once()` and `whenState()` store per-element state in `data-algoblock-state-*` attributes.

## Install (temporary load)
1) Build `algoblock-content.js` (recommended: `nix develop -c npm run build`).
2) Open Firefox → `about:debugging#/runtime/this-firefox`.
3) Click **Load Temporary Add-on…** and select `manifest.json`.

## Development
- Nix dev shell: `nix develop` (Node.js, TypeScript, esbuild, zip).
- Build: `nix develop -c npm run build`.
- Tests: `XDG_CACHE_HOME=/tmp/xdg-cache nix develop -c npm run test` (Nix cache must be writable).
- Package XPI: `nix develop -c npm run pack` (creates `algorithmic-feed-blocker.xpi`).

Non-Nix fallback: `npm install` once, then `npm run build`.

## Repo notes
- `algoblock-content.js` is generated. Do not hand-edit it.
- Prefer `nix develop` for tooling; avoid committing `package-lock.json`.

See `OVERVIEW.md` for architecture details and `ROADMAP.md` for planned work.
