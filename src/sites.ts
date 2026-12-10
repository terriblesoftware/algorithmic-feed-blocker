// Built-in sites and rules, as plain data. The helpers below only build
// selector strings; the result is the same JSON shape users write by hand.
import type { Rule, Site, Target } from "./types.ts";

export const sites: Site[] = [
  { id: "youtube", name: "YouTube", hosts: ["youtube.com", "www.youtube.com", "m.youtube.com"] },
  { id: "reddit", name: "Reddit", hosts: ["reddit.com", "www.reddit.com"] },
  {
    id: "x",
    name: "Twitter (X)",
    hosts: ["x.com", "*.x.com", "twitter.com", "*.twitter.com"],
    note: "X uses anonymized identifiers, so these rules match English heading text and may not work in other languages."
  },
  { id: "tiktok", name: "TikTok", hosts: ["*.tiktok.com"] },
  {
    id: "instagram",
    name: "Instagram",
    hosts: ["*.instagram.com"],
    note: "Instagram rules have not been thoroughly tested by the developer and may be inaccurate."
  }
];

// An element with a class token ending in `suffix` (generated names like "css-1x2y-DivNavTab").
const classEnds = (suffix: string) => `:is([class$="${suffix}"], [class*="${suffix} "])`;


const css = (...selectors: string[]): Target[] => selectors.map((s) => ({ css: s }));

// A sidebar box, found by the text of its heading.
const xBox = (title: string): Target => ({ css: "h2", text: title, up: 2 });
const grok = "Get Grok Bot with X Premium";


const tiktokFeed: Target[] = css(
  "#column-list-container, #column-list-container + *",
  `:is([data-e2e="recommend-list-item-container"], [data-e2e="feed-video"], [data-e2e="video-card"])`,
  `#main-content-homepage_follow :is(${classEnds("DivOneColSkeletonCard")}, ${classEnds("ActionItemPlaceHolder")})`,
  `#app ${classEnds("NavTab")} > :nth-child(2)`,
  `#app ${classEnds("DivLoadingContainer")}`,
  `#app ${classEnds("DivOpenTikTokButtonWrapper")}`
);

// A sidebar link, hidden on every page together with its wrappers (the <h2>), so the menu closes up.
const tiktokNav = (name: string, up = 2): Target => ({ css: `[data-e2e="nav-${name}"]`, up, paths: ["*"] });

const redditFront = ["/", "/best", "/hot", "/new", "/top", "/rising", "/r/all/**", "/r/popular/**"];

// A channel page: desktop marks it with page-subtype, mobile with the channel header portal.
const ytChannel = `:is([page-subtype="channels"], ytm-browse:has(> #page-header-portal-channels))`;
// Shorts in a page's content: the Shorts tab, shelves, and cards that link to a Short.
const shortsOnPage = [
  `yt-tab-shape[tab-title="Shorts"]`,
  `ytd-reel-shelf-renderer, ytm-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts]`,
  `:is(grid-shelf-view-model, ytd-rich-section-renderer, ytd-video-renderer, ytd-rich-item-renderer, ytm-rich-item-renderer):has(a[href^="/shorts/"])`
].join(", ");

const discover = `#app ${classEnds("DivNewDiscoverContainer")}`;

