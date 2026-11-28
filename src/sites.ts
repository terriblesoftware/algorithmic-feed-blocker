// Built-in sites and rules, as plain data. The helpers below only build
// selector strings; the result is the same JSON shape users write by hand.
import type { Rule, Site, Target } from "./types.ts";

export const sites: Site[] = [
  { id: "x", name: "X / Twitter", hosts: ["x.com", "*.x.com", "twitter.com", "*.twitter.com"] },
  { id: "reddit", name: "Reddit", hosts: ["reddit.com", "www.reddit.com"] },
  { id: "youtube", name: "YouTube", hosts: ["youtube.com", "www.youtube.com", "m.youtube.com"] },
  { id: "tiktok", name: "TikTok", hosts: ["*.tiktok.com"] },
  { id: "instagram", name: "Instagram", hosts: ["*.instagram.com"] }
];

// An element with a class token ending in `suffix` (generated names like "css-1x2y-DivNavTab").
const classEnds = (suffix: string) => `:is([class$="${suffix}"], [class*="${suffix} "])`;

// The ancestor `levels` up from elements matching `selector`.
const parentOf = (selector: string, levels = 1) => `:has(> ${"* > ".repeat(levels - 1)}:is(${selector}))`;

const css = (...selectors: string[]): Target[] => selectors.map((s) => ({ css: s }));

const xTrending = (inner: string) => `[aria-label="Trending"] ${inner}`;

const tiktokFeed: Target[] = css(
  "#column-list-container, #column-list-container + *",
  `#main-content-homepage_follow :is(${classEnds("DivOneColSkeletonCard")}, ${classEnds("ActionItemPlaceHolder")})`,
  `#app [data-e2e="video-card"] > *`,
  `#app ${classEnds("NavTab")} > :nth-child(2)`,
  `#app ${classEnds("DivLoadingContainer")}`,
  `#app ${classEnds("DivOpenTikTokButtonWrapper")}`,
  `#app [data-e2e="nav-foryou"]`
);

const discover = `#app ${classEnds("DivNewDiscoverContainer")}`;

