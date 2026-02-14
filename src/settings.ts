export type ShortsMode = "prompt" | "home" | "watch";
export type Theme = "system" | "light" | "dark";
export interface Settings {
  showNotice: boolean;
  noticeDurationSec: number;
  shortsRedirectMode: ShortsMode;
  shortsPromptDurationSec: number;
  theme: Theme;
  debugTrace: boolean;
}

export const defaults: Settings = {
  showNotice: false,
  noticeDurationSec: 5,
  shortsRedirectMode: "prompt",
  shortsPromptDurationSec: 8,
  theme: "system",
  debugTrace: false
};

declare const browser: any;

const browserApi: any = (() => {
  try {
    if (typeof browser !== "undefined" && (browser as any).storage?.local) return browser as any;
  } catch (_) {}
  try {
    const g: any = typeof globalThis !== "undefined" ? (globalThis as any) : (window as any);
    if (g?.browser?.storage?.local) return g.browser;
  } catch (_) {}
  return null;
})();

export const settingsState = {
  settings: { ...defaults },
  loaded: false
};

const normalizeShortsMode = (value: any): ShortsMode => {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  return v === "watch" || v === "home" ? (v as ShortsMode) : "prompt";
};
const normalizeTheme = (value: any): Theme => {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  return v === "light" || v === "dark" ? (v as Theme) : "system";
};

function apply(stored: Partial<Settings>) {
  const s = stored || {};
  settingsState.settings = {
    showNotice: typeof s.showNotice === "boolean" ? s.showNotice : defaults.showNotice,
    noticeDurationSec: typeof s.noticeDurationSec === "number" ? s.noticeDurationSec : defaults.noticeDurationSec,
    shortsRedirectMode: normalizeShortsMode(s.shortsRedirectMode),
    shortsPromptDurationSec:
      typeof s.shortsPromptDurationSec === "number" ? s.shortsPromptDurationSec : defaults.shortsPromptDurationSec,
    theme: normalizeTheme((s as any).theme),
    debugTrace: typeof s.debugTrace === "boolean" ? s.debugTrace : defaults.debugTrace
  };
  settingsState.loaded = true;
}

export function loadSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    if (!browserApi.storage || !browserApi.storage.local) {
      apply({});
      return resolve(settingsState.settings);
    }
    const keys = Object.keys(defaults);
    const applyCb = (res: any) => {
      apply(res || {});
      resolve(settingsState.settings);
    };
    try {
      const maybe = browserApi.storage.local.get(keys);
      if (maybe && typeof maybe.then === "function") {
        maybe.then(applyCb).catch(() => applyCb({}));
      } else {
        browserApi.storage.local.get(keys, applyCb);
      }
    } catch (_) {
      apply({});
      resolve(settingsState.settings);
    }
  });
}

export function wireSettings(onChange: () => void) {
  if (!browserApi.storage || !browserApi.storage.onChanged) return;
  browserApi.storage.onChanged.addListener((changes: any, area: string) => {
    if (area !== "local") return;
    const s = { ...settingsState.settings } as Settings;
    if (changes.showNotice) s.showNotice = !!changes.showNotice.newValue;
    if (changes.noticeDurationSec)
      s.noticeDurationSec = Number(changes.noticeDurationSec.newValue) || defaults.noticeDurationSec;
    if (changes.shortsRedirectMode)
      s.shortsRedirectMode = normalizeShortsMode(changes.shortsRedirectMode.newValue);
    if (changes.shortsPromptDurationSec)
      s.shortsPromptDurationSec = Number(changes.shortsPromptDurationSec.newValue) || defaults.shortsPromptDurationSec;
    if ((changes as any).theme) s.theme = normalizeTheme((changes as any).theme.newValue);
    if ((changes as any).debugTrace) s.debugTrace = !!(changes as any).debugTrace.newValue;
    settingsState.settings = s;
    if (onChange) onChange();
  });
}
