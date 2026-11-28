import { isRule } from "./core.ts";
import { applyTheme, bindForm, status, toggle, update } from "./form.ts";
import { allRules, load } from "./settings.ts";
import { rules, sites } from "./sites.ts";
import type { Rule } from "./types.ts";

const validSelector = (selector: string): boolean => {
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
};

// Parses the custom-rules editor; returns the rules or an error message.
const parseCustom = (text: string): Rule[] | string => {
  let value: unknown;
  try {
    value = JSON.parse(text.trim() || "[]");
  } catch (e) {
    return `Invalid JSON: ${(e as Error).message}`;
  }
  if (!Array.isArray(value)) return "Expected a JSON array of rules.";
  const ids = new Set(rules.map((r) => r.id));
  for (const [i, r] of value.entries()) {
    if (!isRule(r, sites)) return `Rule ${i + 1}: needs id, site (${sites.map((s) => s.id).join("/")}), paths and targets.`;
    if (ids.has(r.id)) return `Rule ${i + 1}: id "${r.id}" is already used.`;
    ids.add(r.id);
    const bad = r.targets.flatMap((t) => [t.css, t.shadow ?? "*"]).find((sel) => !validSelector(sel));
    if (bad !== undefined) return `Rule ${i + 1}: invalid selector ${bad}`;
  }
  return value;
};

const ruleRow = (r: Rule): HTMLElement => {
  const wrap = document.createElement("div");
  wrap.append(toggle(r.label ?? r.id, { "data-rule": r.id }, `${r.id} · ${r.paths.join(" ")}`));
  if (r.targets.length) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Selectors";
    const pre = document.createElement("pre");
    pre.textContent = JSON.stringify(r, null, 2);
    details.append(summary, pre);
    wrap.append(details);
  }
  return wrap;
};

void load().then((s) => {
  const list = document.getElementById("rules");
  for (const site of sites) {
    const panel = document.createElement("section");
    panel.className = "panel";
    const head = toggle(site.name, { "data-rule": site.id });
    head.classList.add("label");
    panel.append(head, ...allRules(s).filter((r) => r.site === site.id).map(ruleRow));
    list?.append(panel);
  }
  bindForm(document, s);
  applyTheme(s);

  const editor = document.getElementById("custom") as HTMLTextAreaElement;
  const error = document.getElementById("customError") as HTMLElement;
  editor.value = JSON.stringify(s.custom, null, 2);
  document.getElementById("saveCustom")?.addEventListener("click", () => {
    const parsed = parseCustom(editor.value);
    error.textContent = typeof parsed === "string" ? parsed : "";
    if (typeof parsed !== "string") void update(s, { custom: parsed }).then(() => location.reload());
  });

  document.getElementById("reset")?.addEventListener("click", () => {
    if (!confirm("Reset all settings, toggles and custom rules?")) return;
    void browser.storage.local.clear().then(() => {
      status("Reset");
      location.reload();
    });
  });
});
