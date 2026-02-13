import { setAttr } from "../dom";
import { getPathname } from "../location";

export function handleInstagram(): string {
  const path = getPathname();
  const isFeed = path === "/" || path.startsWith("/explore") || path.startsWith("/reels") || path.startsWith("/video");
  const isDM = path.startsWith("/direct");
  const shouldBlock = isFeed && !isDM;
  setAttr("data-algoblock-instagram-feed", shouldBlock);
  return shouldBlock ? "Feed blocked." : "";
}
