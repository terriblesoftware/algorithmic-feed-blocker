import { applyRules } from "./selectorRules";
import { getPathname } from "./location";
import { setAttr } from "./dom";
import { setMediaGuard } from "./hooks/mediaGuard";
import { handleYouTubeShortsPending, handleYouTubeShortsRedirect } from "./hooks/youtubeShorts";
import type { Settings } from "./settings";
import type {
  HookSpec,
  RouteSpec,
  SiteContext,
  HostEntry,
  SelectorInput,
  BuildableRules,
  RouteKey
} from "./siteDsl";
import { sites } from "./sites";

type HookState = {
  htmlMedia: boolean;
  webAudio: boolean;
};

type RedirectGuard = {
  from: string;
  to: string;
  ts: number;
};

const REDIRECT_TTL_MS = 1500;
let recentRedirect: RedirectGuard | null = null;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const matchHost = (host: string, pattern: string): boolean => {
  if (!pattern || pattern === "*") return true;
  if (pattern.startsWith("*.")) {
    const suffix = pattern.slice(2).toLowerCase();
    const h = host.toLowerCase();
    return h === suffix || h.endsWith(`.${suffix}`);
  }
  if (pattern.includes("*")) {
    const regex = new RegExp(
      `^${pattern
        .split("*")
        .map((part) => escapeRegex(part))
        .join(".*")}$`,
      "i"
    );
    return regex.test(host);
  }
  return host.toLowerCase() === pattern.toLowerCase();
};

const matchPath = (path: string, matcher: RouteKey): boolean => {
  if (Array.isArray(matcher)) return matcher.some((entry) => matchPath(path, entry));
  if (!matcher) return false;
  if (typeof matcher === "function") return !!matcher(path);
  if (matcher instanceof RegExp) return matcher.test(path);
  if (matcher === "*") return true;
  if (matcher.endsWith("/**")) {
    const base = matcher.slice(0, -3);
    return path === base || path.startsWith(`${base}/`);
  }
  const patternSegs = matcher.split("/").filter(Boolean);
  if (patternSegs.includes("*") && !patternSegs.includes("**")) {
    const pathSegs = path.split("/").filter(Boolean);
    if (patternSegs.length !== pathSegs.length) return false;
    for (let i = 0; i < patternSegs.length; i += 1) {
      if (patternSegs[i] === "*") continue;
      if (patternSegs[i] !== pathSegs[i]) return false;
    }
    return true;
  }
  if (matcher.endsWith("*")) return path.startsWith(matcher.slice(0, -1));
  return path === matcher;
};

const isRule = (value: any): value is { steps: any[]; actions: any[] } =>
  !!value && Array.isArray(value.steps) && Array.isArray(value.actions);

const isBuildable = (value: any): value is BuildableRules =>
  !!value && typeof value.build === "function";

const normalizeRules = (input?: SelectorInput): any[] => {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input.flatMap((entry) => normalizeRules(entry as any));
  }
  if (isBuildable(input)) return input.build();
  if (isRule(input)) return [input];
  return [];
};

const normalizeFlags = (flags?: RouteSpec["flags"]) => {
  if (!flags) return [];
  if (Array.isArray(flags)) return flags.map((flag) => ({ name: flag, value: true }));
  return Object.entries(flags).map(([name, value]) => ({ name, value: !!value }));
};

const normalizeHooks = (hooks?: HookSpec[]) => hooks ?? [];

const matchRouteHost = (host: string, spec: RouteSpec) => {
  if (spec.hosts && !spec.hosts.some((pattern) => matchHost(host, pattern))) return false;
  if (spec.excludeHosts && spec.excludeHosts.some((pattern) => matchHost(host, pattern))) return false;
  return true;
};

const checkRequires = (settings: Settings, requires?: RouteSpec["requires"]) => {
  if (!requires) return true;
  const keys = Array.isArray(requires) ? requires : [requires];
  return keys.every((key) => getSettingValue(settings, key));
};

const getSettingValue = (settings: Settings, path: string) => {
  const parts = (path || "").split(".").filter(Boolean);
  let current: any = settings;
  for (const part of parts) {
    if (!current || typeof current !== "object" || !(part in current)) return false;
    current = current[part];
  }
  return !!current;
};

