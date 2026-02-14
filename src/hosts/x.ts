import { setAttr } from "../dom";
import { applyRules } from "../selectorRules";
import { xRules } from "../hostRules";

export function handleX(): string {
  const isHome = location.pathname === "/" || location.pathname.startsWith("/home");
  const isExplore = location.pathname.startsWith("/explore");
  const isStatus = /\/status\/\d+/.test(location.pathname);
  let shouldBlock = false;
  if (isHome) {
    const activeTab = document.querySelector('a[role="tab"][aria-selected="true"]');
    if (activeTab) {
      const label = (activeTab.textContent || "").toLowerCase();
      shouldBlock = !label.includes("following");
    } else shouldBlock = true;
  }
  setAttr("data-algoblock-x-for-you", shouldBlock);
  applyRules(xRules.removeTrending);
  if (isExplore) applyRules(xRules.removeExplore);
  if (isStatus) applyRules(xRules.removeConversation);
  if (shouldBlock) {
    applyRules(xRules.removeOnBlock);
  }
  return shouldBlock ? "For You blocked." : "";
}
