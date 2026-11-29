// Content script: turns the pure `plan` into effects on the page.
// Most blocking is a stylesheet in place before first paint; the MutationObserver
// only detects navigation and runs the few targets that need JS.
import { HIDDEN_ATTR, baseCss, idle, isTarget, normalizePath, plan as makePlan, siteFor } from "./core.ts";
import { allRules, allSites, defaults, load, watch } from "./settings.ts";
import { startPicker } from "./picker.ts";
import { shorts } from "./shorts.ts";
import { sites } from "./sites.ts";
import { notice, resetNotice, uiCss } from "./ui.ts";
import type { Plan, Settings, Site, Target } from "./types.ts";

const MUTE_ATTR = "data-afb-mute"; // read by page.ts

const queryAll = (scope: ParentNode, selector: string): Element[] => {
  try {
    return [...scope.querySelectorAll(selector)];
  } catch {
    return []; // invalid (custom) selector
  }
};

// Firefox lets content scripts see closed shadow roots too.
const shadowOf = (el: Element): ShadowRoot | null =>
  (el as Element & { openOrClosedShadowRoot?: ShadowRoot | null }).openOrClosedShadowRoot ?? el.shadowRoot;

const shadowRoots = (host: string): ShadowRoot[] =>
  queryAll(document, host).flatMap((el) => shadowOf(el) ?? []);

const textOk = (el: Element, t: Target): boolean => {
  const text = el.textContent ?? "";
  return (!t.text || text.includes(t.text)) && (!t.notText || !text.includes(t.notText));
};

const ancestor = (el: Element, levels: number): Element | null => {
  let e: Element | null = el;
  for (let i = 0; i < levels && e; i++) e = e.parentElement;
  return e;
};

// The elements a target acts on, in its pipeline order: find matches (inside
// shadow roots), keep those whose text fits, then step `up` to an ancestor.
const resolve = (t: Target): Element[] => {
  const found = (t.shadow ? shadowRoots(t.shadow) : [document])
    .flatMap((scope) => queryAll(scope, t.css))
    .filter((match) => textOk(match, t))
    .flatMap((match) => ancestor(match, t.up ?? 0) ?? []);
  return [...new Set(found)];
};

const following = (el: Element): Element[] => {
  const out: Element[] = [];
  for (let e = el.nextElementSibling; e; e = e.nextElementSibling) out.push(e);
  return out;
};

const start = (initial: Site) => {
  let site: Site | undefined = initial;
  const root = document.documentElement;
  const style = document.createElement("style");
  const shadowStyles = new Map<ShadowRoot, HTMLStyleElement>();
  let settings: Settings = defaults;
  let loaded = false;
  let path = "";
  let current: Plan;

  const log = (...args: unknown[]) => settings.debug && console.log("[afb]", ...args);

  // Effects that only change when the route or settings change.
  const apply = (p: Plan) => {
    const css = [uiCss, baseCss, p.css].join("\n");
    if (style.textContent !== css) style.textContent = css;
    root.toggleAttribute(MUTE_ATTR, p.mute);
    for (const el of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) el.removeAttribute(HIDDEN_ATTR);
    for (const [shadow, s] of shadowStyles) {
      if (shadow.host.isConnected) s.textContent = "";
      else shadowStyles.delete(shadow);
    }
    notice(settings.showNotice ? p.message : "", settings.noticeSec, settings.theme);
    if (loaded && p.shorts) shorts(path, settings);
    log(path, p.ids);
  };

  // Effects that must follow the DOM: shadow-root styles and JS targets.
  const follow = (p: Plan) => {
    for (const { host, css } of p.shadow) {
      for (const shadow of shadowRoots(host)) {
        let s = shadowStyles.get(shadow);
        if (!s) shadowStyles.set(shadow, (s = document.createElement("style")));
        if (!s.isConnected) shadow.append(s);
        if (s.textContent !== css) s.textContent = css;
      }
    }
    let hits = 0;
    for (const t of p.js) {
      for (const el of resolve(t)) {
        if (el.hasAttribute(HIDDEN_ATTR)) continue;
        hits += 1;
        if (t.action === "remove") for (const e of [...(t.andAfter ? following(el) : []), el]) e.remove();
        else el.setAttribute(HIDDEN_ATTR, t.andAfter ? "after" : "");
      }
    }
    if (hits) log("js targets hit", hits);
  };

  const sync = (force = false) => {
    const next = normalizePath(location.pathname);
    if (force || next !== path) {
      path = next;
      current = site ? makePlan(allRules(settings), settings, site, path) : idle;
      apply(current);
    }
    if (!style.isConnected) root.append(style);
    follow(current);
  };

  const reload = (s: Settings) => {
    settings = s;
    // The user may have edited the site's addresses or excluded this host.
    site = siteFor(allSites(s), location.hostname);
    loaded = true;
    resetNotice();
    sync(true);
  };

  // Requests from the manager (match counts, picker) and the popup (picker).
  browser.runtime.onMessage.addListener((message) => {
    const m = message as { type?: string; targets?: unknown };
    if (m.type === "count" && Array.isArray(m.targets)) {
      const counts = m.targets.map((t) => (isTarget(t) ? resolve(t).length : 0));
      return Promise.resolve({ path: normalizePath(location.pathname), counts });
    }
    if (m.type === "pick" && site) {
      startPicker(site);
      return Promise.resolve(true);
    }
    return undefined;
  });

  sync(true); // built-in defaults right away, before the page paints
  void load().then(reload);
  watch(reload);
  new MutationObserver(() => sync()).observe(root, { childList: true, subtree: true });
  for (const event of ["afb:navigate", "popstate", "DOMContentLoaded", "load"]) {
    window.addEventListener(event, () => sync());
  }
};

// Built-in sites start synchronously (before first paint); user-added sites
// are only known once settings have loaded.
const builtin = siteFor(sites, location.hostname);
if (builtin) start(builtin);
else
  void load().then((s) => {
    const site = siteFor(allSites(s), location.hostname);
    if (site) start(site);
  });
