import type { SiteContext } from "../siteDsl";
import { createPrompt } from "../prompt";

const PENDING_SHORT_KEY = "algoblockPendingShortId";
const REDIRECT_GUARD_KEY = "algoblockShortsRedirectGuard";
const REDIRECT_GUARD_TTL_MS = 1500;

const prompt = createPrompt({ onOpen: (url) => location.replace(url), onDismiss: () => {} });

export type HookResult = {
  stop?: boolean;
  message?: string;
};

export const handleYouTubeShortsRedirect = (ctx: SiteContext): HookResult | void => {
  const match = ctx.path.match(/^\/shorts\/([^\/?#]+)/);
  if (!match) return;
  const shortId = match[1];
  const mode = ctx.settings.youtube.shortsRedirectMode || "prompt";
  const watchUrl = shortId ? `https://www.youtube.com/watch?v=${encodeURIComponent(shortId)}` : "";
  const target = mode === "watch" ? watchUrl : `${location.origin}/`;
  const now = Date.now();

  try {
    const raw = sessionStorage.getItem(REDIRECT_GUARD_KEY) || "";
    const [prevId, prevTarget, prevTs] = raw.split("|");
    if (prevId === shortId && prevTarget === target && now - Number(prevTs || 0) < REDIRECT_GUARD_TTL_MS) {
      return { stop: true };
    }
  } catch (_) {}

  if (mode === "watch") {
    try {
      sessionStorage.setItem(REDIRECT_GUARD_KEY, `${shortId}|${target}|${now}`);
    } catch (_) {}
    location.replace(watchUrl);
    return { stop: true };
  }
  if (mode === "home") {
    sessionStorage.removeItem(PENDING_SHORT_KEY);
    try {
      sessionStorage.setItem(REDIRECT_GUARD_KEY, `${shortId}|${target}|${now}`);
    } catch (_) {}
    location.replace(target);
    return { stop: true };
  }
  sessionStorage.setItem(PENDING_SHORT_KEY, shortId);
  try {
    sessionStorage.setItem(REDIRECT_GUARD_KEY, `${shortId}|${target}|${now}`);
  } catch (_) {}
  location.replace(target);
  return { stop: true };
};

export const handleYouTubeShortsPending = (ctx: SiteContext): void => {
  const pendingShortId = sessionStorage.getItem(PENDING_SHORT_KEY) || "";
  if (!pendingShortId) return;
  const mode = ctx.settings.youtube.shortsRedirectMode || "prompt";
  const pendingWatch = `https://www.youtube.com/watch?v=${encodeURIComponent(pendingShortId)}`;
  sessionStorage.removeItem(PENDING_SHORT_KEY);

  if (mode === "watch") {
    location.replace(pendingWatch);
    return;
  }
  if (mode === "prompt") {
    prompt.show(pendingShortId, pendingWatch, ctx.settings.youtube.shortsPromptDurationSec);
  }
};
