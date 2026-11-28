// Settings live as flat keys in storage.local; `get(defaults)` fills in anything missing.
import { isRule } from "./core.ts";
import { rules, sites } from "./sites.ts";
import type { Rule, Settings } from "./types.ts";

export const defaults: Settings = {
  disabled: [],
  custom: [],
  showNotice: false,
  noticeSec: 5,
  theme: "system",
  debug: false,
  shortsMode: "prompt",
  shortsPromptSec: 8
};

export const load = async (): Promise<Settings> => {
  try {
    return { ...defaults, ...(await browser.storage.local.get(defaults)) } as Settings;
  } catch {
    return defaults;
  }
};

export const save = (patch: Partial<Settings>): Promise<void> => browser.storage.local.set(patch);

export const watch = (cb: (s: Settings) => void): void =>
  browser.storage.onChanged.addListener((_, area) => {
    if (area === "local") void load().then(cb);
  });

export const allRules = (s: Settings): Rule[] => [
  ...rules,
  ...(Array.isArray(s.custom) ? s.custom.filter((r) => isRule(r, sites)) : [])
];
