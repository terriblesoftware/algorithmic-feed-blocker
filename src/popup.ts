// Toolbar popup: quick switches for the site you're on. Everything else lives
// in the manager page (manager.ts).
import { siteFor } from "./core.ts";
import { isLocked, refuses, unlockedUntil, watchUnlock } from "./lock.ts";
import { allRules, allSites, load, save, watch } from "./settings.ts";
import { applyTheme, h, lockTip, nestRules, openManager, replace, ruleOn, ruleOptions, siteOn, switchRow } from "./ui/dom.ts";
import type { Settings, Site } from "./types.ts";

type View = { kind: "site"; id: string } | { kind: "all" } | { kind: "unknown"; host: string };
type State = { s: Settings; view: View; tabId: number | undefined };

let state: State;

const update = (patch: Partial<Settings>, view?: View) => {
  const commit = () => {
    state = { ...state, s: { ...state.s, ...patch }, ...(view ? { view } : {}) };
    render();
    if (Object.keys(patch).length) void save(patch);
  };
  if (refuses(state.s, { ...state.s, ...patch })) return render(); // locked controls are disabled; this is a backstop
  commit();
};

// Whether the lock keeps switch `id` from going from `on` to the other way.
const lockedSwitch = (id: string, on: boolean) => refuses(state.s, { ...state.s, toggles: { ...state.s.toggles, [id]: !on } });

// Shown in the header while settings are locked.
const lockState = () =>
  state.s.lock && h("span", { className: "lock-state" }, unlockedUntil() ? "Unlocked" : "Locked");
const toggle = (id: string, on: boolean) => update({ toggles: { ...state.s.toggles, [id]: on } });
const show = (view: View) => update({}, view);

const footer = (...left: HTMLElement[]) =>
  h(
    "footer",
    { className: "popup-footer" },
    ...left,
    h("button", { id: "advanced", className: "link", textContent: "Advanced settings ↗", onclick: () => openManager(currentHash()) })
  );

const currentHash = () =>
  state.view.kind === "site" ? `site/${state.view.id}` : state.view.kind === "unknown" ? `add-site?host=${state.view.host}` : "";

const back = () => h("button", { id: "back", className: "link back", textContent: "← All sites", onclick: () => show({ kind: "all" }) });

const siteView = (site: Site) => {
  const s = state.s;
  const on = siteOn(site.id, s);
  return [
    h("header", { className: "popup-header" }, back(), lockState()),
    h("div", { className: "master" }, switchRow(`site-${site.id}`, site.name, undefined, on, (v) => toggle(site.id, v), false, lockedSwitch(site.id, on))),
    site.note && h("p", { className: "note" }, site.note),
    h(
      "div",
      { className: on ? "group" : "group off", inert: !on },
      ...nestRules(allRules(s).filter((r) => r.site === site.id), (r, children) =>
        h(
          "div",
          {},
          switchRow(`rule-${r.id}`, r.label ?? r.id, r.hint, ruleOn(r, s), (v) => toggle(r.id, v), false, lockedSwitch(r.id, ruleOn(r, s))),
          ruleOn(r, s) && ruleOptions(r, s, update, isLocked(s)),
          ruleOn(r, s) && children.length > 0 && h("div", { className: "nested" }, ...children)
        )
      )
    ),
    footer(
      ...(state.tabId !== undefined
        ? [
            h("button", {
              id: "pick",
              className: "link",
              textContent: "Pick an element to block",
              onclick: () => {
                void browser.tabs.sendMessage(state.tabId!, { type: "pick" }).finally(() => window.close());
              }
            })
          ]
        : [])
    )
  ];
};

const allView = () => [
  h("header", { className: "popup-header" }, h("strong", {}, "Sites"), lockState()),
  h(
    "div",
    { className: "sites" },
    ...allSites(state.s).map((site) =>
      h(
        "div",
        { className: "row" },
        h("button", { id: `open-${site.id}`, className: "site-link", textContent: site.name, onclick: () => show({ kind: "site", id: site.id }) }),
        lockTip(
          h("input", {
            id: `site-${site.id}`,
            type: "checkbox",
            role: "switch",
            ariaLabel: `Block on ${site.name}`,
            checked: siteOn(site.id, state.s),
            disabled: lockedSwitch(site.id, siteOn(site.id, state.s)),
            onchange: (e) => toggle(site.id, (e.target as HTMLInputElement).checked)
          }),
          lockedSwitch(site.id, siteOn(site.id, state.s))
        )
      )
    )
  ),
  footer(h("button", { id: "add-site", className: "link", textContent: "+ Add a site", onclick: () => openManager("add-site") }))
];

const unknownView = (host: string) => [
  h("header", { className: "popup-header" }, back()),
  h(
    "div",
    { className: "empty" },
    h("p", {}, "Nothing is blocked on ", h("strong", {}, host), "."),
    h("button", { id: "add-this", textContent: "Block things on this site…", onclick: () => openManager(`add-site?host=${host}`) })
  ),
  footer()
];

const render = () => {
  applyTheme(state.s);
  const v = state.view;
  const site = v.kind === "site" ? allSites(state.s).find((x) => x.id === v.id) : undefined;
  replace(document.getElementById("app")!, ...(site ? siteView(site) : v.kind === "unknown" ? unknownView(v.host) : allView()));
};

// Open on the site of the active tab, if any.
const initialView = async (s: Settings): Promise<[View, number | undefined]> => {
  const forced = new URLSearchParams(location.search).get("site"); // for testing the popup in a tab
  if (forced) return [{ kind: "site", id: forced }, undefined];
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url ? new URL(tab.url) : undefined;
    if (url && /^https?:$/.test(url.protocol)) {
      const site = siteFor(allSites(s), url.hostname);
      return [site ? { kind: "site", id: site.id } : { kind: "unknown", host: url.hostname }, site ? tab?.id : undefined];
    }
  } catch {}
  return [{ kind: "all" }, undefined];
};

void load().then(async (s) => {
  const [view, tabId] = await initialView(s);
  state = { s, view, tabId };
  render();
  void watchUnlock(render);
  watch((s) => {
    state = { ...state, s };
    render();
  });
});
