// The small slice of the WebExtension API this extension uses.
type Listener<A extends unknown[]> = { addListener(cb: (...args: A) => void): void };

type ContentScript = {
  id: string;
  matches: string[];
  js: string[];
  runAt: "document_start";
  allFrames?: boolean;
  world?: "MAIN" | "ISOLATED";
};

declare const browser: {
  storage: {
    local: {
      get(defaults: object): Promise<Record<string, unknown>>;
      set(items: object): Promise<void>;
      clear(): Promise<void>;
    };
    session: {
      get(defaults: object): Promise<Record<string, unknown>>;
      set(items: object): Promise<void>;
    };
    onChanged: Listener<[changes: Record<string, unknown>, area: string]>;
  };
  permissions: {
    contains(p: { origins: string[] }): Promise<boolean>;
    request(p: { origins: string[] }): Promise<boolean>;
    remove(p: { origins: string[] }): Promise<boolean>;
    onAdded: Listener<[unknown]>;
    onRemoved: Listener<[unknown]>;
  };
  scripting: {
    registerContentScripts(scripts: ContentScript[]): Promise<void>;
    unregisterContentScripts(filter?: { ids: string[] }): Promise<void>;
    getRegisteredContentScripts(): Promise<{ id: string }[]>;
  };
  tabs: {
    query(q: { active?: boolean; currentWindow?: boolean; url?: string[] }): Promise<{ id?: number; url?: string; windowId?: number }[]>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
    create(p: { url: string }): Promise<unknown>;
    update(tabId: number, p: { active: boolean }): Promise<unknown>;
  };
  windows: {
    update(windowId: number, p: { focused: boolean }): Promise<unknown>;
  };
  runtime: {
    getURL(path: string): string;
    getManifest(): { version: string; content_scripts?: { matches: string[] }[] };
    onStartup: Listener<[]>;
    onInstalled: Listener<[unknown]>;
    onMessage: Listener<[message: unknown, sender: unknown]> & {
      addListener(cb: (message: unknown, sender: unknown) => Promise<unknown> | undefined): void;
    };
  };
};
