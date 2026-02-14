# Algorithmic Feed Blocker – Roadmap

## Principles
- Firefox-only.
- `algoblock-content.js` is generated; source of truth is `src/`.
- Structured selectors (`cond` DSL) over raw strings.
- Minimal overhead: small rules, tight scoping, no network calls.
- Keep TypeScript strict and tests focused on selector invariants.

## Near-term
- Keep host selectors current (X/Reddit/YouTube/TikTok/Instagram).
- Add selector helpers only when broadly useful (avoid site-specific sugar).
- Optional dev guardrails (fail fast if rules are constructed without `root()` or if a `cond` compiles to an empty selector).
- Document any new rule actions in `OVERVIEW.md` and `README.md` as they land.

## Medium-term
- Optional `web-ext` workflow for validation/packaging.
- Optional declarative selector config file (if customization ever becomes a goal).
- Additional rule actions only when needed (keep surface area tight).

## Long-term (if needed)
- Formalize a test corpus for selector rules (fixture DOMs + regression tests).
- Re-evaluate build targets if Firefox MV2 constraints change.
