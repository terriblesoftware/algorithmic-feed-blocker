// Runs in the page's own JS world (manifest `world: "MAIN"`), so its patches are
// the ones the site's code actually calls. Talks to the content script only
// through DOM: it reads `data-afb-mute` on <html> and fires `afb:navigate`.
export {};

const MUTE_ATTR = "data-afb-mute";
const muted = () => document.documentElement?.hasAttribute(MUTE_ATTR) ?? false;

const media = new Set<HTMLMediaElement>(); // includes detached elements, which events can't reach
const contexts = new Set<AudioContext>();

const silence = () => {
  for (const m of media) {
    m.pause();
    if (!m.isConnected) media.delete(m); // paused and detached: harmless until play() re-adds it
  }
  for (const c of contexts) void c.suspend();
};

const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
  media.add(this);
  if (!muted()) return play.call(this);
  this.pause();
  return Promise.resolve();
};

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

new MutationObserver(() => muted() && silence()).observe(document.documentElement, {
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
