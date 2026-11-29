# Algorithmic Feed Blocker

A Firefox extension that hides the algorithmic parts of social sites (recommended feeds, For You pages,
Shorts and autoplaying videos) and leaves the parts you came for: search, the channels and people you
chose, the post you were sent.

## Sites

| Site | Blocked by default |
| --- | --- |
| YouTube | Home feed, related videos, end screens, Shorts (they open in the regular player). Subscriptions feed is optional. |
| Reddit | Front-page feeds (Home, Popular, All) with sorting and sidebar, and their menu links |
| Twitter (X) | Home timeline, Explore, sidebar boxes, Premium and Grok upsells, “Discover more” under posts\* |
| TikTok | For You, Following, Friends, Explore, Discover, LIVE and Short dramas, with their menu links. Video and sound are muted on those pages. |
| Instagram | Home feed, Reels, Explore\*\* |
| Any other site | Whatever you pick |

Every item is a switch, and every built-in rule and site address can be edited and reset.

\* X has no stable markup to anchor on, so its rules match English headings and may not work in other languages.
\*\* Lightly tested.

## Using it

- **The toolbar button** shows switches for the site you're on.
- **Pick an element to block** in the toolbar popup, or **Pick on page** in the settings page: click the thing you
  don't want to see, adjust, and press Block.
- **Advanced settings** lists every site and rule with an editor that shows live match counts from your open tab. It
  can also add sites, import and export rules, and has a Help page with recipes.

## Install

The extension isn't on addons.mozilla.org yet. To run it from source (needs [Nix](https://nixos.org), or Node 24+
with `typescript`, `esbuild` and `web-ext` installed globally):

```sh
nix develop
npm run build
```

Then open `about:debugging` → *This Firefox* → *Load Temporary Add-on…* and choose `dist/manifest.json`.
Temporary add-ons are removed when Firefox restarts. To keep it installed, `npm run pack` and sign the zip on
addons.mozilla.org (unlisted is fine). Alternatively, use a Firefox build that allows unsigned add-ons (Developer
Edition, Nightly, LibreWolf) with `xpinstall.signatures.required` set to `false`.

## How it works

Blocking is a single stylesheet, in place before the page is first drawn, so feeds never flash on screen and nothing
polls in the background. Media on blocked pages is stopped from inside the page itself, which also catches hidden
and off-screen players. All blocking is described by plain-data rules; built-in rules use the same format you edit in
the settings page. See [ARCHITECTURE.md](ARCHITECTURE.md) for the details.

## Privacy

Everything happens in your browser. The extension makes no network requests, collects nothing, and keeps its settings
in Firefox's local extension storage. It can only read the sites listed above, plus sites you add yourself after
Firefox asks you.

## Development

| Command | |
| --- | --- |
| `npm run build` | Type-check and build into `dist/` |
| `npm start` | Build and run in a throwaway Firefox profile |
| `npm test` | Unit tests |
| `npm run test:css` | Write `dist/css-fixtures.html`; open it in Firefox to check selectors |
| `npm run lint` | `web-ext lint` |
| `npm run pack` | Zip for addons.mozilla.org |

Contributions are welcome, especially fixes for rules a site has broken. [AGENTS.md](AGENTS.md) has the conventions
(for people and for coding agents alike) and [ROADMAP.md](ROADMAP.md) the open ideas.

## A note on how this was made

This project is AI-coded (“vibe coded”). It was written with Anthropic's Claude (Claude Opus 5.5) under the
maintainer's direction and review.
