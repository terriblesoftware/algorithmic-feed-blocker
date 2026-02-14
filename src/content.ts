import { css } from "./style";
import { injectStyle, setAttr, appendToRoot } from "./dom";
import { loadSettings, wireSettings, settingsState, Theme } from "./settings";
import { setDebugTraceEnabled } from "./debug";
import { allHostFlags, detectHost } from "./hostRegistry";

const host = location.hostname || "";
const activeHost = detectHost(host);

const notice = document.createElement("div");
notice.id = "algoblock-notice";
notice.className = "algoblock-hidden";
let lastNotice = "";
let suppressed = "";
let hideTimer: number | null = null;
let scheduled = false;
let settingsReady: Promise<void> | null = null;
let mediaListener: MediaQueryList | null = null;

injectStyle("algoblock-style", css);

const loadSettingsOnce = () => {
  if (settingsState.loaded) return Promise.resolve();
  if (!settingsReady) {
    settingsReady = loadSettings()
      .then(() => {
        applyTheme(settingsState.settings.theme);
      })
      .catch(() => {})
      .finally(() => {
        settingsReady = null;
      });
  }
  return settingsReady;
};

function ensureNotice() {
  appendToRoot(notice);
}

function setNotice(text: string) {
  const message = text || "";
  const s = settingsState.settings;
  if (!s.showNotice || !message) {
    if (hideTimer) clearTimeout(hideTimer);
    notice.classList.add("algoblock-hidden");
    notice.textContent = "";
    lastNotice = "";
    suppressed = "";
    return;
  }
  if (message !== lastNotice) suppressed = "";
  if (suppressed === message && notice.classList.contains("algoblock-hidden")) return;
  if (message === lastNotice && !notice.classList.contains("algoblock-hidden")) return;
  lastNotice = message;
  if (hideTimer) clearTimeout(hideTimer);
  ensureNotice();
  notice.textContent = message;
  notice.classList.remove("algoblock-hidden");
  if (s.noticeDurationSec > 0) {
    const fadePadMs = 500;
    hideTimer = window.setTimeout(() => {
      notice.classList.add("algoblock-hidden");
      suppressed = lastNotice;
      lastNotice = "";
    }, s.noticeDurationSec * 1000 + fadePadMs);
  }
}

function applyTheme(theme: Theme) {
  const root = document.documentElement || document.body || document.head;
  if (!root) return;
  let resolved: Theme = theme || "system";
  if (resolved === "system") {
    const mq = mediaListener ?? window.matchMedia("(prefers-color-scheme: dark)");
    if (!mediaListener) {
      mediaListener = mq;
      mediaListener.addEventListener("change", () => applyTheme(settingsState.settings.theme));
    }
    resolved = mq.matches ? "dark" : "light";
  }
  root.setAttribute("data-algoblock-theme", resolved);
}

function primeBlocking() {
  if (!activeHost) return;
  activeHost.primeFlags.forEach((flag) => setAttr(flag, true));
}

function clearFlags() {
  const root = document.documentElement || document.body || document.head;
  if (!root) return;
  allHostFlags.forEach((a) => root.removeAttribute(a));
  setNotice("");
}

function update() {
  if (!settingsState.loaded) {
    loadSettingsOnce().then(() => scheduleUpdate());
    return;
  }
  if (!activeHost) {
    clearFlags();
    return;
  }
  setDebugTraceEnabled(!!settingsState.settings.debugTrace);
  const message = activeHost.handle();
  applyTheme(settingsState.settings.theme);

  if (message && suppressed === message) return;
  setNotice(message);
}

function scheduleUpdate() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    update();
  });
}

function init() {
  primeBlocking();
  loadSettingsOnce().then(() => {
    update();
    window.setInterval(update, 1200);
    const quickInterval = window.setInterval(update, 200);
    window.setTimeout(() => {
      clearInterval(quickInterval);
    }, 5000);
    const observer = new MutationObserver(() => scheduleUpdate());
    const root = document.documentElement || document.body || document.head;
    if (root) observer.observe(root, { childList: true, subtree: true });
  });

  wireSettings(() => {
    applyTheme(settingsState.settings.theme);
    setDebugTraceEnabled(!!settingsState.settings.debugTrace);
    update();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") update();
  });

  const preNavUpdate = () => {
    update();
  };

  ["pageshow", "popstate", "hashchange", "DOMContentLoaded"].forEach((evt) =>
    window.addEventListener(evt, preNavUpdate)
  );

  document.addEventListener("readystatechange", preNavUpdate);

}

init();
