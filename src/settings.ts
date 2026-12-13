// Settings live as flat keys in storage.local; `get(defaults)` fills in anything missing.
import { effectiveRules, effectiveSites, isLock, patternHosts } from "./core.ts";
import { rules, sites } from "./sites.ts";
import type { Rule, Settings, Site } from "./types.ts";

export const defaults: Settings = {
  toggles: {},
  sites: [],
  custom: [],
  overrides: {},
  siteOverrides: {},
  showNotice: false,
  noticeSec: 5,
  theme: "system",
  debug: false,
  shortsMode: "watch",
  shortsPromptSec: 8,
  lock: null
};

export const load = async (): Promise<Settings> => {
  try {
    const s = { ...defaults, ...(await browser.storage.local.get(defaults)) } as Settings;
    return isLock(s.lock) ? s : { ...s, lock: null };
  } catch {
    return defaults;
  }
};

export const save = (patch: Partial<Settings>): Promise<void> => browser.storage.local.set(patch);

export const watch = (cb: (s: Settings) => void): void =>
  browser.storage.onChanged.addListener((_, area) => {
    if (area === "local") void load().then(cb);
  });

export const allSites = (s: Settings): Site[] => effectiveSites(sites, s);

// Hosts the manifest's content scripts already run on; others need permission
// and runtime registration (see background.ts).
export const manifestHosts = (): string[] =>
  patternHosts((browser.runtime.getManifest().content_scripts ?? []).flatMap((c) => c.matches));

export const allRules = (s: Settings): Rule[] =>
  effectiveRules(
    rules,
    s,
    allSites(s).map((x) => x.id)
  );