export const rules: Rule[] = [
  // X / Twitter. Its markup has no stable ids or class names, so most rules find a
  // heading by its text and hide the box it belongs to (`up`). English UI only.
  {
    id: "x.home",
    label: "Home timeline",
    hint: "For You and Following feeds",
    site: "x",
    paths: ["/", "/home"],
    message: "Timeline blocked.",
    // The headings only exist on their own page, so these apply everywhere (no flash while X swaps pages).
    targets: [{ css: "h2.sr-only", text: "Your Home Timeline", up: 1, paths: ["*"] }]
  },
  {
    id: "x.explore",
    label: "Explore",
    hint: "Trending and topic feeds, with their tabs",
    site: "x",
    paths: ["/explore/**"],
    message: "Explore blocked.",
    targets: [
      { css: "h2.sr-only", text: "Explore", up: 1, paths: ["*"] },
      { css: `:has(+ section > h2.sr-only):has(a[href^="/explore/tabs/"])`, paths: ["*"] }
    ]
  },
  {
    id: "x.homepage",
    label: "Entire Home page",
    hint: "Fallback if the timeline rule stops working; also hides the Home button",
    site: "x",
    paths: ["/", "/home"],
    message: "Home blocked.",
    defaultOff: true,
    targets: [{ css: `:is(main, [role="main"])` }, { css: `a[aria-label="Home"]`, paths: ["*"] }]
  },
  {
    id: "x.explorepage",
    label: "Entire Explore page",
    hint: "Fallback if the Explore rule stops working; also hides the Explore button",
    site: "x",
    paths: ["/explore/**"],
    message: "Explore blocked.",
    defaultOff: true,
    targets: [{ css: `:is(main, [role="main"])` }, { css: `a[aria-label="Search and explore"]`, paths: ["*"] }]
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
    hint: "What’s happening, Today’s News, Who to follow",
    site: "x",
    paths: ["*"],
    targets: [xBox("What’s happening"), xBox("Today’s News"), xBox("Who to follow"), xBox(grok)]
  },
  {
    id: "x.premium",
    label: "Premium upsells",
    hint: "Subscribe and Grok prompts in the menu and sidebar",
    site: "x",
    paths: ["*"],
    targets: [...css(`:is([aria-label="Premium"], [data-testid="premium-signup-tab"], [aria-label="${grok}"])`), xBox(grok)]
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
      { css: "#popular-posts, #all-posts, #home-posts", up: 1 },
      { css: "#popular-posts, #all-posts", up: 1, shadow: "left-nav-top-section" }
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
      { css: `[tab-identifier="FEwhat_to_watch"]`, up: 1 }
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
    targets: [
      { css: ".pivot-shorts", up: 1 },
      // Channel pages keep their Shorts (see below); the menu entries sit outside the page.
      ...css(`:is([aria-label="Shorts"], [title="Shorts"], ${shortsOnPage}):not(${ytChannel} *)`)
    ]
  },
  {
    id: "youtube.shorts.channels",
    label: "Hide on channel pages",
    hint: "The Shorts tab and shelves on a channel",
    site: "youtube",
    paths: ["*"],
    defaultOff: true,
    targets: css(`${ytChannel} :is([aria-label="Shorts"], [title="Shorts"], ${shortsOnPage})`)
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
    targets: [
      ...tiktokFeed,
      tiktokNav("following"),
      // "Following accounts" in the sidebar.
      { css: `[data-e2e="following-accounts"]`, up: 2, paths: ["*"] }
    ]
  },
  {
    id: "tiktok.friends",
    label: "Friends feed",
    site: "tiktok",
    paths: ["/friends/**"],
    message: "Friends blocked.",
    mute: true,
    targets: [...tiktokFeed, tiktokNav("friends")]
  },
  {
    id: "tiktok.shortdrama",
    label: "Short dramas",
    hint: "The short drama library and series",
    site: "tiktok",
    paths: ["/shortdrama/**"],
    message: "Short dramas blocked.",
    mute: true,
    targets: [{ css: `[data-e2e="short-drama-page"]`, paths: ["*"] }, tiktokNav("short-drama")]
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
    targets: [
      ...css(`#tiktok-live-main-container-id > .bg-UIPageFlat1 > :nth-child(2) > :first-child > :not(button)`),
      { css: `[data-e2e="live-side-nav-channel"]`, up: 2 },
      { css: `[data-e2e="LivePage-GetCoin"]`, up: 1 },
      tiktokNav("live", 3) // one wrapper more than the others
    ]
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
