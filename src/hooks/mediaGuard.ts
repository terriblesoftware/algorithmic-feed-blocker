import { isDebugTraceEnabled } from "../debug";

declare const browser: any;
declare const chrome: any;

type MediaGuardState = {
  htmlMedia: boolean;
  webAudio: boolean;
};

const state: MediaGuardState = {
  htmlMedia: false,
  webAudio: false
};

let installed = false;
let lastState: MediaGuardState = { ...state };

const trackedMedia = new Set<HTMLMediaElement>();
const trackedContexts = new Set<AudioContext>();
const MAX_LOGS = 5;
let blockedLogs = 0;

const EVENT_NAME = "algoblock-media-guard";

const injectPageGuard = () => {
  const root = document.documentElement || document.head || document.body;
  if (!root) return false;
  const win = window as any;
  if (win.__algoblockMediaGuardInjected) return true;
  const script = document.createElement("script");
  try {
    if (typeof browser !== "undefined" && browser.runtime?.getURL) {
      script.src = browser.runtime.getURL("algoblock-media-guard.js");
    } else if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
      script.src = chrome.runtime.getURL("algoblock-media-guard.js");
    } else {
      return false;
    }
  } catch (_) {
    return false;
  }
  root.appendChild(script);
  win.__algoblockMediaGuardInjected = true;
  return true;
};

const log = (message: string, meta?: Record<string, unknown>) => {
  if (!isDebugTraceEnabled()) return;
  if (meta) {
    console.log("[algoblock][media]", message, meta);
  } else {
    console.log("[algoblock][media]", message);
  }
};

const safeResolve = () => Promise.resolve();

const install = () => {
  if (installed) return;
  installed = true;

  if (typeof HTMLMediaElement !== "undefined") {
    const originalPlay = HTMLMediaElement.prototype.play as (...args: any[]) => Promise<any>;
    if (!(originalPlay as any).__algoblockWrapped) {
      HTMLMediaElement.prototype.play = function (...args: any[]) {
        trackedMedia.add(this);
        if (!state.htmlMedia) return originalPlay.apply(this, args as any);
        try {
          this.pause();
          (this as any).muted = true;
          (this as any).currentTime = 0;
          (this as any).removeAttribute?.("autoplay");
          if (blockedLogs < MAX_LOGS) {
            blockedLogs += 1;
            log("blocked HTMLMediaElement.play()", { tag: this.tagName, connected: (this as any).isConnected });
          }
        } catch (_) {}
        return safeResolve();
      };
      (HTMLMediaElement.prototype.play as any).__algoblockWrapped = true;
    }
  }

  if (typeof AudioContext !== "undefined") {
    const originalResume = AudioContext.prototype.resume as (...args: any[]) => Promise<any>;
    if (!(originalResume as any).__algoblockWrapped) {
      AudioContext.prototype.resume = function (...args: any[]) {
        trackedContexts.add(this);
        if (!state.webAudio) return originalResume.apply(this, args as any);
        try {
          if (blockedLogs < MAX_LOGS) {
            blockedLogs += 1;
            log("blocked AudioContext.resume()", { state: this.state });
          }
          return this.suspend();
        } catch (_) {
          return safeResolve();
        }
      };
      (AudioContext.prototype.resume as any).__algoblockWrapped = true;
    }
  }
};

const stopTracked = () => {
  trackedMedia.forEach((media) => {
    try {
      media.pause();
      media.muted = true;
      media.currentTime = 0;
    } catch (_) {}
  });
  trackedContexts.forEach((ctx) => {
    try {
      ctx.suspend();
    } catch (_) {}
  });
  if (trackedMedia.size || trackedContexts.size) {
    log("stopped tracked media", {
      media: trackedMedia.size,
      contexts: trackedContexts.size
    });
  }
};

export const setMediaGuard = (next: Partial<MediaGuardState>) => {
  injectPageGuard();
  install();
  state.htmlMedia = !!next.htmlMedia;
  state.webAudio = !!next.webAudio;
  const enabled = state.htmlMedia || state.webAudio;
  const wasEnabled = lastState.htmlMedia || lastState.webAudio;
  if (enabled && !wasEnabled) stopTracked();
  if (enabled !== wasEnabled) {
    log("media guard toggled", { enabled, htmlMedia: state.htmlMedia, webAudio: state.webAudio });
  }
  lastState = { ...state };

  try {
    window.dispatchEvent(
      new CustomEvent(EVENT_NAME, {
        detail: JSON.stringify({
          htmlMedia: state.htmlMedia,
          webAudio: state.webAudio,
          debug: isDebugTraceEnabled()
        })
      })
    );
  } catch (_) {}
};

// Install immediately so we can observe early media activity, even before routes enable blocking.
install();
injectPageGuard();

export type { MediaGuardState };
