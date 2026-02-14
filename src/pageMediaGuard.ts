export {};

declare global {
  interface Window {
    __algoblockMediaGuardInjected?: boolean;
  }
}

const EVENT_NAME = "algoblock-media-guard";

(() => {
  if (window.__algoblockMediaGuardInjected) return;
  window.__algoblockMediaGuardInjected = true;

  const state = { htmlMedia: false, webAudio: false, debug: false };
  const trackedMedia = new Set<HTMLMediaElement>();
  const trackedContexts = new Set<AudioContext>();
  const MAX_LOGS = 5;
  let blockedLogs = 0;

  const log = (msg: string, meta?: Record<string, unknown>) => {
    if (!state.debug) return;
    try {
      if (meta) console.log("[algoblock][media]", msg, meta);
      else console.log("[algoblock][media]", msg);
    } catch (_) {}
  };

  const safeResolve = () => Promise.resolve();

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

  if (typeof HTMLMediaElement !== "undefined") {
    const originalPlay = HTMLMediaElement.prototype.play as (...args: any[]) => Promise<any>;
    if (!(originalPlay as any).__algoblockWrapped) {
      HTMLMediaElement.prototype.play = function (...args: any[]) {
        trackedMedia.add(this);
        if (!state.htmlMedia) return originalPlay.apply(this, args as any);
        try {
          this.pause();
          this.muted = true;
          this.currentTime = 0;
          this.removeAttribute?.("autoplay");
          if (blockedLogs < MAX_LOGS) {
            blockedLogs += 1;
            log("blocked HTMLMediaElement.play()", { tag: this.tagName, connected: this.isConnected });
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

  window.addEventListener(EVENT_NAME, (event: Event) => {
    const rawDetail = (event as CustomEvent).detail;
    let detail: any = {};
    if (typeof rawDetail === "string") {
      try {
        detail = JSON.parse(rawDetail);
      } catch (_) {
        detail = {};
      }
    } else if (rawDetail && typeof rawDetail === "object") {
      detail = rawDetail;
    }
    const enabled = !!detail.htmlMedia || !!detail.webAudio;
    const wasEnabled = !!state.htmlMedia || !!state.webAudio;
    state.htmlMedia = !!detail.htmlMedia;
    state.webAudio = !!detail.webAudio;
    state.debug = !!detail.debug;
    if (enabled && !wasEnabled) stopTracked();
    if (enabled !== wasEnabled) {
      log("media guard toggled", { enabled, htmlMedia: state.htmlMedia, webAudio: state.webAudio });
    }
  });
})();
