# AI Agent Notes

This repository is intentionally AI-assisted ("vibe coded") and is expected to be read and modified by AI agents.

Primary goals:
- Block algorithmic/recommended feeds on supported sites with minimal overhead.
- No network calls; keep selectors tight to reduce breakage.
- Keep it simple: rules are data, logic is pure where possible, effects live in `content.ts`/`page.ts`.

Entry points:
- `OVERVIEW.md`: architecture. `ROADMAP.md`: planned work. `src/sites.ts`: all built-in rules.

Working rules:
- Built output goes to `dist/` (generated, not committed); run `npm run build`.
- Keep TypeScript strict (see `tsconfig.json`); only erasable TS syntax (tests run on Node's type stripping).
- Changing or adding selectors: prefer plain CSS targets; use `text`/`shadow`/`remove` only when CSS can't.
  Add a fixture to `tests/css-fixtures.ts` for any non-trivial selector translation.
- Built-in and user rules share one format (`src/types.ts`); keep it JSON-serialisable and validated in `core.ts`
  (`isRule`, `isSite`), since user data comes from storage and imports.
- Prefer `nix develop` for tooling; avoid committing `package-lock.json`.

Git habits:
- Small, single-purpose commits with imperative messages (e.g. `fix: hide TikTok live sidebar`).
- Pull requests for larger refactors or when multiple agents are involved; direct commits are fine for small changes.
