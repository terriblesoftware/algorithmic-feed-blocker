import { setAttr } from "../dom";

export function handleInstagram(): string {
  const path = (location.pathname || "/").replace(/\/+$/, "");
  const isFeed = path === "" || path === "/" || path.startsWith("/explore") || path.startsWith("/reels") || path.startsWith("/video");
  const isDM = path.startsWith("/direct");
  const shouldBlock = isFeed && !isDM;
  setAttr("data-algoblock-instagram-feed", shouldBlock);
  return shouldBlock ? "Feed blocked." : "";
}