export const rules: Rule[] = [
  // X / Twitter
  {
    id: "x.premium",
    label: "Premium upsells",
    site: "x",
    paths: ["*"],
    targets: css(
      `:is([aria-label="Premium"], [data-testid="premium-signup-tab"])`,
      parentOf(xTrending(`[aria-label="Subscribe to Premium"]`), 2)
    )
  },
  {
    id: "x.sidebar",
    label: "Sidebar: news, trending, who to follow, broadcasts",
    site: "x",
    paths: ["*"],
    targets: css(
      parentOf(xTrending(`[data-testid="news_sidebar"]`)),
      parentOf(xTrending(`[aria-label="Timeline: Trending now"]`), 2),
      parentOf(xTrending(`[aria-label="Who to follow"]`), 2),
      xTrending(`> * > :has([aria-label^="Broadcast"])`)
    )
  },
  {
    id: "x.explore",
    label: "Explore",
    site: "x",
    paths: ["/explore/**"],
    targets: css(
      parentOf(`[aria-label="Timeline: Explore"]`, 2),
      `[aria-label="Home timeline"] nav`,
      `[aria-label="Loading timeline"]`
    )
  },
  {
    id: "x.replies",
    label: "\"Discover more\" under posts",
    site: "x",
    paths: ["/*/status/*"],
    targets: [
      {
        css: `[aria-label="Timeline: Conversation"] > :first-child > :has(span):not(:has(article))`,
        notText: "Probable spam",
        andAfter: true
      }
    ]
  },
  {
    id: "x.home",
    label: "Home timeline (For You / Following)",
    site: "x",
    paths: ["/", "/home"],
    message: "For You blocked.",
    targets: css(
      `:is([aria-labelledby="accessible-list-1"], [role="status"], [aria-label="Loading timeline"], [role="complementary"])`,
      parentOf(`[aria-label="Timeline: Your Home Timeline"]`, 2),
      `main[role="main"] :is(article, div[data-testid="cellInnerDiv"])`,
      `:is([aria-label="Timeline: Explore"], [aria-label="Timeline: Trending now"])`,
      `[aria-label="Home timeline"] > :first-child`
    )
  },

  // Reddit
  {
    id: "reddit.nav",
    label: "Navigation: games, Home/Popular/All",
    site: "reddit",
    paths: ["*"],
    targets: [
      { css: `[noun="games_drawer"], [noun="games_drawer"] + *` },
      { css: parentOf("#popular-posts, #all-posts, #home-posts") },
      { css: parentOf("#popular-posts, #all-posts"), shadow: "left-nav-top-section" }
    ]
  },
  {
    id: "reddit.front",
    label: "Front page feeds and sorting",
    site: "reddit",
    paths: ["/", "/best", "/hot", "/new", "/top", "/rising", "/r/all/**", "/r/popular/**"],
    message: "Front page blocked.",
    targets: css(
      `:is(nav, button)[aria-label*="Sort"]`,
      ...["best", "hot", "new", "top", "rising"].map((s) => `a:is([href^="/${s}"], [href*="reddit.com/${s}"])`),
      `:is(shreddit-sort-dropdown, faceplate-sort-dropdown, shreddit-gallery-carousel)`,
      `search-dynamic-id-cache-controller[search-telemetry-source="popular_carousel"]`,
      `:is(#main-content, shreddit-feed, faceplate-batch, [data-testid="post-container"])`
    )
  },

  // YouTube
  {
    id: "youtube.shorts",
    label: "Shorts redirect",
    site: "youtube",
    paths: ["*"],
    special: "shorts",
    targets: []
  },
  {
    id: "youtube.related",
    label: "Related videos on watch pages",
    site: "youtube",
    paths: ["/watch/**"],
    targets: css(`:is(#related, #related-skeleton, .related-items-container, [section-identifier="related-items"])`)
  },
  {
    id: "youtube.home",
    label: "Home recommendations",
    site: "youtube",
    paths: ["/", "/feed/**"],
    message: "Recommendations blocked.",
    targets: css(
      parentOf(`.pivot-shorts, [tab-identifier="FEwhat_to_watch"]`),
      `:is(#home-page-skeleton, [aria-label="Shorts"], [title="Shorts"])`,
      `ytd-two-column-browse-results-renderer[page-subtype="home"]`
    )
  },

  // TikTok
  {
    id: "tiktok.foryou",
    label: "For You feed",
    site: "tiktok",
    paths: ["/"],
    message: "For You blocked.",
    mute: true,
    targets: tiktokFeed
  },
  {
    id: "tiktok.following",
    label: "Following feed",
    site: "tiktok",
    paths: ["/following/**"],
    message: "Following blocked.",
    mute: true,
    targets: tiktokFeed
  },
  {
    id: "tiktok.explore",
    label: "Explore",
    site: "tiktok",
    paths: ["/explore/**"],
    message: "Explore blocked.",
    mute: true,
    targets: css(
      "#main-content-explore_page > *",
      `#app ${classEnds("DivOpenTikTokButtonWrapper")}`,
      `#app [data-e2e="nav-foryou"]`
    )
  },
  {
    id: "tiktok.discover",
    label: "Discover",
    site: "tiktok",
    paths: ["/discover/**"],
    message: "Discover blocked.",
    mute: true,
    targets: css(
      `${discover} > :not(${classEnds("DivPlaceholder")}, ${classEnds("DivContainer")}, ${classEnds("DivVideoListContainer")}, [data-e2e="load-more-bottom"], .matrix-smart-wrapper)`,
      `${discover} :is(.matrix-smart-wrapper, ${classEnds("DivVideoListContainer")}) > *`
    )
  },
  {
    id: "tiktok.live",
    label: "Live",
    site: "tiktok",
    paths: ["/live/**"],
    message: "Live blocked.",
    mute: true,
    targets: css(
      `#tiktok-live-main-container-id > .bg-UIPageFlat1 > :nth-child(2) > :first-child > :not(button)`,
      parentOf(`[data-e2e="live-side-nav-channel"]`, 2),
      parentOf(`[data-e2e="LivePage-GetCoin"]`)
    )
  },

  // Instagram
  {
    id: "instagram.feed",
    label: "Home feed",
    site: "instagram",
    paths: ["/"],
    message: "Feed blocked.",
    targets: css("main > :first-child > :first-child")
  },
  {
    id: "instagram.reels",
    label: "Reels",
    site: "instagram",
    paths: ["/reels/**"],
    message: "Reels blocked.",
    targets: css("main > *")
  },
  {
    id: "instagram.explore",
    label: "Explore",
    site: "instagram",
    paths: ["/explore/**"],
    message: "Explore blocked.",
    targets: css("main > :first-child")
  }
];
