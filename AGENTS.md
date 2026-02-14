# AI Agent Notes

This repository is intentionally AI-assisted ("vibe coded") and is expected to be read and modified by AI agents.

Primary goals:
- Block algorithmic/recommended feeds on supported sites with minimal overhead.
- Avoid network calls and keep selectors/scoping tight to reduce breakage.
- Keep `algoblock-content.js` as a generated artifact; source of truth is `src/`.

Entry points:
- `OVERVIEW.md` is the quickest onboarding guide for agents.
- `ROADMAP.md` tracks near-term and medium-term work.

Working rules:
- Do not hand-edit `algoblock-content.js`; run `npm run build` to regenerate it.
- Keep TypeScript strictness intact (see `tsconfig.json`).
- Prefer small, well-scoped changes and document selector updates clearly.
- Prefer `nix develop` for tooling; avoid committing `package-lock.json`.

Git habits:
- Keep commits small and single-purpose (one fix/feature per commit when possible).
- Use clear, imperative commit messages (e.g., `feat: add selector rules engine`, `fix: stop media on TikTok`).
- Avoid committing build artifacts; regenerate `algoblock-content.js` locally when needed.
- Use pull requests for larger refactors or when multiple agents are involved; direct commits are fine for small changes.
