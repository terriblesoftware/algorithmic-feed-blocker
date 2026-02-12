import { setAttr, removeNodes } from "../dom";

export function handleX(): string {
  const isHome = location.pathname === "/" || location.pathname.startsWith("/home");
  let shouldBlock = false;
  if (isHome) {
    const activeTab = document.querySelector('a[role="tab"][aria-selected="true"]');
    if (activeTab) {
      const label = (activeTab.textContent || "").toLowerCase();
      shouldBlock = !label.includes("following");
    } else shouldBlock = true;
  }
  setAttr("data-algoblock-x-for-you", shouldBlock);
  if (shouldBlock) {
    removeNodes('[aria-labelledby="accessible-list-1"], [role="status"], [aria-label="Loading timeline"], [role="complementary"]');
  }
  return shouldBlock ? "For You blocked." : "";
}
