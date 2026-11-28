// The two bits of in-page UI: the notice toast and the Shorts prompt.
import type { Theme } from "./types.ts";

const FADE_MS = 500;

export const uiCss = `
.afb-ui {
  color-scheme: light dark;
  --afb-bg: light-dark(#ffffff, #0f172a);
  --afb-text: light-dark(#0f172a, #e2e8f0);
  --afb-border: light-dark(#e2e8f0, #334155);
  --afb-primary: light-dark(#2563eb, #60a5fa);
  --afb-primary-contrast: light-dark(#ffffff, #0b1224);
  --afb-shadow: 0 10px 28px light-dark(rgba(15, 23, 42, 0.08), rgba(0, 0, 0, 0.35));
  position: fixed; z-index: 2147483647; top: 10px;
  background: var(--afb-bg); color: var(--afb-text);
  border: 1px solid var(--afb-border); border-radius: 10px; box-shadow: var(--afb-shadow);
  font: 600 12px/1.4 "Inter", system-ui, -apple-system, Segoe UI, sans-serif;
  transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
}
.afb-ui[data-theme="light"] { color-scheme: light; }
.afb-ui[data-theme="dark"] { color-scheme: dark; }
.afb-ui.afb-hidden { opacity: 0; pointer-events: none; }
.afb-notice { left: 50%; transform: translateX(-50%); padding: 6px 10px; font-size: 11px; }
.afb-notice.afb-hidden { transform: translate(-50%, -6px); }
.afb-prompt { right: 12px; min-width: 220px; padding: 10px 12px; }
.afb-prompt.afb-hidden { transform: translateY(-6px); }
.afb-prompt p { margin: 0 0 8px; }
.afb-prompt .afb-progress { height: 4px; margin-bottom: 8px; border-radius: 999px; overflow: hidden; background: var(--afb-border); }
.afb-prompt .afb-bar { height: 100%; width: 0; background: var(--afb-primary); }
.afb-prompt .afb-actions { display: flex; gap: 8px; }
.afb-prompt button {
  flex: 1; padding: 8px 10px; font: inherit; cursor: pointer; border-radius: 8px;
  color: var(--afb-primary-contrast); background: var(--afb-primary); border: none;
}
.afb-prompt button.afb-secondary { color: var(--afb-text); background: transparent; border: 1px solid var(--afb-border); }
`;

const element = (tag: string, className: string, text = ""): HTMLElement => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
};

const panel = (className: string): HTMLElement => element("div", `afb-ui afb-hidden ${className}`);

const mount = (el: HTMLElement, theme: Theme) => {
  el.dataset.theme = theme;
  if (!el.isConnected) document.documentElement.append(el);
};

let noticeEl: HTMLElement | undefined;
let noticeTimer = 0;
let lastMessage = "";

// Shows `message` when it changes; an empty message hides the notice.
export const notice = (message: string, sec: number, theme: Theme): void => {
  if (message === lastMessage) return;
  lastMessage = message;
  clearTimeout(noticeTimer);
  const el = (noticeEl ??= panel("afb-notice"));
  if (!message) {
    el.classList.add("afb-hidden");
    return;
  }
  el.textContent = message;
  mount(el, theme);
  el.classList.remove("afb-hidden");
  if (sec > 0) noticeTimer = window.setTimeout(() => el.classList.add("afb-hidden"), sec * 1000 + FADE_MS);
};

export const resetNotice = (): void => {
  lastMessage = "";
  noticeEl?.classList.add("afb-hidden");
};

// "Open short X in the regular player?" with a countdown bar.
export const prompt = (shortId: string, sec: number, theme: Theme, onOpen: () => void): void => {
  const el = panel("afb-prompt");
  const bar = element("div", "afb-bar");
  const progress = element("div", "afb-progress");
  progress.append(bar);
  const open = element("button", "", "Open");
  const dismiss = element("button", "afb-secondary", "Dismiss");
  const actions = element("div", "afb-actions");
  actions.append(open, dismiss);
  el.append(element("p", "", `Open short "${shortId}" in the video player?`), progress, actions);
  mount(el, theme);

  const close = () => {
    el.classList.add("afb-hidden");
    setTimeout(() => el.remove(), FADE_MS);
  };
  const timer = setTimeout(close, sec * 1000 + FADE_MS);
  open.onclick = () => {
    clearTimeout(timer);
    close();
    onOpen();
  };
  dismiss.onclick = () => {
    clearTimeout(timer);
    close();
  };
  // Two frames so the empty bar is painted before the transition starts.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      el.classList.remove("afb-hidden");
      bar.style.transition = `width ${sec}s linear`;
      bar.style.width = "100%";
    })
  );
};