type HookResult = {
  stop?: boolean;
  message?: string;
};

const applyHooks = (hooks: HookSpec[], ctx: SiteContext, hookState: HookState): HookResult => {
  let stop = false;
  let message = "";
  hooks.forEach((hook) => {
    if (hook.kind === "media-guard") {
      hookState.htmlMedia = hookState.htmlMedia || !!hook.htmlMedia;
      hookState.webAudio = hookState.webAudio || !!hook.webAudio;
      return;
    }
    if (hook.kind === "youtube-shorts-redirect") {
      const result = handleYouTubeShortsRedirect(ctx);
      if (result?.message && !message) message = result.message;
      if (result?.stop) stop = true;
      return;
    }
    if (hook.kind === "youtube-shorts-pending") {
      handleYouTubeShortsPending(ctx);
    }
  });
  return { stop, message };
};

export const matchSites = (host: string): HostEntry[] =>
  sites.filter((entry) => entry[0].some((pattern) => matchHost(host, pattern)));

const collectFlags = () => {
  const flags = new Set<string>();
  sites.forEach((entry) => {
    entry[1].forEach(([, spec]) => {
      normalizeFlags(spec?.flags).forEach((flag) => flags.add(flag.name));
    });
  });
  return Array.from(flags);
};

export const allSiteFlags = collectFlags();

export const clearSiteFlags = () => {
  allSiteFlags.forEach((flag) => setAttr(flag, false));
};

export const applySites = (activeSites: HostEntry[], host: string, settings: Settings): string => {
  clearSiteFlags();
  if (!activeSites.length) {
    setMediaGuard({ htmlMedia: false, webAudio: false });
    return "";
  }

  const path = getPathname();
  const hookState: HookState = { htmlMedia: false, webAudio: false };
  let message = "";
  let stopAll = false;

  for (const site of activeSites) {
    if (stopAll) break;
    const [, routes, options] = site;
    const ctx: SiteContext = { host, path, settings, state: {} };
    const beforeResult = options?.before ? options.before(ctx) : undefined;
    if (beforeResult?.message && !message) message = beforeResult.message;
    if (beforeResult?.stop) continue;

    for (const [key, spec] of routes) {
      if (stopAll) break;
      if (!spec) continue;
      if (!matchRouteHost(host, spec)) continue;
      if (!matchPath(path, key)) continue;
      if (!checkRequires(settings, spec.requires)) continue;
      if (spec.when && !spec.when(ctx)) continue;

      if (spec.redirect) {
        const target = typeof spec.redirect === "function" ? spec.redirect(ctx) : spec.redirect;
        if (target) {
          const currentPath = ctx.path || location.pathname || "";
          const currentAbs = `${location.origin}${currentPath}`;
          const normalizedTarget = target.startsWith("/") ? `${location.origin}${target}` : target;
          if (normalizedTarget !== location.href && normalizedTarget !== currentAbs) {
            const now = Date.now();
            if (
              recentRedirect &&
              recentRedirect.from === currentPath &&
              recentRedirect.to === normalizedTarget &&
              now - recentRedirect.ts < REDIRECT_TTL_MS
            ) {
              stopAll = true;
              continue;
            }
            recentRedirect = { from: currentPath, to: normalizedTarget, ts: now };
            location.replace(target);
          }
          stopAll = true;
          continue;
        }
      }

      if (spec.run) spec.run(ctx);

      const hooks = normalizeHooks(spec.hooks);
      if (hooks.length) {
        const hookResult = applyHooks(hooks, ctx, hookState);
        if (hookResult.message && !message) message = hookResult.message;
        if (hookResult.stop) {
          stopAll = true;
          continue;
        }
      }

      const rules = normalizeRules(spec.selectors);
      if (rules.length) applyRules(rules);

      normalizeFlags(spec.flags).forEach((flag) => setAttr(flag.name, flag.value));

      if (!message && spec.message) {
        message = typeof spec.message === "function" ? spec.message(ctx) : spec.message;
      }
    }
  }

  setMediaGuard(hookState);
  return message;
};

export const debugMatchHost = matchHost;
export const debugMatchPath = matchPath;
