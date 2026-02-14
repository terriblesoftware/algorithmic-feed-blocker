import { settingsState } from "../settings";
import { setAttr } from "../dom";
import { createPrompt } from "../prompt";
import { getPathname } from "../location";
import { applyRules } from "../selectorRules";
import { youtubeRules, youtubeWatchRules } from "../hostRules";

const PENDING_SHORT_KEY = "algoblockPendingShortId";

const prompt = createPrompt({ onOpen: (url) => location.replace(url), onDismiss: () => {} });
export function handleYouTube(): string {
  const path = getPathname();
  const shortMatch = path.match(/^\/shorts\/([^\/?#]+)/);
  const shortId = shortMatch ? shortMatch[1] : "";
  const mode = settingsState.settings.shortsRedirectMode || "prompt";
  const watchUrl = shortId ? `https://www.youtube.com/watch?v=${encodeURIComponent(shortId)}` : "";

  if (shortId) {
    if (mode === "watch") {
      location.replace(watchUrl);
      return "";
    }
    if (mode === "home") {
      sessionStorage.removeItem(PENDING_SHORT_KEY);
      location.replace(`${location.origin}/`);
      return "";
    }
    // prompt
    sessionStorage.setItem(PENDING_SHORT_KEY, shortId);
    location.replace(`${location.origin}/`);
    return "";
  }

  const pendingShortId = sessionStorage.getItem(PENDING_SHORT_KEY) || "";
  if (pendingShortId) {
    const pendingWatch = `https://www.youtube.com/watch?v=${encodeURIComponent(pendingShortId)}`;
    sessionStorage.removeItem(PENDING_SHORT_KEY);
    if (mode === "watch") {
      location.replace(pendingWatch);
      return "";
    }
    if (mode === "prompt") {
      prompt.show(pendingShortId, pendingWatch, settingsState.settings.shortsPromptDurationSec);
    }
  }

  const homeBlock =
    path === "/" ||
    path.startsWith("/feed/") ||
    path.startsWith("/feed/explore") ||
    path.startsWith("/feed/what_to_watch") ||
    path.startsWith("/feed/today");
  const watchBlock = path.startsWith("/watch");
  const isMobileHost = location.hostname.startsWith("m.");
  setAttr("data-algoblock-youtube-home", homeBlock);
  setAttr("data-algoblock-youtube-watch", watchBlock);
  setAttr("data-algoblock-youtube-shorts", false);

  if (homeBlock) {
    applyRules(isMobileHost ? youtubeRules.homeMobile : youtubeRules.home);
    return "Recommendations blocked.";
  }
  if (watchBlock) {
    applyRules(youtubeWatchRules.watch);
    return "Up next blocked.";
  }
  return "";
}
