// The settings UI, used both as the toolbar popup and as the options page.
// Elm-style: one state, `view(state)` rebuilds the DOM, `update` saves and re-renders.
import { isRule, siteFor } from "./core.ts";
import { load, save, watch } from "./settings.ts";
import { rules, sites } from "./sites.ts";
import type { Rule, Settings, Site, SiteId } from "./types.ts";

type Tab = SiteId | "general";
type State = { s: Settings; tab: Tab; adding: boolean; advanced: boolean };

const TAB_KEY = "afb-tab";
let state: State;

// ---------- tiny DOM helpers ----------

type Child = Node | string | false | null | undefined;
const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
};

const text = (label: string, hint?: string) =>
  h("span", { className: "text" }, h("span", { className: "label" }, label), hint && h("span", { className: "hint" }, hint));

const switchRow = (id: string, label: string, hint: string | undefined, checked: boolean, onChange: (on: boolean) => void, disabled = false) =>
  h(
    "label",
    { className: "row" },
    text(label, hint),
    h("input", { id, type: "checkbox", role: "switch", checked, disabled, onchange: (e) => onChange((e.target as HTMLInputElement).checked) })
  );

const segmented = <T extends string>(name: string, label: string, options: [T, string][], value: T, onChange: (v: T) => void) =>
  h(
    "fieldset",
    { className: "field" },
    h("legend", {}, label),
    h(
      "div",
      { className: "segmented" },
      ...options.map(([v, l]) =>
        h("label", {}, h("input", { id: `${name}-${v}`, type: "radio", name, checked: v === value, onchange: () => onChange(v) }), l)
      )
    )
  );

const numberField = (id: string, label: string, value: number, min: number, onChange: (n: number) => void) =>
  h(
    "label",
    { className: "row" },
    text(label),
    h("input", {
      id,
      type: "number",
      min: String(min),
      value: String(value),
      onchange: (e) => onChange(Math.max(min, Math.round(Number((e.target as HTMLInputElement).value) || 0)))
    })
  );

// ---------- state changes ----------

const update = (patch: Partial<Settings>, ui: Partial<State> = {}) => {
  state = { ...state, ...ui, s: { ...state.s, ...patch } };
  render();
  if (Object.keys(patch).length) void save(patch);
};

const toggle = (id: string, on: boolean) => update({ toggles: { ...state.s.toggles, [id]: on } });

const selectTab = (tab: Tab) => {
  try {
    localStorage.setItem(TAB_KEY, tab);
  } catch {}
  state = { ...state, tab, adding: false };
  render();
  document.getElementById(`tab-${tab}`)?.focus();
};

const validSelector = (selector: string) => {
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
};

// ---------- views ----------

const tabIds: Tab[] = [...sites.map((s) => s.id), "general"];

const tabs = () =>
  h(
    "nav",
    {
      className: "tabs",
      role: "tablist",
      onkeydown: (e: KeyboardEvent) => {
        const i = tabIds.indexOf(state.tab);
        const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabIds.length - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        selectTab(tabIds[(next + tabIds.length) % tabIds.length]!);
      }
    },
    ...tabIds.map((id) =>
      h("button", {
        id: `tab-${id}`,
        role: "tab",
        ariaSelected: String(id === state.tab),
        tabIndex: id === state.tab ? 0 : -1,
        title: id === "general" ? "General settings" : "",
        textContent: id === "general" ? "⚙" : sites.find((s) => s.id === id)!.name,
        onclick: () => selectTab(id)
      })
    )
  );

const shortsOptions = (s: Settings) =>
  h(
    "div",
    { className: "nested" },
    segmented("shortsMode", "When you open a Short", [["prompt", "Ask each time"], ["home", "Go home"], ["watch", "Open in regular player"]], s.shortsMode, (shortsMode) =>
      update({ shortsMode })
    ),
    s.shortsMode === "prompt" && numberField("shortsPromptSec", "Ask for (seconds)", s.shortsPromptSec, 1, (shortsPromptSec) => update({ shortsPromptSec }))
  );

const ruleRow = (r: Rule, siteOn: boolean, extra?: Child) => {
  const on = state.s.toggles[r.id] ?? !r.defaultOff;
  return h(
    "div",
    {},
    switchRow(`rule-${r.id}`, r.label ?? r.id, r.hint, on, (v) => toggle(r.id, v), !siteOn),
    on && siteOn && r.special === "shorts" && shortsOptions(state.s),
    extra
  );
};

const addRuleForm = (site: Site) => {
  const name = h("input", { id: "new-name", placeholder: "Name (optional)" });
  const css = h("input", { id: "new-css", placeholder: "CSS selector, e.g. ytd-reel-shelf-renderer", required: true });
  const paths = h("input", { id: "new-paths", value: "*", placeholder: "*" });
  const error = h("p", { className: "error", role: "alert" });
  const submit = (e: Event) => {
    e.preventDefault();
    const selector = css.value.trim();
    if (!validSelector(selector)) {
      error.textContent = "That isn't a valid CSS selector.";
      return;
    }
    const rule: Rule = {
      id: `${site.id}.custom.${Date.now().toString(36)}`,
      label: name.value.trim() || selector,
      site: site.id,
      paths: paths.value.split(/[\s,]+/).filter(Boolean),
      targets: [{ css: selector }]
    };
    if (!rule.paths.length) rule.paths = ["*"];
    update({ custom: [...state.s.custom, rule] }, { adding: false });
  };
  return h(
    "form",
    { className: "add", onsubmit: submit },
    h("label", { className: "field" }, h("span", { className: "hint" }, "Hide elements matching"), css),
    h("label", { className: "field" }, h("span", { className: "hint" }, "On pages (/ exact, /a/** subtree, * everywhere)"), paths),
    h("label", { className: "field" }, h("span", { className: "hint" }, "Name"), name),
    error,
    h(
      "div",
      { className: "actions" },
      h("button", { type: "submit", textContent: "Add rule" }),
      h("button", { type: "button", className: "secondary", textContent: "Cancel", onclick: () => update({}, { adding: false }) })
    )
  );
};

