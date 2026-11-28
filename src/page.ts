// Runs in the page's own JS world (manifest `world: "MAIN"`), so its patches are
// the ones the site's code actually calls. Talks to the content script only
// through DOM: it reads `data-afb-mute` on the top <html> and fires `afb:navigate`.
export {};

const MUTE_ATTR = "data-afb-mute";
const SWEEP_MS = 250;

// Same-origin iframes (which sites use for pristine prototypes) follow the top page.
const topDocument = (): Document => {
  try {
    return window.top?.document ?? document;
  } catch {
    return document;
  }
};
const muted = () => topDocument().documentElement?.hasAttribute(MUTE_ATTR) ?? false;

// Every media element/context the page touches, including detached ones that events can't reach.
const media = new Set<HTMLMediaElement>();
const contexts = new Set<AudioContext>();

const silence = () => {
  for (const m of document.querySelectorAll("video, audio")) media.add(m as HTMLMediaElement);
  for (const m of media) {
    if (!m.paused) m.pause();
    if (!m.isConnected && m.paused) media.delete(m); // harmless until it is touched again
  }
  for (const c of contexts) if (c.state === "running") void c.suspend();
};

const proto = HTMLMediaElement.prototype;

const play = proto.play;
proto.play = function (this: HTMLMediaElement) {
  media.add(this);
  if (!muted()) return play.call(this);
  this.pause();
  return Promise.resolve();
};

// Track elements that get a source, so autoplaying detached media is caught too.
const load = proto.load;
proto.load = function (this: HTMLMediaElement) {
  media.add(this);
  return load.call(this);
};
for (const key of ["src", "srcObject"] as const) {
  const desc = Object.getOwnPropertyDescriptor(proto, key);
  if (!desc?.set) continue;
  Object.defineProperty(proto, key, {
    ...desc,
    set(this: HTMLMediaElement, value: unknown) {
      media.add(this);
      desc.set!.call(this, value);
    }
  });
}

const resume = AudioContext.prototype.resume;
AudioContext.prototype.resume = function (this: AudioContext) {
  contexts.add(this);
  return muted() ? this.suspend() : resume.call(this);
};

// `autoplay` starts playback without calling play().
document.addEventListener(
  "play",
  (e) => {
    if (muted() && e.target instanceof HTMLMediaElement) {
      media.add(e.target);
      e.target.pause();
    }
  },
  true
);

// While muted, keep sweeping: it catches playback started by any path not covered above.
if (window === window.top) {
  let sweep = 0;
  const onChange = () => {
    clearInterval(sweep);
    if (!muted()) return;
    silence();
    sweep = window.setInterval(silence, SWEEP_MS);
  };
  new MutationObserver(onChange).observe(document.documentElement, {
    attributes: true,
    attributeFilter: [MUTE_ATTR]
  });

  // SPA navigation doesn't fire any event; announce it so routes switch immediately.
  for (const key of ["pushState", "replaceState"] as const) {
    const original = history[key];
    history[key] = function (this: History, ...args: Parameters<History["pushState"]>) {
      original.apply(this, args);
      window.dispatchEvent(new Event("afb:navigate"));
    };
  }
}
