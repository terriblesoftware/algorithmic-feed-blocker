import { actions, rule, Rule, steps } from "./selectorRules";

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

export const xRules: { removeOnBlock: Rule[] } = {
  removeOnBlock: [rule([steps.select(join(xRemoveSelectors))], actions.remove())]
};

export const redditRules: { removeOnFront: Rule[] } = {
  removeOnFront: [rule([steps.select(join(redditRemoveSelectors))], actions.remove())]
};

export const youtubeRules: { home: Rule[] } = {
  home: [
    rule([steps.select(join(youtubeHomeRemoveSelectors))], actions.remove()),
    rule([steps.select(join(youtubeHomeStopSelectors))], actions.stopMedia())
  ]
};

const youtubeWatchRemoveSelectors = [
  "#related",
  ".related-items-container",
  '[section-identifier="related-items"]'
];

export const youtubeWatchRules: { watch: Rule[] } = {
  watch: [rule([steps.select(join(youtubeWatchRemoveSelectors))], actions.remove())]
};

export const tiktokRules: { forYou: Rule[] } = {
  forYou: [rule([steps.select(join(tiktokStopSelectors))], actions.stopMedia())]
};
