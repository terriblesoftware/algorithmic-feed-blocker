import { monad, cond, Cond } from "./selectorRules";
import type { HostEntry } from "./siteDsl";
import { host, hook, route, whenSetting } from "./siteDsl";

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

const xTrendingScope = cond.attr("aria-label", "Trending");

export const sites: HostEntry[] = [
  host(["x.com", "twitter.com", "*.x.com", "*.twitter.com"], [
    route("*", {
      selectors: [
        monad()
          .root()
          .select(any(cond.attr("aria-label", "Premium"), cond.attr("data-testid", "premium-signup-tab")))
          .remove(),
        monad()
          .root()
          .select(xTrendingScope)
          .select(cond.attr("aria-label", "Subscribe to Premium"))
          .parent(2)
          .remove(),
        monad().root().select(xTrendingScope).select(cond.attr("data-testid", "news_sidebar")).parent(1).remove(),
        monad()
          .root()
          .select(xTrendingScope)
          .select(cond.attr("aria-label", "Timeline: Trending now"))
          .parent(2)
          .remove(),
        monad()
          .root()
          .select(xTrendingScope)
          .select(cond.attr("aria-label", "Who to follow"))
          .parent(2)
          .remove(),
        monad().root().select(xTrendingScope).children().removeChildren(cond.has(cond.attrPrefix("aria-label", "Broadcast")))
      ]
    }),
    route("/explore/**", {
      selectors: [
        monad().root().select(cond.attr("aria-label", "Timeline: Explore")).parent(2).remove(),
        monad().root().select(cond.attr("aria-label", "Home timeline")).select(cond.tag("nav")).remove(),
        monad().root().select(cond.attr("aria-label", "Loading timeline")).remove()
      ]
    }),
    route("/*/status/*", {
      selectors: [
        monad()
          .root()
          .select(cond.attr("aria-label", "Timeline: Conversation"))
          .children()
          .first()
          .retainChildrenUntil(
            cond.and(
              cond.has(cond.tag("span")),
              cond.not(cond.has(cond.and(cond.tag("span"), cond.textContains("Probable spam")))),
              cond.not(cond.has(cond.tag("article")))
            )
          )
      ]
    }),
    route(["/", "/home"], {
      flags: ["data-algoblock-x-for-you"],
      message: "For You blocked.",
      selectors: [
        monad().root().select(xRemoveSelector).remove(),
        monad().root().select(cond.attr("aria-label", "Timeline: Your Home Timeline")).parent(2).remove(),
        monad()
          .root()
          .select(cond.and(cond.tag("main"), cond.attr("role", "main")))
          .select(cond.tag("article"))
          .remove(),
        monad()
          .root()
          .select(cond.and(cond.tag("main"), cond.attr("role", "main")))
          .select(cond.and(cond.tag("div"), cond.attr("data-testid", "cellInnerDiv")))
          .remove(),
        monad().root().select(cond.attr("aria-label", "Timeline: Explore")).remove(),
        monad().root().select(cond.attr("aria-label", "Timeline: Trending now")).remove(),
        monad()
          .root()
          .select(cond.attr("aria-label", "Home timeline"))
          .once("tabs-pruned", (chain) => chain.branch((b) => b.children().first().remove()))
      ]
    })
  ]),
  host(["reddit.com", "www.reddit.com"], [
    route("*", {
      selectors: [
        monad().root().select(cond.attr("noun", "games_drawer")).branch((b) => b.nextSibling().remove()).remove(),
        monad().root().select(cond.id("popular-posts")).parent(1).remove(),
        monad().root().select(cond.id("all-posts")).parent(1).remove(),
        monad().root().select(cond.id("home-posts")).parent(1).remove(),
        monad()
          .root()
          .select(cond.tag("left-nav-top-section"))
          .shadowRoot()
          .select(cond.id("popular-posts"))
          .parent(1)
          .remove(),
        monad()
          .root()
          .select(cond.tag("left-nav-top-section"))
          .shadowRoot()
          .select(cond.id("all-posts"))
          .parent(1)
          .remove()
      ]
    }),
    route(["/", "/best", "/hot", "/new", "/top", "/rising", "/r/all/**", "/r/popular/**"], {
      flags: ["data-algoblock-reddit-home"],
      message: "Front page blocked.",
      selectors: [
        monad()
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
              cond.and(
                cond.tag("search-dynamic-id-cache-controller"),
                cond.attr("search-telemetry-source", "popular_carousel")
              ),
              cond.tag("shreddit-gallery-carousel")
            )
          )
          .remove(),
        monad().root().select(cond.id("main-content")).remove(),
        monad().root().select(cond.tag("shreddit-feed")).remove(),
        monad().root().select(cond.tag("faceplate-batch")).remove(),
        monad().root().select(cond.attr("data-testid", "post-container")).remove()
      ]
    })
  ]),
  host(["m.youtube.com", "youtube.com", "www.youtube.com"], [
    route("/shorts", {
      redirect: "/"
    }),
    route("/shorts/*", {
      hooks: [hook.youtubeShortsRedirect()]
    }),
    route("/watch/**", {
      flags: ["data-algoblock-youtube-watch"],
      selectors: [
        monad()
          .root()
          .select(
            any(
              cond.id("related"),
              cond.id("related-skeleton"),
              cond.className("related-items-container"),
              cond.attr("section-identifier", "related-items")
            )
          )
          .remove()
      ]
    }),
    route("*", {
      hooks: [hook.youtubeShortsPending()]
    })
  ]),
  host(["youtube.com", "www.youtube.com"], [
    route(["/", "/feed/**"], {
      flags: ["data-algoblock-youtube-home"],
      message: "Recommendations blocked.",
      selectors: [
        monad().root().select(cond.className("pivot-shorts")).parent(1).remove(),
        monad().root().select(youtubeHomeRemoveSelector).remove()
      ]
    })
  ]),
  host(["m.youtube.com"], [
    route(["/", "/feed/**"], {
      flags: ["data-algoblock-youtube-home"],
      message: "Recommendations blocked.",
      selectors: [
        monad().root().select(cond.className("pivot-shorts")).parent(1).remove(),
        monad().root().select(cond.attr("tab-identifier", "FEwhat_to_watch")).parent(1).remove(),
        monad().root().select(youtubeHomeRemoveSelector).remove()
      ]
    })
  ]),
  host(["tiktok.com", "*.tiktok.com"], [
    route("/", {
      flags: ["data-algoblock-tiktok-recs"],
      message: "For You blocked.",
      hooks: [hook.mediaGuard({ htmlMedia: true, webAudio: true })],
      selectors: [
        monad().root().select(cond.id("column-list-container")).branch((b) => b.nextSibling().remove()).remove(),
        monad().root().select(cond.id("main-content-homepage_follow")).select(cond.classSuffix("DivOneColSkeletonCard")).hide(),
        monad().root().select(cond.id("main-content-homepage_follow")).select(cond.classSuffix("ActionItemPlaceHolder")).hide(),
        monad().root().select(cond.id("app")).select(cond.attr("data-e2e", "video-card")).removeChildren(cond.true()),
        monad().root().select(cond.id("app")).select(cond.classSuffix("NavTab")).children().nth(1).remove(),
        monad().root().select(cond.id("app")).select(cond.classSuffix("DivLoadingContainer")).remove(),
        monad().root().select(cond.id("app")).select(cond.classSuffix("DivOpenTikTokButtonWrapper")).remove(),
        monad().root().select(cond.id("app")).select(cond.attr("data-e2e", "nav-foryou")).remove()
      ]
    }),
    route(
      "/following/**",
      whenSetting("features.blockFollowingFeed", {
        flags: ["data-algoblock-tiktok-recs"],
        message: "Following blocked.",
        hooks: [hook.mediaGuard({ htmlMedia: true, webAudio: true })],
        selectors: [
          monad().root().select(cond.id("column-list-container")).branch((b) => b.nextSibling().remove()).remove(),
          monad().root().select(cond.id("main-content-homepage_follow")).select(cond.classSuffix("DivOneColSkeletonCard")).hide(),
          monad().root().select(cond.id("main-content-homepage_follow")).select(cond.classSuffix("ActionItemPlaceHolder")).hide(),
          monad().root().select(cond.id("app")).select(cond.attr("data-e2e", "video-card")).removeChildren(cond.true()),
          monad().root().select(cond.id("app")).select(cond.classSuffix("NavTab")).children().nth(1).remove(),
          monad().root().select(cond.id("app")).select(cond.classSuffix("DivLoadingContainer")).remove(),
          monad().root().select(cond.id("app")).select(cond.classSuffix("DivOpenTikTokButtonWrapper")).remove(),
          monad().root().select(cond.id("app")).select(cond.attr("data-e2e", "nav-foryou")).remove()
        ]
      })
    ),
    route("/explore/**", {
      message: "Explore blocked.",
      hooks: [hook.mediaGuard({ htmlMedia: true, webAudio: true })],
      selectors: [
        monad().root().select(cond.id("main-content-explore_page")).removeChildren(cond.true()),
        monad().root().select(cond.id("app")).select(cond.classSuffix("DivOpenTikTokButtonWrapper")).remove(),
        monad().root().select(cond.id("app")).select(cond.attr("data-e2e", "nav-foryou")).remove()
      ]
    }),
    route("/discover/**", {
      message: "Discover blocked.",
      hooks: [hook.mediaGuard({ htmlMedia: true, webAudio: true })],
      selectors: [
        monad().root().select(cond.id("app"))
          .select(cond.classSuffix("DivNewDiscoverContainer"))
          .retainChildren(cond.or(
              cond.classSuffix("DivPlaceholder"),
              cond.classSuffix("DivContainer"),
              cond.classSuffix("DivVideoListContainer"),
              cond.attr("data-e2e", "load-more-bottom"),
              cond.className("matrix-smart-wrapper")
          )),
        monad().root().select(cond.id("app"))
          .select(cond.classSuffix("DivNewDiscoverContainer"))
          .select(cond.className("matrix-smart-wrapper"))
          .removeChildren(cond.true()),
        monad().root().select(cond.id("app"))
          .select(cond.classSuffix("DivNewDiscoverContainer"))
          .select(cond.classSuffix("DivVideoListContainer"))
          .removeChildren(cond.true())
      ]
    }),
    route("/live/**", {
      message: "Live blocked.",
      hooks: [hook.mediaGuard({ htmlMedia: true, webAudio: true })],
      selectors: [
        monad()
          .root()
          .select(cond.id("tiktok-live-main-container-id"))
          .children(cond.className("bg-UIPageFlat1"))
          .children()
          .nth(1)
          .children()
          .first()
          .retainChildren(cond.tag("button")),
        monad().root().select(cond.attr("data-e2e", "live-side-nav-channel")).parent(2).remove(),
        monad().root().select(cond.attr("data-e2e", "LivePage-GetCoin")).parent().remove()
      ]
    })
  ]),
  host(["instagram.com", "*.instagram.com"], [
    route("/", {
      flags: ["data-algoblock-instagram-feed"],
      message: "Feed blocked.",
      selectors: [
        monad()
          .root()
          .select(cond.tag("main"))
          .children()
          .first()
          .children()
          .first()
          .remove()
      ]
    }),
    route("/reels/**", {
      flags: ["data-algoblock-instagram-feed"],
      message: "Reels blocked.",
      selectors: [monad().root().select(cond.tag("main")).removeChildren(cond.true())]
    }),
    route("/explore/**", {
      flags: ["data-algoblock-instagram-feed"],
      message: "Explore blocked.",
      selectors: [monad().root().select(cond.tag("main")).children().first().remove()]
    })
  ])
];
