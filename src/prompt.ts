import { appendToRoot } from "./dom";

interface PromptOptions {
  onOpen: (url: string) => void;
  onDismiss: () => void;
}

export function createPrompt(opts: PromptOptions) {
  let el: HTMLElement | null = null;
  let openBtn: HTMLButtonElement | null = null;
  let dismissBtn: HTMLButtonElement | null = null;
  let bar: HTMLElement | null = null;
  let timer: number | null = null;

  function ensure() {
    if (el) return;
    const container = document.createElement("div");
    container.setAttribute("data-algoblock-short-prompt", "");
    container.className = "algoblock-hidden";
    const text = document.createElement("p");
    const progress = document.createElement("div");
    progress.className = "progress";
    const b = document.createElement("div");
    b.className = "bar";
    progress.appendChild(b);
    const actions = document.createElement("div");
    actions.className = "actions";
    const open = document.createElement("button");
    open.textContent = "Open";
    const dismiss = document.createElement("button");
    dismiss.textContent = "Dismiss";
    dismiss.className = "secondary";
    actions.appendChild(open);
    actions.appendChild(dismiss);
    container.appendChild(text);
    container.appendChild(progress);
    container.appendChild(actions);
    el = container;
    openBtn = open;
    dismissBtn = dismiss;
    bar = b;
    appendToRoot(container);
  }

  function show(shortId: string, watchUrl: string, durationSec: number) {
    ensure();
    if (!el || !openBtn || !dismissBtn || !bar) return;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    bar.style.transition = "none";
    bar.style.width = "0%";
    void bar.getBoundingClientRect(); // force reflow so the bar resets before animating
    const p = el.querySelector("p");
    if (p) p.textContent = `Open short "${shortId}" in the video player?`;
    el.classList.remove("algoblock-hidden");
    // double-rAF to ensure reset is painted before animating
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        bar!.style.transition = `width ${durationSec}s linear`;
        bar!.style.width = "100%";
      })
    );
    const fadePadMs = 600;
    timer = window.setTimeout(() => {
      el!.classList.add("algoblock-hidden");
      timer = null;
    }, durationSec * 1000 + fadePadMs);
    openBtn.onclick = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      el!.classList.add("algoblock-hidden");
      opts.onOpen(watchUrl);
    };
    dismissBtn.onclick = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      el!.classList.add("algoblock-hidden");
      opts.onDismiss();
    };
  }

  return { show };
}
