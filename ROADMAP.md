# Algorithmic Feed Blocker – Roadmap

## Principles
- Firefox-only (no cross-browser compatibility work planned).
- `content.js` is a generated artifact; source of truth is `src/`.
- Keep tech debt low: strict TypeScript, small modules, clear build flow.
- Prefer data-driven selectors so new hosts/changes are quick to add.

## Near-term (next release)
- Selector config v1 (done):
  - Per-host selectors live in `src/hostRules.ts`.
  - Chainable rule steps allow parent/closest/children targeting in `src/selectorRules.ts`.
  - Host handlers decide *when* to apply rules.
 - TypeScript strictness and build pipeline are in place (`npm run build` uses typecheck + esbuild).

## Medium-term
- Optional `web-ext` workflow for packaging/validation.
- Add rule actions only when needed; keep rules composable and documented.

## Selector config – implementation sketch
Goal: make it easy to add selectors without touching handler logic.

Proposed rule types (not final API):
- `hide`: CSS hide by selector.
- `remove`: remove matching nodes.
- `stop-media`: pause/mute media by selector.
- `remove-ancestor`: remove an ancestor N levels above a match.
- `remove-closest`: remove the nearest ancestor matching a selector.

Example rule objects (conceptual):
- `{ kind: "remove", selector: "#main-content" }`
- `{ kind: "remove-ancestor", selector: "[data-foo]", levels: 2 }`
- `{ kind: "remove-closest", selector: "[data-foo]", closest: "article" }`

This keeps host handlers focused on route detection, while selectors remain data-driven and easy to expand.
