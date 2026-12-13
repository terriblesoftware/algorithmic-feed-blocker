# Working on this repository

These notes are for anyone changing the code, human or coding agent. Read [ARCHITECTURE.md](ARCHITECTURE.md)
first; it's short.

## Setup
`nix develop` provides Node, TypeScript, esbuild and web-ext. Run `npm run build`, `npm test`, `npm run lint` and
`npm run test:css` before committing. `dist/` is generated and ignored; don't commit `package-lock.json`.

## Principles
- **Data first.** Sites and rules are plain values in one format, shared by built-ins and user data. New behaviour
  should usually be a new optional field on `Target`, `Rule` or `Site`. Add it to the editor, its validation in
  `core.ts`, Help and ARCHITECTURE.md together, so it never looks bolted on.
- **Pure core.** Matching, planning and merging live in `core.ts` with no browser APIs, and are unit-tested. Effects
  belong in `content.ts`, `page.ts` and `background.ts`.
- **CSS before JS.** Prefer targets that compile to CSS. Use `text`, `notText` or `remove` only when a selector
  can't express it.
- **Validate untrusted data.** Everything from storage or an import goes through `isSite`/`isRule`/`isTarget`.
- TypeScript is strict and uses only erasable syntax (tests run on Node's type stripping).

## Changing built-in rules
- Anchor on stable things, in this order: ids, test attributes (`data-testid`, `data-e2e`), custom element names, ARIA
  roles, readable class-name endings (`classEnds("DivNavTab")`). Position-based selectors are a last resort.
  `aria-label` and text change with the language; say so in the site's `note` if a site depends on them.
- Selectors that can only match their own page should use target `paths: ["*"]`. Leaving a page keeps what it hid
  hidden for up to 3 s (see ARCHITECTURE.md); `"*"` covers a site that keeps the old page around longer.
- Add a case to `tests/css-fixtures.ts` for anything non-trivial, and check the live site when you can. Many pages
  differ when logged in.

## Git
Small commits with imperative, conventional messages (`fix: hide TikTok live sidebar`, `feat: …`, `docs: …`).
Use a branch and a pull request for larger changes.
