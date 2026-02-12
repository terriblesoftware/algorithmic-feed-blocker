import { settingsState } from "../settings";
import { setAttr, removeNodes, stopMedia } from "../dom";
import { createPrompt } from "../prompt";

const PENDING_SHORT_KEY = "algoblockPendingShortId";

const prompt = createPrompt({ onOpen: (url) => location.replace(url), onDismiss: () => {} });
const dbg = (...args: any[]) => {
  try {
    console.log("[AFB][yt]", ...args);
  } catch (_) {}
};

export function handleYouTube(): string {
  const path = (location.pathname || "/").replace(/\/+$/, "") || "/";
  const shortMatch = path.match(/^\/shorts\/([^\/?#]+)/);
  const shortId = shortMatch ? shortMatch[1] : "";
  const mode = settingsState.settings.shortsRedirectMode || "prompt";
  const watchUrl = shortId ? `https://www.youtube.com/watch?v=${encodeURIComponent(shortId)}` : "";
  dbg("path", path, "mode", mode, "shortId", shortId, "loaded", settingsState.loaded);

  if (shortId) {
    if (mode === "watch") {
      dbg("shorts mode=watch → redirect to watch");
      location.replace(watchUrl);
      return "";
    }
    if (mode === "home") {
      dbg("shorts mode=home → redirect home without prompt");
      sessionStorage.removeItem(PENDING_SHORT_KEY);
      location.replace(`${location.origin}/`);
      return "";
    }
    // prompt
    dbg("shorts mode=prompt → redirect home and queue prompt");
    sessionStorage.setItem(PENDING_SHORT_KEY, shortId);
    location.replace(`${location.origin}/`);
    return "";
  }

  const pendingShortId = sessionStorage.getItem(PENDING_SHORT_KEY) || "";
  if (pendingShortId) {
    const pendingWatch = `https://www.youtube.com/watch?v=${encodeURIComponent(pendingShortId)}`;
    sessionStorage.removeItem(PENDING_SHORT_KEY);
    if (mode === "watch") {
      dbg("pending short id; mode=watch → open watch", pendingShortId);
      location.replace(pendingWatch);
      return "";
    }
    if (mode === "prompt") {
      dbg("pending short id; mode=prompt → show prompt", pendingShortId);
      prompt.show(pendingShortId, pendingWatch, settingsState.settings.shortsPromptDurationSec);
    }
  }

  const homeBlock =
    path === "/" ||
    path.startsWith("/feed/explore") ||
    path.startsWith("/feed/what_to_watch") ||
    path.startsWith("/feed/today");
  const watchBlock = path.startsWith("/watch");
  setAttr("data-algoblock-youtube-home", homeBlock);
  setAttr("data-algoblock-youtube-watch", watchBlock);
  setAttr("data-algoblock-youtube-shorts", false);

  if (homeBlock) {
    removeNodes(
      '#home-page-skeleton, #contents, #header, [aria-label="Shorts"], [title="Shorts"], .pivot-shorts, .pivot-bar-item-tab.pivot-shorts'
    );
    stopMedia("video, audio");
    return "Recommendations blocked.";
  }
  if (watchBlock) return "Up next blocked.";
  return "";
}
