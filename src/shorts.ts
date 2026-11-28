// YouTube Shorts: send them home, to the regular player, or home with a prompt.
import { prompt } from "./ui.ts";
import type { Settings } from "./types.ts";

const PENDING = "afb-pending-short";
const GUARD = "afb-shorts-guard";
const GUARD_MS = 1500; // stops a redirect loop if the site bounces /watch back to /shorts

const session = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v);
    } catch {}
  }
};

const watchUrl = (id: string) => `${location.origin}/watch?v=${encodeURIComponent(id)}`;

const redirect = (id: string, target: string) => {
  const [lastId, lastTarget, at] = (session.get(GUARD) ?? "").split("|");
  if (lastId === id && lastTarget === target && Date.now() - Number(at) < GUARD_MS) return;
  session.set(GUARD, `${id}|${target}|${Date.now()}`);
  location.replace(target);
};

export const shorts = (path: string, s: Settings): void => {
  if (path === "/shorts") return location.replace(`${location.origin}/`);

  const id = path.match(/^\/shorts\/([^/]+)/)?.[1];
  if (id) {
    if (s.shortsMode === "watch") return redirect(id, watchUrl(id));
    session.set(PENDING, s.shortsMode === "prompt" ? id : null);
    return redirect(id, `${location.origin}/`);
  }

  const pending = session.get(PENDING);
  if (!pending) return;
  session.set(PENDING, null);
  if (s.shortsMode === "watch") location.replace(watchUrl(pending));
  else if (s.shortsMode === "prompt")
    prompt(pending, s.shortsPromptSec, s.theme, () => location.replace(watchUrl(pending)));
};
