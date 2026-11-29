# Algorithmic Feed Blocker (Firefox)

Minimal Firefox extension that blocks algorithmic/recommended feeds on YouTube, Reddit, Twitter (X), TikTok and Instagram, and lets you block things on any other site too. No network calls; settings live in `browser.storage.local`.

Source: https://github.com/terriblesoftware/algorithmic-feed-blocker

This project is intentionally AI-assisted ("vibe coded"). See `OVERVIEW.md` for how it works and `AGENTS.md` for agent rules.

## What it does
- **Hides feeds with one stylesheet** in place at `document_start`, before the page paints, so there is no flicker, no polling, and no fighting with the site's own page code.
- **Mutes media** on feed routes (TikTok) from inside the page, so hidden or detached videos and WebAudio can't play.
- **Redirects YouTube Shorts** to the regular player (default), to the homepage, or asks each time.
- **Rules are data**: built-in and your own sites and rules are the same thing. Every site and rule has a switch; built-in rules and site addresses can be edited (and reset), e.g. to add a mirror or exclude a subdomain; and you can add rules and whole new sites.

## Using it
- **Toolbar popup**: opens on the site you're on, with a switch per feature (and options like what Shorts do). *← All sites* lists every site; on an unknown site, *Block things on this site…* adds it.
- **Pick an element to block** (popup, or *Pick on page* in the manager): click the thing you don't want, adjust with Broader/Narrower, choose this page or the whole site, press Block.
- **Advanced settings** (manager page): every site and rule with an editor (pages, selectors, text filters, shadow DOM, parents, mute…), live "matches N elements on your open tab" counts, add/edit sites, import/export (also from a file), and a Help page with recipes and the rule format.

## Supported surfaces
- **Twitter (X)**: home timeline (For You/Following), Explore, sidebar (What's happening, Today's News, Who to follow), Premium/Grok upsells, "Discover more" under posts; off by default: the entire Home and Explore pages as a fallback. X has no stable ids or classes, so most rules find boxes by their heading text (English UI only). "Discover more" is unverified.
- **Reddit**: front-page feeds, sorting and sidebar, Home/Popular/All and games navigation.
- **YouTube** (desktop + m.): home feed, subscriptions feed (opt-in), related videos, end screens, Shorts (shelves, tabs, player).
- **Any other site** you add, with your own rules (Firefox asks for access to that site when you add it).
- **TikTok**: For You, Following (and the Following accounts list), Friends, Short dramas, Explore, Discover, Live, each with its sidebar link; media is muted on these pages.
- **Instagram** (lightly tested): home feed, Reels, Explore.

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
- Optional per target: `text` / `notText` (match on text content), `shadow` (host selector; applies inside its shadow root), `andAfter` (also hide following siblings), `up` (act on the ancestor this many levels above the match; text filters still check the match), `action: "remove"` (delete instead of hide), `paths` (pages for just this selector).
- Optional per rule: `label`, `hint`, `mute` (block media playback), `message` (in-page notice text), `defaultOff`.
- Ids are dotted; switching off `tiktok` switches off every `tiktok.*` rule.

Built-in rules live in `src/sites.ts`; your rules, sites and edits are stored in settings (`custom`, `sites`, `overrides`) and can be exported/imported as JSON from the manager page.

## Development
Nix-first: `nix develop` provides Node, TypeScript, esbuild and web-ext.

- Build: `nix develop -c npm run build` → `dist/` (load `dist/manifest.json` via `about:debugging` → *Load Temporary Add-on*).
- Run in a throwaway Firefox profile: `nix develop -c npm start`.
- Unit tests: `nix develop -c npm test`.
- Selector fixtures (browser): `nix develop -c npm run test:css`, then open `dist/css-fixtures.html` in Firefox.
- Lint: `nix develop -c npm run lint`. Package: `nix develop -c npm run pack`.
