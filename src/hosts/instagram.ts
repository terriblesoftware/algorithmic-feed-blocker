import { setAttr } from "../dom";
import { getPathname } from "../location";
import { applyRules } from "../selectorRules";
import { instagramRules } from "../hostRules";

export function handleInstagram(): string {
  const path = getPathname();
  const isFeed = path === "/" || path.startsWith("/explore") || path.startsWith("/reels") || path.startsWith("/video");
  const isDM = path.startsWith("/direct");
  const shouldBlock = isFeed && !isDM;
  setAttr("data-algoblock-instagram-feed", shouldBlock);
  if (shouldBlock) applyRules(instagramRules.feed);
  return shouldBlock ? "Feed blocked." : "";
}
