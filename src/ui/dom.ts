// Tiny view helpers shared by the popup and the manager page. Both follow the
// same Elm-like shape: one state value, a render() that rebuilds the DOM from it.
import { parentRule } from "../core.ts";
import type { Rule, Settings, ShortsMode } from "../types.ts";

export type Child = Node | string | false | null | undefined;

export const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
};

// Replaces the children of `root`, keeping keyboard focus on the element with the same id.
export const replace = (root: HTMLElement, ...children: Child[]): void => {
  const focused = document.activeElement?.id;
  root.replaceChildren(...children.filter((c): c is Node | string => !!c));
  if (focused) document.getElementById(focused)?.focus();
};

export const applyTheme = (s: Settings): void => {
  document.documentElement.dataset.theme = s.theme;
};

export const text = (label: string, hint?: string): HTMLElement =>
  h("span", { className: "text" }, h("span", { className: "label" }, label), hint && h("span", { className: "hint" }, hint));

// While the settings are locked, controls that could block less are disabled and say why on hover.
// The popup's wording; the manager page says where to go from there (`setLockedTip`).
let lockedTip = "Settings are locked. Unlock them in Advanced settings, under General.";
export const setLockedTip = (tip: string): void => void (lockedTip = tip);
// The tip goes to the left of switches (the popup has no room above its top row), above buttons.
export const lockTip = (el: HTMLElement, locked: boolean, place: "left" | "above" | "above-start" = "left", tip = lockedTip): HTMLElement =>
  locked ? h("span", { className: `locked ${place}` }, el, h("span", { className: "tip", role: "tooltip" }, tip)) : el;

export const switchRow = (
  id: string,
  label: string,
  hint: string | undefined,
  checked: boolean,
  onChange: (on: boolean) => void,
  disabled = false,
  locked = false
): HTMLElement =>
  h(
    "label",
    { className: "row" },
    text(label, hint),
    lockTip(
      h("input", { id, type: "checkbox", role: "switch", checked, disabled: disabled || locked, onchange: (e) => onChange((e.target as HTMLInputElement).checked) }),
      locked
    )
  );

export const segmented = <T extends string>(name: string, label: string, options: [T, string][], value: T, onChange: (v: T) => void) =>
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

export const numberField = (id: string, label: string, value: number, min: number, onChange: (n: number) => void) =>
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

export const validSelector = (selector: string): boolean => {
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
};

// Whether the rule's own switch is on (its site switch is shown separately).
export const ruleOn = (r: Rule, s: Settings): boolean => s.toggles[r.id] ?? !r.defaultOff;
export const siteOn = (siteId: string, s: Settings): boolean => s.toggles[siteId] ?? true;

// Renders rules with each sub-rule ("youtube.shorts.channels") passed to its parent's `row` as a child.
export const nestRules = (rules: Rule[], row: (r: Rule, children: Child[]) => Child): Child[] => {
  const under = (parent: Rule | undefined): Child[] =>
    rules.filter((r) => parentRule(rules, r) === parent).map((r) => row(r, under(r)));
  return under(undefined);
};

// Options that belong to a rule, shown nested under its switch while it's on.
export const ruleOptions = (r: Rule, s: Settings, update: (patch: Partial<Settings>) => void, locked = false): Child =>
  r.special === "shorts" &&
  lockTip(h(
    "fieldset",
    { className: "nested", disabled: locked },
    segmented<ShortsMode>(
      "shortsMode",
      "When you open a Short",
      [
        ["watch", "Open in regular player"],
        ["prompt", "Ask each time"],
        ["home", "Go home"]
      ],
      s.shortsMode,
      (shortsMode) => update({ shortsMode })
    ),
    s.shortsMode === "prompt" && numberField("shortsPromptSec", "Ask for (seconds)", s.shortsPromptSec, 1, (shortsPromptSec) => update({ shortsPromptSec }))
  ), locked, "above-start");

export const openManager = (hash: string): void => {
  void browser.tabs.create({ url: browser.runtime.getURL(`manager.html#${hash}`) });
  window.close();
};
