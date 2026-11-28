# Algorithmic Feed Blocker (Firefox)

Minimal Firefox extension that blocks algorithmic/recommended feeds on X (Twitter), Reddit, YouTube, TikTok and Instagram. No network calls; settings live in `browser.storage.local`.

This project is intentionally AI-assisted ("vibe coded"). See `OVERVIEW.md` for how it works and `AGENTS.md` for agent rules.

## What it does
- **Hides feeds with one stylesheet** in place at `document_start`, before the page paints, so there is no flicker, no polling, and no fighting with the site's own page code.
- **Mutes media** on feed routes (TikTok) from inside the page, so hidden or detached videos and WebAudio can't play.
- **Redirects YouTube Shorts** to the homepage, to the regular player, or home with an "open in player?" prompt.
- **Rules are data**: every site and feature has its own switch in the settings (toolbar popup or options page, one tab per site), and you can add your own rules there too.

## Supported surfaces
- **X/Twitter**: home timeline (For You/Following), Explore, sidebar (trending, news, who to follow, Premium), "Discover more" under posts.
- **Reddit**: front-page feeds, sorting and sidebar, Home/Popular/All and games navigation.
- **YouTube** (desktop + m.): home feed, subscriptions feed (opt-in), related videos, end screens, Shorts (shelves, tabs, player).
- **TikTok**: For You, Following, Explore, Discover, Live; media is muted on these pages.
- **Instagram**: home feed, Reels, Explore.

## Rules
A rule says which pages it applies to and what to hide:

```json
{
  "id": "my.shortsShelf",
  "site": "youtube",
  "paths": ["*"],
  "targets": [{ "css": "ytd-reel-shelf-renderer" }]
}
```

- `paths`: `/a` exact, `/a/*` one segment per `*`, `/a/**` subtree, `*` everywhere.
- `targets[].css`: any CSS selector (`:has()`, `:is()`, `:not()`, attribute selectors… all work).
- Optional per target: `text` / `notText` (match on text content), `shadow` (host selector; applies inside its shadow root), `andAfter` (also hide following siblings), `action: "remove"` (delete instead of hide).
- Optional per rule: `label`, `hint`, `mute` (block media playback), `message` (in-page notice text), `defaultOff`.
- Ids are dotted; switching off `tiktok` switches off every `tiktok.*` rule.

Simple rules (one selector) can be added from a site's tab; the ⚙ tab → *Advanced* edits all your rules as JSON. Built-in rules are in `src/sites.ts`.

## Development
Nix-first: `nix develop` provides Node, TypeScript, esbuild and web-ext.

- Build: `nix develop -c npm run build` → `dist/` (load `dist/manifest.json` via `about:debugging` → *Load Temporary Add-on*).
- Run in a throwaway Firefox profile: `nix develop -c npm start`.
- Unit tests: `nix develop -c npm test`.
- Selector fixtures (browser): `nix develop -c npm run test:css`, then open `dist/css-fixtures.html` in Firefox.
- Lint: `nix develop -c npm run lint`. Package: `nix develop -c npm run pack`.
