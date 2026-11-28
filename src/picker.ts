// "Pick an element to block": hover to highlight, click to choose, adjust, Block.
// Lives in a closed shadow root so the site's CSS and scripts can't interfere.
import { normalizePath } from "./core.ts";
import { load, save } from "./settings.ts";
import { suggest } from "./suggest.ts";
import type { ElementInfo } from "./suggest.ts";
import type { Rule, Site } from "./types.ts";

const MAX_BOXES = 100;

// Ids that repeat on the page (YouTube reuses id="img") aren't useful anchors.
const uniqueId = (el: Element) => (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1 ? el.id : "");

const describe = (el: Element): ElementInfo => ({
  tag: el.tagName.toLowerCase(),
  id: uniqueId(el),
  classes: [...el.classList],
  attrs: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value])),
  parent: el.parentElement ? describe(el.parentElement) : null
});

const css = `

* { box-sizing: border-box; }
.box, .match { position: fixed; pointer-events: none; z-index: 2147483646; border-radius: 3px; }
.box { outline: 2px solid #2563eb; background: rgba(37, 99, 235, 0.12); }
.match { outline: 2px solid #e5484d; background: rgba(229, 72, 77, 0.15); }
.panel {
  pointer-events: auto;
  color-scheme: light dark;
  position: fixed; z-index: 2147483647; right: 16px; bottom: 16px; width: 340px; padding: 12px 14px;
  font: 13px/1.45 system-ui, sans-serif; color: light-dark(#14171c, #e7e9ee); background: light-dark(#fff, #171a21);
  border: 1px solid light-dark(#e6e8ec, #262a33); border-radius: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.25);
}
.panel p { margin: 0 0 8px; }
.title { font-weight: 650; }
.hint { color: light-dark(#667085, #98a1b3); font-size: 12px; }
input[type=text] {
  width: 100%; margin: 4px 0; padding: 6px 8px; font: 12px ui-monospace, monospace; color: inherit;
  background: light-dark(#f5f6f8, #0f1115); border: 1px solid light-dark(#e6e8ec, #262a33); border-radius: 6px;
}
.row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-top: 8px; }
.grow { flex: 1; }
button {
  font: inherit; padding: 5px 10px; border-radius: 6px; cursor: pointer; color: inherit;
  border: 1px solid light-dark(#e6e8ec, #262a33); background: none;
}
button.primary { background: #2563eb; border-color: #2563eb; color: #fff; font-weight: 600; }
label { display: inline-flex; gap: 4px; align-items: center; margin-right: 10px; }
`;

let active: (() => void) | null = null;

