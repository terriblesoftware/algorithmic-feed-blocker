import { setAttr } from "../dom";
import { getPathname } from "../location";
import { applyRules } from "../selectorRules";
import { redditRules } from "../hostRules";

export function handleReddit(): string {
  const path = getPathname();
  const frontRoots = ["/", "/best", "/hot", "/new", "/top", "/rising"];
  const isFront = frontRoots.includes(path) || path.startsWith("/r/all") || path.startsWith("/r/popular");
  setAttr("data-algoblock-reddit-home", isFront);
  applyRules(redditRules.removeGlobal);
  if (isFront) applyRules(redditRules.removeOnFront);
  return isFront ? "Front page blocked." : "";
}