const sitePanel = (site: Site) => {
  const siteOn = state.s.toggles[site.id] ?? true;
  const custom = state.s.custom.filter((r) => r.site === site.id && isRule(r, sites.map((x) => x.id)));
  const remove = (id: string) => update({ custom: state.s.custom.filter((r) => r.id !== id) });
  return h(
    "section",
    { role: "tabpanel", className: "panel" },
    h("div", { className: "master" }, switchRow(`site-${site.id}`, `Block on ${site.name}`, undefined, siteOn, (v) => toggle(site.id, v))),
    h(
      "div",
      { className: siteOn ? "group" : "group off", inert: !siteOn },
      ...rules.filter((r) => r.site === site.id).map((r) => ruleRow(r, siteOn)),
      custom.length > 0 && h("h2", {}, "Your rules"),
      ...custom.map((r) =>
        ruleRow(
          r,
          siteOn,
          h("button", { className: "link", textContent: "Remove", ariaLabel: `Remove ${r.label ?? r.id}`, onclick: () => remove(r.id) })
        )
      ),
      state.adding
        ? addRuleForm(site)
        : h("button", { id: "add-rule", className: "link", textContent: "+ Add your own rule", onclick: () => update({}, { adding: true }) })
    )
  );
};

const generalPanel = (s: Settings) => {
  const json = h("textarea", { id: "custom-json", spellcheck: false, value: JSON.stringify(s.custom, null, 2) });
  const message = h("p", { className: "hint", role: "status" });
  const saveJson = () => {
    let value: unknown;
    try {
      value = JSON.parse(json.value.trim() || "[]");
    } catch (e) {
      message.textContent = `Invalid JSON: ${(e as Error).message}`;
      return;
    }
    const list = Array.isArray(value) ? value : [];
    const bad = list.findIndex((r) => !isRule(r, sites.map((x) => x.id)) || !r.targets.every((t) => validSelector(t.css)));
    if (!Array.isArray(value) || bad >= 0) {
      message.textContent = Array.isArray(value) ? `Rule ${bad + 1} is invalid.` : "Expected a JSON array of rules.";
      return;
    }
    update({ custom: list as Rule[] });
  };
  return h(
    "section",
    { role: "tabpanel", className: "panel" },
    switchRow("showNotice", "Show a notice when blocking", "A small message at the top of the page", s.showNotice, (showNotice) => update({ showNotice })),
    s.showNotice &&
      h("div", { className: "nested" }, numberField("noticeSec", "Hide after (seconds, 0 = never)", s.noticeSec, 0, (noticeSec) => update({ noticeSec }))),
    segmented("theme", "Theme", [["system", "System"], ["light", "Light"], ["dark", "Dark"]], s.theme, (theme) => update({ theme })),
    switchRow("debug", "Debug logging", "Log active rules to the page console", s.debug, (debug) => update({ debug })),
    h(
      "details",
      { open: state.advanced, ontoggle: (e: Event) => (state.advanced = (e.target as HTMLDetailsElement).open) },
      h("summary", {}, "Advanced"),
      h("p", { className: "hint" }, "All your rules as JSON. Rules can also use text, notText, shadow, andAfter, action, mute and message."),
      json,
      message,
      h(
        "div",
        { className: "actions" },
        h("button", { textContent: "Save rules", onclick: saveJson }),
        h("button", {
          className: "secondary",
          textContent: "Reset everything",
          onclick: () => {
            if (confirm("Reset all settings and delete your rules?")) void browser.storage.local.clear().then(() => location.reload());
          }
        })
      )
    )
  );
};

const render = () => {
  const focused = document.activeElement?.id;
  document.documentElement.dataset.theme = state.s.theme;
  const site = sites.find((s) => s.id === state.tab);
  document.getElementById("app")!.replaceChildren(tabs(), site ? sitePanel(site) : generalPanel(state.s));
  if (focused) document.getElementById(focused)?.focus();
};

// ---------- start ----------

const initialTab = async (): Promise<Tab> => {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const site = tab?.url ? siteFor(sites, new URL(tab.url).hostname) : undefined;
    if (site) return site.id;
  } catch {}
  try {
    const saved = localStorage.getItem(TAB_KEY) as Tab | null;
    if (saved && tabIds.includes(saved)) return saved;
  } catch {}
  return tabIds[0]!;
};

void Promise.all([load(), initialTab()]).then(([s, tab]) => {
  state = { s, tab, adding: false, advanced: false };
  render();
  watch((s) => {
    state = { ...state, s };
    render();
  });
});
