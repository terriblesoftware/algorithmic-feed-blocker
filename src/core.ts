// Pure functions only: no DOM, no browser APIs. Everything here is unit-tested.
import type { Plan, Rule, Settings, Site, Target } from "./types.ts";

export const HIDDEN_ATTR = "data-afb-hidden";

export const hostMatches = (host: string, pattern: string): boolean =>
  pattern.startsWith("*.")
    ? host === pattern.slice(2) || host.endsWith(pattern.slice(1))
    : host === pattern;

export const siteFor = (sites: Site[], host: string): Site | undefined => {
  const h = host.toLowerCase();
  return sites.find((s) => s.hosts.some((p) => hostMatches(h, p)));
};

export const normalizePath = (path: string): string => path.replace(/\/+$/, "") || "/";

export const matchPath = (glob: string, path: string): boolean => {
  if (glob === "*") return true;
  if (glob.endsWith("/**")) {
    const base = glob.slice(0, -3);
    return path === base || path.startsWith(`${base}/`);
  }
  const g = glob.split("/");
  const p = path.split("/");
  return g.length === p.length && g.every((seg, i) => seg === "*" || seg === p[i]);
};

// "youtube.shorts" -> ["youtube", "youtube.shorts"]
const prefixes = (id: string): string[] => id.split(".").map((_, i, parts) => parts.slice(0, i + 1).join("."));

// A rule runs when it and every prefix of its id (e.g. its site) are switched on.
// Without an explicit toggle, prefixes default to on and the rule to `!defaultOff`.
export const isEnabled = (rule: Pick<Rule, "id" | "defaultOff">, toggles: Record<string, boolean>): boolean =>
  prefixes(rule.id).every((p) => toggles[p] ?? (p === rule.id ? !rule.defaultOff : true));

export const needsJs = (t: Target): boolean => !!(t.text || t.notText || t.action === "remove");

const hide = (selector: string) => `${selector} { display: none !important; }`;

const targetCss = (t: Target): string =>
  hide(t.andAfter ? `:is(${t.css}), :is(${t.css}) ~ *` : t.css);

// Elements marked by the JS pass are hidden by the stylesheet as well.
export const baseCss = [hide(`[${HIDDEN_ATTR}]`), hide(`[${HIDDEN_ATTR}="after"] ~ *`)].join("\n");

export const plan = (rules: Rule[], settings: Settings, site: Site, path: string): Plan => {
  const active = rules.filter(
    (r) => r.site === site.id && isEnabled(r, settings.toggles) && r.paths.some((g) => matchPath(g, path))
  );
  const targets = active.flatMap((r) => r.targets);
  const pure = targets.filter((t) => !needsJs(t));

  const shadowHosts = [...new Set(pure.flatMap((t) => (t.shadow ? [t.shadow] : [])))];
  return {
    css: pure.filter((t) => !t.shadow).map(targetCss).join("\n"),
    shadow: shadowHosts.map((host) => ({
      host,
      css: [baseCss, ...pure.filter((t) => t.shadow === host).map(targetCss)].join("\n")
    })),
    js: targets.filter(needsJs),
    mute: active.some((r) => r.mute),
    message: active.find((r) => r.message)?.message ?? "",
    shorts: active.some((r) => r.special === "shorts"),
    ids: active.map((r) => r.id)
  };
};

// Validation for rules coming from storage or the options page.
const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isOptStr = (v: unknown) => v === undefined || typeof v === "string";

export const isTarget = (v: unknown): v is Target => {
  if (!v || typeof v !== "object") return false;
  const t = v as Record<string, unknown>;
  return (
    isStr(t.css) &&
    isOptStr(t.text) &&
    isOptStr(t.notText) &&
    isOptStr(t.shadow) &&
    (t.andAfter === undefined || typeof t.andAfter === "boolean") &&
    (t.action === undefined || t.action === "hide" || t.action === "remove")
  );
};

export const isRule = (v: unknown, sites: Site[]): v is Rule => {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    isStr(r.id) &&
    isOptStr(r.label) &&
    isOptStr(r.hint) &&
    (r.defaultOff === undefined || typeof r.defaultOff === "boolean") &&
    sites.some((s) => s.id === r.site) &&
    Array.isArray(r.paths) &&
    r.paths.length > 0 &&
    r.paths.every(isStr) &&
    Array.isArray(r.targets) &&
    r.targets.every(isTarget) &&
    (r.mute === undefined || typeof r.mute === "boolean") &&
    isOptStr(r.message) &&
    r.special === undefined
  );
};
