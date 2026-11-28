// Binds settings to inputs declared in HTML, shared by the popup and options page.
//   <input data-key="showNotice" type="checkbox">        a Settings field
//   <input data-rule="tiktok.following" type="checkbox">  checked = rule (or site) enabled
import { isDisabled } from "./core.ts";
import { save } from "./settings.ts";
import type { Settings } from "./types.ts";

export const applyTheme = (s: Settings): void => {
  document.documentElement.dataset.theme = s.theme;
};

let statusTimer = 0;
export const status = (text: string): void => {
  const el = document.getElementById("status");
  if (!el) return;
  el.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => (el.textContent = ""), 1200);
};

export const update = async (s: Settings, patch: Partial<Settings>): Promise<void> => {
  Object.assign(s, patch);
  await save(patch);
  applyTheme(s);
  status("Saved");
};

const readValue = (input: HTMLInputElement): unknown => {
  if (input.type === "checkbox") return input.checked;
  if (input.type === "number") return Math.max(Number(input.min) || 0, Math.round(Number(input.value) || 0));
  return input.value;
};

export const bindForm = (root: ParentNode, s: Settings): void => {
  for (const input of root.querySelectorAll<HTMLInputElement>("input[data-key]")) {
    const key = input.dataset.key as keyof Settings;
    const value = s[key];
    if (input.type === "checkbox") input.checked = value === true;
    else if (input.type === "radio") input.checked = input.value === value;
    else input.value = String(value);
    input.addEventListener("change", () => {
      if (input.type === "radio" && !input.checked) return;
      const v = readValue(input);
      if (input.type === "number") input.value = String(v);
      void update(s, { [key]: v });
    });
  }

  for (const input of root.querySelectorAll<HTMLInputElement>("input[data-rule]")) {
    const id = input.dataset.rule ?? "";
    input.checked = !isDisabled(id, s.disabled);
    input.addEventListener("change", () => {
      const rest = s.disabled.filter((d) => d !== id);
      void update(s, { disabled: input.checked ? rest : [...rest, id] });
    });
  }
};

export const toggle = (label: string, attrs: Record<string, string>, hint = ""): HTMLElement => {
  const row = document.createElement("label");
  row.className = "row";
  const text = document.createElement("span");
  text.textContent = label;
  if (hint) {
    const small = document.createElement("small");
    small.className = "hint";
    small.textContent = hint;
    text.append(document.createElement("br"), small);
  }
  const input = document.createElement("input");
  input.type = "checkbox";
  for (const [k, v] of Object.entries(attrs)) input.setAttribute(k, v);
  row.append(text, input);
  return row;
};
