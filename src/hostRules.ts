import { Rule, m, cond, Cond } from "./selectorRules";

// Keep selectors centralized; add chain steps here rather than in host handlers.

const any = (...selectors: Cond[]) => cond.or(...selectors);

const xRemoveSelector = any(
  cond.attr("aria-labelledby", "accessible-list-1"),
  cond.attr("role", "status"),
  cond.attr("aria-label", "Loading timeline"),
  cond.attr("role", "complementary")
);

const youtubeHomeRemoveSelector = any(
  cond.id("home-page-skeleton"),
  cond.attr("aria-label", "Shorts"),
  cond.attr("title", "Shorts"),
  cond.and(cond.tag("ytd-two-column-browse-results-renderer"), cond.attr("page-subtype", "home")),
  cond.className("pivot-shorts"),
  cond.and(cond.className("pivot-bar-item-tab"), cond.className("pivot-shorts"))
);

const youtubeHomeStopSelector = any(cond.tag("video"), cond.tag("audio"));

const tiktokStopSelector = any(cond.tag("video"), cond.tag("audio"), cond.tag("canvas"));
const tiktokRemoveSelector = any(
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "recommend")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "Recommend")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "ForYou")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "for-you")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "feed")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "scroll-list")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "browse-feed")),
  cond.and(cond.tag("div"), cond.attrContains("data-e2e", "video-feed")),
  cond.id("column-list-container"),
  cond.and(cond.tag("div"), cond.attrContains("id", "column-list")),
  cond.and(cond.tag("li"), cond.attrContains("data-e2e", "feed-item")),
  cond.and(cond.tag("li"), cond.attrContains("data-e2e", "search-video-item")),
  cond.and(cond.tag("div"), cond.attrContains("class", "FeedNavigationContainer")),
  cond.and(cond.tag("div"), cond.attrContains("class", "SectionActionBarContainer")),
  cond.and(cond.tag("div"), cond.attrContains("class", "DivOneColSkeletonContainer")),
  cond.and(cond.tag("div"), cond.attrContains("class", "DivOneColSkeletonCard")),
  cond.and(cond.tag("aside"), cond.attrContains("class", "AsideOneColumnSidebar")),
  cond.and(cond.tag("div"), cond.attrContains("class", "AsideOneColumnSidebar")),
  cond.tag("video"),
  cond.tag("canvas")
);

const instagramRemoveSelector = any(
  cond.and(cond.tag("main"), cond.attr("role", "main")),
  cond.and(cond.tag("div"), cond.attr("role", "feed")),
  cond.tag("article")
);

const xTrendingScope = cond.attr("aria-label", "Trending");

export const xRules: {
  removeOnBlock: Rule[];
  removeExplore: Rule[];
  removeTrending: Rule[];
  removeConversation: Rule[];
} = {
  removeOnBlock: [
    ...m().root().select(xRemoveSelector).remove().build(),
    ...m()
      .root()
      .select(cond.attr("aria-label", "Timeline: Your Home Timeline"))
      .parent(2)
      .remove()
      .build(),
    ...m()
      .root()
      .select(cond.and(cond.tag("main"), cond.attr("role", "main")))
      .select(cond.tag("article"))
      .remove()
      .build(),
    ...m()
      .root()
      .select(cond.and(cond.tag("main"), cond.attr("role", "main")))
      .select(cond.and(cond.tag("div"), cond.attr("data-testid", "cellInnerDiv")))
      .remove()
      .build(),
    ...m().root().select(cond.attr("aria-label", "Timeline: Explore")).remove().build(),
    ...m().root().select(cond.attr("aria-label", "Timeline: Trending now")).remove().build(),
    ...m()
      .root()
      .select(cond.attr("aria-label", "Home timeline"))
      .once("tabs-pruned", (chain) => chain.branch((b) => b.children().first().remove()))
      .build()
  ],
  removeExplore: [
    ...m()
      .root()
      .select(cond.attr("aria-label", "Timeline: Explore"))
      .parent(2)
      .remove()
      .build(),
    ...m().root().select(cond.attr("aria-label", "Home timeline")).select(cond.tag("nav")).remove().build(),
    ...m().root().select(cond.attr("aria-label", "Loading timeline")).remove().build()
  ],
  removeTrending: [
    ...m()
      .root()
      .select(any(cond.attr("aria-label", "Premium"), cond.attr("data-testid", "premium-signup-tab")))
      .remove()
      .build(),
    ...m()
      .root()
      .select(xTrendingScope)
      .select(cond.attr("aria-label", "Subscribe to Premium"))
      .parent(2)
      .remove()
      .build(),
    ...m()
      .root()
      .select(xTrendingScope)
      .select(cond.attr("data-testid", "news_sidebar"))
      .parent(1)
      .remove()
      .build(),
    ...m()
      .root()
      .select(xTrendingScope)
      .select(cond.attr("aria-label", "Timeline: Trending now"))
      .parent(2)
      .remove()
      .build(),
    ...m()
      .root()
      .select(xTrendingScope)
      .select(cond.attr("aria-label", "Who to follow"))
      .parent(2)
      .remove()
      .build(),
    ...m()
      .root()
      .select(xTrendingScope)
      .children()
      .removeChildren(cond.has(cond.attrPrefix("aria-label", "Broadcast")))
      .build()
  ],
  removeConversation: [
    ...m()
      .root()
      .select(cond.attr("aria-label", "Timeline: Conversation"))
      .children()
      .first()
      .retainChildrenUntil(
        cond.and(cond.has(cond.tag("span")), cond.not(cond.has(cond.tag("article"))))
      )
      .build()
  ]
};

