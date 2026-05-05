export type ShortsMode = "prompt" | "home" | "watch";
export type Theme = "system" | "light" | "dark";
export interface Settings {
  ui: {
    showNotice: boolean;
    noticeDurationSec: number;
    theme: Theme;
    debugTrace: boolean;
  };
  youtube: {
    shortsRedirectMode: ShortsMode;
    shortsPromptDurationSec: number;
  };
  features: {
    blockFollowingFeed: boolean;
  };
}

export const defaults: Settings = {
  ui: {
    showNotice: false,
    noticeDurationSec: 5,
    theme: "system",
    debugTrace: false
  },
  youtube: {
    shortsRedirectMode: "prompt",
    shortsPromptDurationSec: 8
  },
  features: {
    blockFollowingFeed: true
  }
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
  settings: {
    ui: { ...defaults.ui },
    youtube: { ...defaults.youtube },
    features: { ...defaults.features }
  },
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

type SchemaEntry = {
  path: string;
  legacy?: string[];
  normalize: (value: any, fallback: any) => any;
};

const schema: SchemaEntry[] = [
  {
    path: "ui.showNotice",
    legacy: ["showNotice"],
    normalize: (value, fallback) => (typeof value === "boolean" ? value : fallback)
  },
  {
    path: "ui.noticeDurationSec",
    legacy: ["noticeDurationSec"],
    normalize: (value, fallback) => (typeof value === "number" ? value : fallback)
  },
  {
    path: "ui.theme",
    legacy: ["theme"],
    normalize: (value, fallback) => normalizeTheme(value ?? fallback)
  },
  {
    path: "ui.debugTrace",
    legacy: ["debugTrace"],
    normalize: (value, fallback) => (typeof value === "boolean" ? value : fallback)
  },
  {
    path: "youtube.shortsRedirectMode",
    legacy: ["shortsRedirectMode"],
    normalize: (value, fallback) => normalizeShortsMode(value ?? fallback)
  },
  {
    path: "youtube.shortsPromptDurationSec",
    legacy: ["shortsPromptDurationSec"],
    normalize: (value, fallback) => (typeof value === "number" ? value : fallback)
  },
  {
    path: "features.blockFollowingFeed",
    normalize: (value, fallback) => (typeof value === "boolean" ? value : fallback)
  }
];

const cloneDefaults = (): Settings => ({
  ui: { ...defaults.ui },
  youtube: { ...defaults.youtube },
  features: { ...defaults.features }
});

const getByPath = (obj: any, path: string) => {
  const parts = path.split(".").filter(Boolean);
  let current = obj;
  for (const part of parts) {
    if (!current || typeof current !== "object") return undefined;
    current = current[part];
  }
  return current;
};

const setByPath = (obj: any, path: string, value: any) => {
  const parts = path.split(".").filter(Boolean);
  if (!parts.length) return;
  let current = obj;
  parts.slice(0, -1).forEach((part) => {
    if (!current[part] || typeof current[part] !== "object") current[part] = {};
    current = current[part];
  });
  current[parts[parts.length - 1]] = value;
};

const allStorageKeys = Array.from(
  new Set(schema.flatMap((entry) => [entry.path, ...(entry.legacy || [])]))
);

function migrateLegacy(stored: Record<string, any>) {
  const updates: Record<string, any> = {};
  const removals: string[] = [];
  schema.forEach((entry) => {
    const legacy = entry.legacy || [];
    if (!legacy.length) return;
    const currentValue =
      stored && Object.prototype.hasOwnProperty.call(stored, entry.path) ? stored[entry.path] : undefined;
    if (typeof currentValue !== "undefined") return;
    const legacyValue = legacy.map((key) => stored?.[key]).find((value) => typeof value !== "undefined");
    if (typeof legacyValue === "undefined") return;
    updates[entry.path] = legacyValue;
    removals.push(...legacy);
  });
  return { updates, removals };
}

function apply(stored: Record<string, any>) {
  const next = cloneDefaults();
  schema.forEach((entry) => {
    const fallback = getByPath(defaults, entry.path);
    const legacy = entry.legacy || [];
    const raw =
      (stored && Object.prototype.hasOwnProperty.call(stored, entry.path) ? stored[entry.path] : undefined) ??
      legacy.map((key) => stored?.[key]).find((value) => typeof value !== "undefined");
    setByPath(next, entry.path, entry.normalize(raw, fallback));
  });
  settingsState.settings = next;
  settingsState.loaded = true;
}

export function loadSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    if (!browserApi.storage || !browserApi.storage.local) {
      apply({});
      return resolve(settingsState.settings);
    }
    const keys = allStorageKeys;
    const applyCb = (res: any) => {
      const stored = res || {};
      const migration = migrateLegacy(stored);
      if (migration.removals.length) {
        try {
          browserApi.storage.local.set(migration.updates);
          browserApi.storage.local.remove(migration.removals);
        } catch (_) {}
        Object.assign(stored, migration.updates);
        migration.removals.forEach((key) => {
          delete stored[key];
        });
      }
      apply(stored);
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
    const next = cloneDefaults();
    next.ui = { ...settingsState.settings.ui };
    next.youtube = { ...settingsState.settings.youtube };
    next.features = { ...settingsState.settings.features };
    schema.forEach((entry) => {
      const keys = [entry.path, ...(entry.legacy || [])];
      const changedKey = keys.find((key) => changes[key]);
      if (!changedKey) return;
      const fallback = getByPath(defaults, entry.path);
      const raw = changes[changedKey]?.newValue;
      setByPath(next, entry.path, entry.normalize(raw, fallback));
    });
    settingsState.settings = next;
    if (onChange) onChange();
  });
}

export const getSetting = (path: string) => getByPath(settingsState.settings, path);
