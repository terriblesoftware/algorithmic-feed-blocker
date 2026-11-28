// Built-in sites and rules, as plain data. The helpers below only build
// selector strings; the result is the same JSON shape users write by hand.
import type { Rule, Site, Target } from "./types.ts";

export const sites: Site[] = [
  { id: "youtube", name: "YouTube", hosts: ["youtube.com", "www.youtube.com", "m.youtube.com"] },
  { id: "reddit", name: "Reddit", hosts: ["reddit.com", "www.reddit.com"] },
  { id: "x", name: "Twitter (X)", hosts: ["x.com", "*.x.com", "twitter.com", "*.twitter.com"] },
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
  `:is([data-e2e="recommend-list-item-container"], [data-e2e="feed-video"], [data-e2e="video-card"])`,
  `#main-content-homepage_follow :is(${classEnds("DivOneColSkeletonCard")}, ${classEnds("ActionItemPlaceHolder")})`,
  `#app ${classEnds("NavTab")} > :nth-child(2)`,
  `#app ${classEnds("DivLoadingContainer")}`,
  `#app ${classEnds("DivOpenTikTokButtonWrapper")}`
);

// A sidebar link, hidden on every page together with its wrapper, so the menu closes up.
const tiktokNav = (name: string): Target => ({
  css: `#app :is(h2:has([data-e2e="nav-${name}"]), [data-e2e="nav-${name}"])`,
  paths: ["*"]
});

const redditFront = ["/", "/best", "/hot", "/new", "/top", "/rising", "/r/all/**", "/r/popular/**"];

const discover = `#app ${classEnds("DivNewDiscoverContainer")}`;