export const redditRules: { removeOnFront: Rule[]; removeGlobal: Rule[] } = {
  removeOnFront: [
    ...m()
      .root()
      .select(
        any(
          cond.and(cond.tag("nav"), cond.attrContains("aria-label", "Sort")),
          cond.and(cond.tag("button"), cond.attrContains("aria-label", "Sort")),
          cond.and(cond.tag("a"), cond.attrPrefix("href", "/best")),
          cond.and(cond.tag("a"), cond.attrPrefix("href", "/hot")),
          cond.and(cond.tag("a"), cond.attrPrefix("href", "/new")),
          cond.and(cond.tag("a"), cond.attrPrefix("href", "/top")),
          cond.and(cond.tag("a"), cond.attrPrefix("href", "/rising")),
          cond.and(cond.tag("a"), cond.attrContains("href", "reddit.com/best")),
          cond.and(cond.tag("a"), cond.attrContains("href", "reddit.com/hot")),
          cond.and(cond.tag("a"), cond.attrContains("href", "reddit.com/new")),
          cond.and(cond.tag("a"), cond.attrContains("href", "reddit.com/top")),
          cond.and(cond.tag("a"), cond.attrContains("href", "reddit.com/rising")),
          cond.tag("shreddit-sort-dropdown"),
          cond.tag("faceplate-sort-dropdown"),
          cond.and(cond.tag("search-dynamic-id-cache-controller"), cond.attr("search-telemetry-source", "popular_carousel")),
          cond.tag("shreddit-gallery-carousel")
        )
      )
      .remove()
      .build(),
    ...m().root().select(cond.id("main-content")).remove().build(),
    ...m().root().select(cond.tag("shreddit-feed")).remove().build(),
    ...m().root().select(cond.tag("faceplate-batch")).remove().build(),
    ...m().root().select(cond.attr("data-testid", "post-container")).remove().build()
  ],
  removeGlobal: [
    // Remove games drawer + its following separator in left nav.
    ...m()
      .root()
      .select(cond.attr("noun", "games_drawer"))
      .branch((b) => b.nextSibling().remove())
      .remove()
      .build(),
    ...m().root().select(cond.id("popular-posts")).parent(1).remove().build(),
    ...m().root().select(cond.id("all-posts")).parent(1).remove().build(),
    ...m().root().select(cond.id("home-posts")).parent(1).remove().build(),
    ...m()
      .root()
      .trace("reddit popular shadow: start")
      .select(cond.tag("left-nav-top-section"))
      .trace("reddit popular shadow: after left-nav-top-section")
      .assertNonEmpty("left-nav-top-section missing")
      .shadowRoot()
      .trace("reddit popular shadow: after left-nav-top-section shadow")
      .assertNonEmpty("left-nav-top-section shadow missing")
      .select(cond.id("popular-posts"))
      .assertNonEmpty("popular-posts missing")
      .parent(1)
      .remove()
      .build("reddit-popular-shadow"),
    ...m()
      .root()
      .trace("reddit all shadow: start")
      .select(cond.tag("left-nav-top-section"))
      .trace("reddit all shadow: after left-nav-top-section")
      .assertNonEmpty("left-nav-top-section missing")
      .shadowRoot()
      .trace("reddit all shadow: after left-nav-top-section shadow")
      .assertNonEmpty("left-nav-top-section shadow missing")
      .select(cond.id("all-posts"))
      .assertNonEmpty("all-posts missing")
      .parent(1)
      .remove()
      .build("reddit-all-shadow")
  ]
};

export const youtubeRules: { home: Rule[]; homeMobile: Rule[] } = {
  home: [
    ...m()
      .root()
      .select(cond.className("pivot-shorts"))
      .parent(1)
      .remove()
      .build(),
    ...m().root().select(youtubeHomeRemoveSelector).remove().build(),
    ...m().root().select(youtubeHomeStopSelector).stopMedia().build()
  ],
  homeMobile: [
    ...m()
      .root()
      .select(cond.className("pivot-shorts"))
      .parent(1)
      .remove()
      .build(),
    ...m()
      .root()
      .select(cond.attr("tab-identifier", "FEwhat_to_watch"))
      .parent(1)
      .remove()
      .build(),
    ...m().root().select(youtubeHomeStopSelector).stopMedia().build()
  ]
};

const youtubeWatchRemoveSelector = any(
  cond.id("related"),
  cond.id("related-skeleton"),
  cond.className("related-items-container"),
  cond.attr("section-identifier", "related-items")
);

export const youtubeWatchRules: { watch: Rule[] } = {
  watch: [...m().root().select(youtubeWatchRemoveSelector).remove().build()]
};

export const tiktokRules: { forYou: Rule[] } = {
  forYou: [
    ...m().root().select(tiktokRemoveSelector).remove().build(),
    ...m().root().select(tiktokStopSelector).stopMedia().build()
  ]
};

export const instagramRules: { feed: Rule[] } = {
  feed: [
    ...m().root().select(instagramRemoveSelector).remove().build(),
    ...m().root().select(cond.tag("section")).children(cond.tag("main")).remove().build()
  ]
};
