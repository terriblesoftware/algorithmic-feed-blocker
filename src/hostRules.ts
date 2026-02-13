import { Rule, m } from "./selectorRules";

// Keep selectors centralized; add chain steps here rather than in host handlers.

const join = (selectors: string[]) => selectors.join(", ");

const xRemoveSelectors = [
  '[aria-labelledby="accessible-list-1"]',
  '[role="status"]',
  '[aria-label="Loading timeline"]',
  '[role="complementary"]'
];

const redditRemoveSelectors = ["#main-content"];

const youtubeHomeRemoveSelectors = [
  "#home-page-skeleton",
  "#contents",
  "#header",
  '[aria-label="Shorts"]',
  '[title="Shorts"]',
  ".pivot-shorts",
  ".pivot-bar-item-tab.pivot-shorts"
];

const youtubeHomeStopSelectors = ["video", "audio"];

const tiktokStopSelectors = ["video", "audio", "canvas"];

const xTrendingScope = '[aria-label="Trending"]';

export const xRules: { removeOnBlock: Rule[]; removeExplore: Rule[]; removeTrending: Rule[] } = {
  removeOnBlock: [
    ...m().select(join(xRemoveSelectors)).remove().build(),
    ...m().select('[aria-label="Timeline: Your Home Timeline"]').parent(2).remove().build(),
    ...m().select('[aria-label="Home timeline"]').once("tabs-pruned", (chain) => chain.removeFirstChild()).build()
  ],
  removeExplore: [
    ...m().select('[aria-label="Timeline: Explore"]').parent(2).remove().build(),
    ...m().select('[aria-label="Home timeline"]').select("nav").remove().build(),
    ...m().select('[aria-label="Loading timeline"]').remove().build()
  ],
  removeTrending: [
    ...m().select(xTrendingScope).select('[aria-label="Subscribe to Premium"]').parent(2).remove().build(),
    ...m().select(xTrendingScope).select('[data-testid="news_sidebar"]').parent(1).remove().build(),
    ...m().select(xTrendingScope).select('[aria-label="Timeline: Trending now"]').parent(2).remove().build(),
    ...m().select(xTrendingScope).select('[aria-label="Who to follow"]').parent(2).remove().build()
  ]
};

export const redditRules: { removeOnFront: Rule[] } = {
  removeOnFront: [...m().select(join(redditRemoveSelectors)).remove().build()]
};

export const youtubeRules: { home: Rule[] } = {
  home: [
    ...m().select(join(youtubeHomeRemoveSelectors)).remove().build(),
    ...m().select(join(youtubeHomeStopSelectors)).stopMedia().build()
  ]
};

const youtubeWatchRemoveSelectors = [
  "#related",
  ".related-items-container",
  '[section-identifier="related-items"]'
];

export const youtubeWatchRules: { watch: Rule[] } = {
  watch: [...m().select(join(youtubeWatchRemoveSelectors)).remove().build()]
};

export const tiktokRules: { forYou: Rule[] } = {
  forYou: [...m().select(join(tiktokStopSelectors)).stopMedia().build()]
};
