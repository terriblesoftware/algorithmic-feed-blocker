import { setAttr } from "../dom";
import { getPathname } from "../location";
import { applyRules } from "../selectorRules";
import { tiktokRules } from "../hostRules";

export function handleTikTok(): string {
  const path = getPathname();
  const isForYou = path === "/" || path.startsWith("/foryou");
  setAttr("data-algoblock-tiktok-recs", isForYou);
  if (isForYou) applyRules(tiktokRules.forYou);
  return isForYou ? "For You blocked." : "";
}
