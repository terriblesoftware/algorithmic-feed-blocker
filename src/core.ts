// Pure functions only: no DOM, no browser APIs. Everything here is unit-tested.
import type { Lock, Plan, Rule, Settings, Site, Target } from "./types.ts";

export const HIDDEN_ATTR = "data-afb-hidden";

export const hostMatches = (host: string, pattern: string): boolean =>
  pattern.startsWith("*.")
    ? host === pattern.slice(2) || host.endsWith(pattern.slice(1))
    : host === pattern;

export const siteFor = (sites: Site[], host: string): Site | undefined => {
  const h = host.toLowerCase();
  return sites.find((s) => s.hosts.some((p) => hostMatches(h, p)) && !s.exclude?.some((p) => hostMatches(h, p)));
};

// Whether host pattern `outer` matches everything `inner` does ("*.a.com" covers "a.com" and "*.b.a.com").
export const covers = (outer: string, inner: string): boolean =>
  outer.startsWith("*.") ? hostMatches(inner.replace(/^\*\./, ""), outer) : outer === inner;

// The hosts that `available` (e.g. the manifest's content script hosts) doesn't cover.
export const uncovered = (hosts: string[], available: string[]): string[] =>
  hosts.filter((h) => !available.some((a) => covers(a, h)));

// Hosts of Firefox match patterns like "*://*.a.com/*" (the inverse of matchPatterns).
export const patternHosts = (patterns: string[]): string[] => patterns.map((p) => p.replace(/^[^:]+:\/\//, "").replace(/\/.*$/, ""));

// A plan that does nothing, for pages no site applies to.
export const idle: Plan = { css: "", shadow: [], targets: [], js: [], mute: false, message: "", shorts: false, ids: [] };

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

// The rule in `rules` that `rule` belongs under: the one with the longest id that prefixes its own
// ("youtube.shorts" for "youtube.shorts.channels"). Its switch governs the child's, so the UI nests them.
export const parentRule = (rules: Rule[], rule: Rule): Rule | undefined =>
  rules
    .filter((r) => r !== rule && rule.id.startsWith(`${r.id}.`))
    .reduce<Rule | undefined>((best, r) => (!best || r.id.length > best.id.length ? r : best), undefined);

export const needsJs = (t: Target): boolean => !!(t.text || t.notText || t.action === "remove");

const hide = (selector: string) => `${selector} { display: none !important; }`;

// The ancestor `levels` up from elements matching `selector`.
const parentOf = (selector: string, levels = 1): string => `:has(> ${"* > ".repeat(levels - 1)}:is(${selector}))`;

const targetCss = (t: Target): string => {
  const s = t.up ? parentOf(t.css, t.up) : t.css;
  return hide(t.andAfter ? `:is(${s}), :is(${s}) ~ *` : s);
};

// Elements marked by the JS pass are hidden by the stylesheet as well.
export const baseCss = [hide(`[${HIDDEN_ATTR}]`), hide(`[${HIDDEN_ATTR}="after"] ~ *`)].join("\n");

export const plan = (rules: Rule[], settings: Settings, site: Site, path: string): Plan => {
  const onPath = (paths: string[]) => paths.some((g) => matchPath(g, path));
  const enabled = rules.filter((r) => r.site === site.id && isEnabled(r, settings.toggles));
  const active = enabled.filter((r) => onPath(r.paths));
  const targets = enabled.flatMap((r) => r.targets.filter((t) => onPath(t.paths ?? r.paths)));
  const pure = targets.filter((t) => !needsJs(t));

  const shadowHosts = [...new Set(pure.flatMap((t) => (t.shadow ? [t.shadow] : [])))];
  return {
    css: pure.filter((t) => !t.shadow).map(targetCss).join("\n"),
    shadow: shadowHosts.map((host) => ({
      host,
      css: [baseCss, ...pure.filter((t) => t.shadow === host).map(targetCss)].join("\n")
    })),
    targets,
    js: targets.filter(needsJs),
    mute: active.some((r) => r.mute),
    message: active.find((r) => r.message)?.message ?? "",
    shorts: active.some((r) => r.special === "shorts"),
    ids: active.map((r) => r.id)
  };
};

// Validation for data coming from storage, import or the editor.
const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isOptStr = (v: unknown) => v === undefined || typeof v === "string";
const isOptBool = (v: unknown) => v === undefined || typeof v === "boolean";
// Page patterns are "*" or start with "/" (see matchPath).
export const isPattern = (v: unknown): v is string => typeof v === "string" && (v === "*" || v.startsWith("/"));
const isPaths = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(isPattern);

export const isTarget = (v: unknown): v is Target => {
  if (!v || typeof v !== "object") return false;
  const t = v as Record<string, unknown>;
  return (
    isStr(t.css) &&
    isOptStr(t.text) &&
    isOptStr(t.notText) &&
    isOptStr(t.shadow) &&
    isOptBool(t.andAfter) &&
    (t.up === undefined || (Number.isInteger(t.up) && (t.up as number) >= 1 && (t.up as number) <= 10)) &&
    (t.action === undefined || t.action === "hide" || t.action === "remove") &&
    (t.paths === undefined || isPaths(t.paths))
  );
};

// `special` behaviours only come from built-in rules, never from stored data.
export const isRule = (v: unknown, siteIds: string[]): v is Rule => {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    isStr(r.id) &&
    isOptStr(r.label) &&
    isOptStr(r.hint) &&
    isOptBool(r.defaultOff) &&
    siteIds.includes(r.site as string) &&
    isPaths(r.paths) &&
    Array.isArray(r.targets) &&
    r.targets.every(isTarget) &&
    isOptBool(r.mute) &&
    isOptStr(r.message) &&
    r.special === undefined
  );
};

const HOST = /^(\*\.)?([a-z0-9-]+\.)+[a-z0-9-]+$/;
export const isHost = (v: unknown): v is string => typeof v === "string" && HOST.test(v);

export const isSite = (v: unknown): v is Site => {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.id === "string" &&
    /^[a-z0-9-]+$/.test(s.id) &&
    isStr(s.name) &&
    Array.isArray(s.hosts) &&
    s.hosts.length > 0 &&
    s.hosts.every(isHost) &&
    (s.exclude === undefined || (Array.isArray(s.exclude) && s.exclude.every(isHost))) &&
    isOptStr(s.note)
  );
};

