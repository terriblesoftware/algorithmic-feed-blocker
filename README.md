# Algorithmic Feed Blocker

A minimal, efficient, powerful, and customizable open-source Firefox extension that removes algorithmic feeds (For You,
recommended, shorts) from Twitter/X, Reddit, YouTube, TikTok and Instagram, so you can preserve your sanity while browsing the internet.

**[Get Algorithmic Feed Blocker for Firefox](https://addons.mozilla.org/firefox/addon/algorithmic-feed-blocker/)**

## Features

### Blocks Algorithmic Feeds (obviously)
- **YouTube**: homepage recommendations, related videos beside and below the player, end screens, and Shorts
  everywhere (shelves, tabs and menu). Shorts links open in the regular player, or ask each time, or go home.
  The Subscriptions feed can be blocked too.
- **Reddit**: front-page feeds (Home, Popular, All, and Best, Hot, New, Top and Rising sorting), the front-page
  sidebar, and the feed and games links in the menu. Subreddits and posts stay as they are.
- **Twitter/X**: the Home timeline (For You and Following), Explore, the sidebar (What's happening, Today's News,
  Who to follow), Premium and Grok upsells, and “Discover more” under posts. Fallbacks that block the whole Home and
  Explore pages are one switch away.
- **TikTok**: For You, Following, Friends, Explore, Discover, LIVE and Short dramas, along with their menu links.
  Video and sound are muted on those pages, so nothing plays in the background.
- **Instagram**: the home feed, Reels and Explore.

### Fine-grained control
- **A switch for everything.** Every site and every blocked feature has its own switch, in the toolbar popup for the
  site you're on.
- **Block anything, anywhere.** Point and click with the element picker: hover, click, widen or narrow the
  selection, and choose this page or the whole site. It works on any website you add.
- **Edit every rule.** Built-in rules and site addresses can be edited and reset to default. Use them on a mirror or
  proxy of a site, or carve out exceptions like `old.reddit.com`.
- **A real rule editor.** CSS selectors with text filters, shadow DOM, parent and sibling targeting, per-page scope
  and muting. Every selector shows a live match count from your open tab, and the built-in Help explains it all with
  recipes.
- **Import and export** your sites, rules and edits as JSON.

### Fast and quiet
- **No flashes.** Blocking is a single stylesheet in place before the page is first drawn. It stays in place through
  the in-page navigation of single-page sites, so feeds don't show up for a split second.
- **No overhead.** Nothing polls. Only rules that CSS can't express run any JavaScript, and only when the page
  changes.
- **Media can't leak.** On muted pages, playback is blocked from inside the page itself, which also catches hidden,
  off-screen and detached players and Web Audio.
- **Private.** No network requests, no tracking, no data collection. Settings stay in Firefox's local extension
  storage.

## Install

Install it from **[addons.mozilla.org](https://addons.mozilla.org/firefox/addon/algorithmic-feed-blocker/)**, on desktop or Android.

To run it from source instead (needs [Nix](https://nixos.org), or Node 24+ with `typescript`, `esbuild` and
`web-ext`):

```sh
nix develop
npm run build
```

Then open `about:debugging` → *This Firefox* → *Load Temporary Add-on…* and choose `dist/manifest.json`.

### Make it stick

Disabling or removing an extension takes two clicks, which is exactly the escape hatch you don't want in a weak
moment. Force-install it with a Firefox [enterprise policy](https://mozilla.github.io/policy-templates/#extensionsettings)
(`"installation_mode": "force_installed"`) and Firefox won't allow either. The extension's own switches still work,
but they're a deliberate choice rather than an impulse. Pin a specific version in the install URL rather than
`latest`, so an update can't change what you trust without you knowing.

On phones, this works best with the social media apps uninstalled: use the sites in Firefox for Android with this
extension (and uBlock Origin) instead. The apps have no way to hide their feeds, and far more access to your data.

## Development

| Command | |
| --- | --- |
| `npm run build` | Type-check and build into `dist/` |
| `npm start` | Build and run in a throwaway Firefox profile |
| `npm test` | Unit tests |
| `npm run test:css` | Write `dist/css-fixtures.html`; open it in Firefox to check selectors |
| `npm run lint` | `web-ext lint` |
| `npm run pack` | Zip for addons.mozilla.org |

Contributions are welcome, especially fixes for rules a site has broken. [ARCHITECTURE.md](ARCHITECTURE.md) explains how it works, [AGENTS.md](AGENTS.md) has the conventions
(for people and for coding agents alike) and [ROADMAP.md](ROADMAP.md) the open ideas. Release notes are in [CHANGELOG.md](CHANGELOG.md).

## A note on how this was made

This project is AI-coded (“vibe coded”). It was written with Anthropic's Claude (Claude Opus 5.5) under the
maintainer's direction and review.