export const startPicker = (site: Site): void => {
  active?.();
  // A plain div with inline !important styles: sites can't hide it with rules
  // like ":not(:defined) { visibility: hidden }" (which would catch a custom tag).
  const host = document.createElement("div");
  host.setAttribute("data-afb-picker", "");
  host.setAttribute(
    "style",
    ["display: block", "visibility: visible", "opacity: 1", "position: fixed", "inset: 0", "width: 100vw", "height: 100vh", "margin: 0", "padding: 0",
      "border: 0", "background: none", "overflow: visible", "pointer-events: none", "transform: none", "filter: none", "z-index: 2147483647"]
      .map((d) => `${d} !important`)
      .join("; ")
  );
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = css;
  // Static markup only; dynamic text (like the site name) is set via textContent below.
  root.innerHTML = `<div class="box" hidden></div><div class="matches"></div>
    <div class="panel" role="dialog" aria-label="Block an element">
      <p class="title">Block an element</p>
      <p class="hint step">Click the thing you want to hide. Esc to cancel.</p>
      <div class="chosen" hidden>
        <input type="text" class="selector" aria-label="Selector" spellcheck="false">
        <p class="hint count"></p>
        <div class="row">
          <button class="broader" title="Select the surrounding element">Broader</button>
          <button class="narrower" title="Go back to a smaller element">Narrower</button>
          <span class="grow"></span>
          <button class="again">Pick again</button>
        </div>
        <div class="row">
          <label><input type="radio" name="scope" value="page" checked> This page</label>
          <label><input type="radio" name="scope" value="site"> <span class="everywhere"></span></label>
        </div>
      </div>
      <div class="row"><span class="grow"></span><button class="cancel">Cancel</button><button class="primary block" disabled>Block</button></div>
    </div>`;
  root.prepend(style);
  document.documentElement.append(host);
  // The top layer keeps the picker above site dialogs and banners, whatever their z-index.
  host.popover = "manual";
  host.showPopover();

  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const box = $<HTMLElement>(".box");
  const matches = $<HTMLElement>(".matches");
  const chosen = $<HTMLElement>(".chosen");
  const input = $<HTMLInputElement>(".selector");
  const count = $<HTMLElement>(".count");
  const block = $<HTMLButtonElement>(".block");
  $<HTMLElement>(".everywhere").textContent = `Everywhere on ${site.name}`;

  let picking = true;
  let stack: Element[] = []; // picked element, then its ancestors as you go broader
  let level = 0;

  const place = (el: HTMLElement, target: Element) => {
    const r = target.getBoundingClientRect();
    Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  };

  const showMatches = () => {
    let found: Element[] = [];
    try {
      found = input.value.trim() ? [...document.querySelectorAll(input.value)].filter((e) => e !== host) : [];
      count.textContent = `Matches ${found.length} element${found.length === 1 ? "" : "s"} on this page`;
    } catch {
      count.textContent = "Not a valid CSS selector";
    }
    block.disabled = found.length === 0;
    matches.replaceChildren(
      ...found.slice(0, MAX_BOXES).map((target) => {
        const m = document.createElement("div");
        m.className = "match";
        place(m, target);
        return m;
      })
    );
  };

  const choose = (i: number) => {
    level = Math.max(0, Math.min(i, stack.length - 1));
    input.value = suggest(describe(stack[level]!));
    box.hidden = true;
    showMatches();
  };

  const pick = (target: Element) => {
    const el = target.closest("svg") ?? target; // an icon, not one of its paths
    picking = false;
    stack = [];
    for (let e: Element | null = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) stack.push(e);
    if (!stack.length) stack = [el];
    chosen.hidden = false;
    $<HTMLElement>(".step").hidden = true;
    choose(0);
  };

  const ours = (e: Event) => e.composedPath().includes(host);
  const under = (e: MouseEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    return el && el !== host ? el : null;
  };

  const onMove = (e: MouseEvent) => {
    if (!picking || ours(e)) return;
    const el = under(e);
    box.hidden = !el;
    if (el) place(box, el);
  };
  // While picking, the page must not react to the click (links, players…).
  const swallow = (e: Event) => {
    if (!picking || ours(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === "click") {
      const el = under(e as MouseEvent);
      if (el) pick(el);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };
  let frame = 0;
  const onScroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => !picking && showMatches());
  };

  const events: [string, EventListener][] = [
    ["mousemove", onMove as EventListener],
    ["click", swallow],
    ["mousedown", swallow],
    ["mouseup", swallow],
    ["pointerdown", swallow],
    ["pointerup", swallow],
    ["keydown", onKey as EventListener],
    ["scroll", onScroll],
    ["resize", onScroll]
  ];
  for (const [type, fn] of events) window.addEventListener(type, fn, true);

  const close = () => {
    for (const [type, fn] of events) window.removeEventListener(type, fn, true);
    host.remove();
    active = null;
  };
  active = close;

  input.addEventListener("input", showMatches);
  $<HTMLElement>(".broader").onclick = () => choose(level + 1);
  $<HTMLElement>(".narrower").onclick = () => choose(level - 1);
  $<HTMLElement>(".again").onclick = () => {
    picking = true;
    chosen.hidden = true;
    matches.replaceChildren();
    block.disabled = true;
  };
  $<HTMLElement>(".cancel").onclick = close;
  block.onclick = async () => {
    const selector = input.value.trim();
    const page = ($<HTMLInputElement>("input[name=scope]:checked").value ?? "page") === "page";
    const rule: Rule = {
      id: `${site.id}.${Date.now().toString(36)}`,
      label: `Picked: ${selector.length > 40 ? `${selector.slice(0, 39)}…` : selector}`,
      site: site.id,
      paths: [page ? normalizePath(location.pathname) : "*"],
      targets: [{ css: selector }]
    };
    const s = await load();
    await save({ custom: [...s.custom, rule] });
    close();
  };
};