// Firefox match patterns for a site's hosts ("*.a.com" also matches "a.com").
export const matchPatterns = (hosts: string[]): string[] => hosts.map((h) => `*://${h}/*`);

const list = <T>(v: unknown, ok: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(ok) : []);

// Built-in sites with the user's edits applied (the note always comes from the
// built-in), plus valid user sites (which can't shadow a built-in id).
export const effectiveSites = (builtin: Site[], s: Settings): Site[] => [
  ...builtin.map((b) => {
    const o: unknown = s.siteOverrides?.[b.id];
    if (!isSite(o) || o.id !== b.id) return b;
    const { note: _, ...edit } = o;
    return b.note ? { ...edit, note: b.note } : edit;
  }),
  ...list(s.sites, isSite).filter((u) => !builtin.some((b) => b.id === u.id))
];

// Built-in rules with the user's edits applied, plus the user's own rules.
export const effectiveRules = (builtin: Rule[], s: Settings, siteIds: string[]): Rule[] => {
  const overrides = s.overrides && typeof s.overrides === "object" ? s.overrides : {};
  const edited = builtin.map((r) => {
    const o = overrides[r.id];
    return isRule(o, siteIds) && o.id === r.id && o.site === r.site ? { ...o, ...(r.special ? { special: r.special } : {}) } : r;
  });
  const own = list(s.custom, (r): r is Rule => isRule(r, siteIds)).filter((r) => !builtin.some((b) => b.id === r.id));
  return [...edited, ...own];
};

export const isLock = (v: unknown): v is Lock => {
  if (!v || typeof v !== "object") return false;
  const l = v as Record<string, unknown>;
  return isStr(l.salt) && isStr(l.hash) && Number.isInteger(l.iterations) && (l.iterations as number) > 0;
};

// JSON with sorted keys, so equal values compare equal whatever order the editor wrote them in.
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) =>
    x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x
  );

// Whether going from settings `a` to `b` could block less. While settings are locked, changes
// that only block more (switching things on, new sites, rules or selectors) need no PIN; anything
// that might loosen blocking does. It errs towards asking: an edit it can't prove stricter counts.
export const loosens = (a: Settings, b: Settings, builtinRules: Rule[], builtinSites: Site[]): boolean => {
  if (canonical(a.lock) !== canonical(b.lock)) return true;
  if (a.shortsMode !== b.shortsMode || a.shortsPromptSec !== b.shortsPromptSec) return true;

  const sitesA = effectiveSites(builtinSites, a);
  const sitesB = effectiveSites(builtinSites, b);
  const narrower = sitesA.some((x) => {
    const y = sitesB.find((s) => s.id === x.id);
    return !y || !x.hosts.every((h) => y.hosts.includes(h)) || !(y.exclude ?? []).every((h) => (x.exclude ?? []).includes(h));
  });
  if (narrower) return true;

  const rulesB = effectiveRules(builtinRules, b, sitesB.map((s) => s.id));
  return effectiveRules(builtinRules, a, sitesA.map((s) => s.id)).some((x) => {
    if (!isEnabled(x, a.toggles)) return false; // an off rule can change freely
    const y = rulesB.find((r) => r.id === x.id);
    return (
      !y ||
      !isEnabled(y, b.toggles) ||
      y.site !== x.site ||
      (!!x.mute && !y.mute) ||
      !x.paths.every((p) => y.paths.includes(p)) ||
      !x.targets.every((t) => y.targets.some((u) => canonical(u) === canonical(t)))
    );
  });
};