export const rules: Rule[] = [
  // X / Twitter
  {
    id: "x.home",
    label: "Home timeline",
    hint: "For You and Following feeds",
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
  {
    id: "x.explore",
    label: "Explore",
    hint: "Trending and topic feeds",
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
    label: "Discover more",
    hint: "Recommended posts under replies",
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
    id: "x.sidebar",
    label: "Sidebar",
    hint: "Trends, news, who to follow, broadcasts",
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
    id: "x.premium",
    label: "Premium upsells",
    hint: "Subscribe prompts in the menu and sidebar",
    site: "x",
    paths: ["*"],
    targets: css(
      `:is([aria-label="Premium"], [data-testid="premium-signup-tab"])`,
      parentOf(xTrending(`[aria-label="Subscribe to Premium"]`), 2)
    )
  },
  // Reddit
  {
    id: "reddit.front",
    label: "Front page feeds",
    hint: "Home, Popular and All, with sorting",
    site: "reddit",
    paths: redditFront,
    message: "Front page blocked.",
    targets: css(
      `:is(nav, button)[aria-label*="Sort"]`,
      ...["best", "hot", "new", "top", "rising"].map((s) => `a:is([href^="/${s}"], [href*="reddit.com/${s}"])`),
      `:is(shreddit-sort-dropdown, faceplate-sort-dropdown, shreddit-gallery-carousel)`,
      `search-dynamic-id-cache-controller[search-telemetry-source="popular_carousel"]`,
      `:is(#main-content, shreddit-feed, faceplate-batch, [data-testid="post-container"])`
    )
  },
  {
    id: "reddit.sidebar",
    label: "Front page sidebar",
    hint: "Popular communities and recent posts",
    site: "reddit",
    paths: redditFront,
    targets: css("#right-sidebar-container")
  },
  {
    id: "reddit.nav",
    label: "Feed shortcuts",
    hint: "Home, Popular, All and games in the menu",
    site: "reddit",
    paths: ["*"],
    targets: [
      { css: `[noun="games_drawer"], [noun="games_drawer"] + *` },
      { css: parentOf("#popular-posts, #all-posts, #home-posts") },
      { css: parentOf("#popular-posts, #all-posts"), shadow: "left-nav-top-section" }
    ]
  },
  // YouTube
  {
    id: "youtube.home",
    label: "Home feed",
    hint: "Recommended videos on the start page",
    site: "youtube",
    paths: ["/"],
    message: "Recommendations blocked.",
    targets: [
      // Only ever matches the Home feed, so it applies everywhere: YouTube keeps the
      // old page around for a moment after navigating, which would otherwise flash.
      {
        css: `:is(#home-page-skeleton, :is(ytd-browse, ytd-two-column-browse-results-renderer)[page-subtype="home"])`,
        paths: ["*"]
      },
      { css: parentOf(`[tab-identifier="FEwhat_to_watch"]`) }
    ]
  },
  {
    id: "youtube.subscriptions",
    label: "Subscriptions feed",
    hint: "New videos from channels you follow",
    site: "youtube",
    paths: ["/feed/subscriptions"],
    message: "Subscriptions blocked.",
    defaultOff: true,
    targets: [
      { css: `:is(ytd-browse, ytd-two-column-browse-results-renderer, ytm-browse)[page-subtype="subscriptions"]`, paths: ["*"] },
      // The menu entry, on every page (like Shorts).
      {
        css: `:is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer, ytm-pivot-bar-item-renderer):has([href="/feed/subscriptions"], .pivot-subs)`,
        paths: ["*"]
      }
    ]
  },
  {
    id: "youtube.related",
    label: "Related videos",
    hint: "The up-next list beside or below a video",
    site: "youtube",
    paths: ["/watch/**"],
    targets: css(`:is(#related, #related-skeleton, .related-items-container, [section-identifier="related-items"])`)
  },
  {
    id: "youtube.endscreen",
    label: "End screens",
    hint: "Video suggestions shown when a video ends",
    site: "youtube",
    paths: ["/watch/**"],
    targets: css(`:is(.ytp-endscreen-content, .ytp-ce-element)`)
  },
  {
    id: "youtube.shorts",
    label: "Shorts",
    hint: "Shorts shelves, tabs and player",
    site: "youtube",
    paths: ["*"],
    special: "shorts",
    targets: css(
      parentOf(".pivot-shorts"),
      `:is([aria-label="Shorts"], [title="Shorts"], yt-tab-shape[tab-title="Shorts"])`,
      `:is(ytd-reel-shelf-renderer, ytm-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts])`,
      `:is(grid-shelf-view-model, ytd-rich-section-renderer, ytd-video-renderer, ytd-rich-item-renderer):has(a[href^="/shorts/"])`
    )
  },
  // TikTok
  {
    id: "tiktok.foryou",
    label: "For You feed",
    site: "tiktok",
    paths: ["/", "/foryou/**"],
    message: "For You blocked.",
    mute: true,
    targets: [...tiktokFeed, tiktokNav("foryou")]
  },
  {
    id: "tiktok.following",
    label: "Following feed",
    site: "tiktok",
    paths: ["/following/**"],
    message: "Following blocked.",
    mute: true,
    targets: [...tiktokFeed, tiktokNav("following")]
  },
  {
    id: "tiktok.explore",
    label: "Explore",
    hint: "Video grid by topic",
    site: "tiktok",
    paths: ["/explore/**"],
    message: "Explore blocked.",
    mute: true,
    targets: [...css("#main-content-explore_page > *", `#app ${classEnds("DivOpenTikTokButtonWrapper")}`), tiktokNav("explore")]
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
    label: "LIVE",
    hint: "Live streams and their recommendations",
    site: "tiktok",
    paths: ["/live/**"],
    message: "Live blocked.",
    mute: true,
    targets: css(
      `#tiktok-live-main-container-id > .bg-UIPageFlat1 > :nth-child(2) > :first-child > :not(button)`,
      parentOf(`[data-e2e="live-side-nav-channel"]`, 2),
      parentOf(`[data-e2e="LivePage-GetCoin"]`)
    ).concat(tiktokNav("live"))
  },
  // Instagram
  {
    id: "instagram.feed",
    label: "Home feed",
    hint: "Posts on the start page",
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
    hint: "Recommended posts grid",
    site: "instagram",
    paths: ["/explore/**"],
    message: "Explore blocked.",
    targets: css("main > :first-child")
  }
];
