import { css } from "./style";
import { injectStyle, setAttr, appendToRoot } from "./dom";
import { loadSettings, wireSettings, settingsState, Theme } from "./settings";
import { handleYouTube } from "./hosts/youtube";
import { handleX } from "./hosts/x";
import { handleReddit } from "./hosts/reddit";
import { handleTikTok } from "./hosts/tiktok";
import { handleInstagram } from "./hosts/instagram";

const log = (...args: any[]) => {
  try {
    console.log("[AFB]", ...args);
  } catch (_) {}
};

const host = location.hostname || "";
const isX = /(^|\.)x\.com$/i.test(host) || /(^|\.)twitter\.com$/i.test(host);
const isReddit = /(^|\.)reddit\.com$/i.test(host);
const isYT = /(^|\.)youtube\.com$/i.test(host);
const isTikTok = /(^|\.)tiktok\.com$/i.test(host);
const isInstagram = /(^|\.)instagram\.com$/i.test(host);

const notice = document.createElement("div");
notice.id = "algoblock-notice";
notice.className = "algoblock-hidden";
let lastNotice = "";
let suppressed = "";
let hideTimer: number | null = null;
let navHoldUntil = 0;
let scheduled = false;
let interval: number | null = null;
let quickInterval: number | null = null;
let observer: MutationObserver | null = null;
let settingsReady: Promise<any> | null = null;
let mediaListener: MediaQueryList | null = null;

injectStyle("algoblock-style", css);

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
  if (isX) setAttr("data-algoblock-x-for-you", true);
  if (isReddit) setAttr("data-algoblock-reddit-home", true);
  if (isYT) {
    setAttr("data-algoblock-youtube-home", true);
    setAttr("data-algoblock-youtube-watch", true);
    setAttr("data-algoblock-youtube-shorts", true);
  }
  if (isTikTok) setAttr("data-algoblock-tiktok-recs", true);
  if (isInstagram) setAttr("data-algoblock-instagram-feed", true);
}

function clearFlags() {
  const root = document.documentElement || document.body || document.head;
  if (!root) return;
  [
    "data-algoblock-x-for-you",
    "data-algoblock-reddit-home",
    "data-algoblock-youtube-home",
    "data-algoblock-youtube-watch",
    "data-algoblock-youtube-shorts",
    "data-algoblock-tiktok-recs",
    "data-algoblock-instagram-feed",
    "data-algoblock-navhold"
  ].forEach((a) => root.removeAttribute(a));
  setNotice("");
}

function update() {
  if (!settingsState.loaded) {
    if (!settingsReady) settingsReady = loadSettings();
    settingsReady!
      .then(() => {
        log("settings loaded during update", settingsState.settings);
        applyTheme(settingsState.settings.theme);
        scheduleUpdate();
      })
      .catch((err) => log("settings load failed during update", err));
    return;
  }
  const now = performance.now();
  const navHolding = now < navHoldUntil;
  setAttr("data-algoblock-navhold", navHolding);
  if (navHolding) {
    primeBlocking();
    return;
  }

  let message = "";
  if (isX) message = handleX();
  else if (isReddit) message = handleReddit();
  else if (isYT) message = handleYouTube();
  else if (isTikTok) message = handleTikTok();
  else if (isInstagram) message = handleInstagram();
  else {
    clearFlags();
    return;
  }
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

function startNavHold(ms = 1200) {
  navHoldUntil = Math.max(navHoldUntil, performance.now() + ms);
}

function init() {
  primeBlocking();
  settingsReady = loadSettings();
  settingsReady.then(() => {
    settingsReady = null;
    log("settings loaded on init", settingsState.settings);
    applyTheme(settingsState.settings.theme);
    update();
    interval = window.setInterval(update, 1200);
    quickInterval = window.setInterval(update, 200);
    window.setTimeout(() => {
      if (quickInterval) clearInterval(quickInterval);
      quickInterval = null;
    }, 5000);
    observer = new MutationObserver(() => scheduleUpdate());
    const root = document.documentElement || document.body || document.head;
    if (root) observer.observe(root, { childList: true, subtree: true });
  });

  wireSettings(() => {
    applyTheme(settingsState.settings.theme);
    update();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") update();
  });

  const preNavUpdate = () => {
    startNavHold();
    update();
  };

  ["pageshow", "popstate", "hashchange", "DOMContentLoaded"].forEach((evt) =>
    window.addEventListener(evt, preNavUpdate)
  );

  document.addEventListener("readystatechange", preNavUpdate);

  ["pushState", "replaceState"].forEach((method) => {
    const original: any = (history as any)[method];
    if (typeof original !== "function") return;
    (history as any)[method] = function (...args: any[]) {
      primeBlocking();
      startNavHold();
      const result = original.apply(this, args);
      update();
      window.dispatchEvent(new Event("locationchange"));
      return result;
    };
  });

  window.addEventListener("locationchange", preNavUpdate);

  window.addEventListener("beforeunload", () => {
    if (interval) clearInterval(interval);
    if (quickInterval) clearInterval(quickInterval!);
    if (observer) observer.disconnect();
  });
}

init();
