# Algorithmic Feed Blocker – Roadmap

## Principles
- Firefox-only (no cross-browser compatibility work planned).
- `content.js` is a generated artifact; source of truth is `src/`.
- Keep tech debt low: strict TypeScript, small modules, clear build flow.
- Prefer data-driven selectors so new hosts/changes are quick to add.

## Near-term (next release)
- Tighten TypeScript: enable `strict` and unused checks, fix any gaps.
- Make build artifacts explicit:
  - Ensure docs say `npm run build` is required before loading the extension.
  - Keep `content.js` generated only (do not hand-edit).
- Selector config v1 (extract selectors from host logic):
  - Centralize per-host selectors into a single config file.
  - Add support for removing ancestors (parent/parent-of-parent).
  - Keep simple host handlers that only decide *when* to apply rules.

## Medium-term
- Host registry: one place to define matchers, flags, rules, and messages.
- Optional `web-ext` workflow for packaging/validation.
- Optional `flake.nix` for a fully pinned dev environment (Node + TypeScript + web-ext).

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
