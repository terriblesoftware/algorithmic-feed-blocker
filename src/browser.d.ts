// The small slice of the WebExtension API this extension uses.
declare const browser: {
  storage: {
    local: {
      get(defaults: object): Promise<Record<string, unknown>>;
      set(items: object): Promise<void>;
      clear(): Promise<void>;
    };
    onChanged: {
      addListener(cb: (changes: Record<string, unknown>, area: string) => void): void;
    };
  };
  tabs: {
    query(q: { active: boolean; currentWindow: boolean }): Promise<{ url?: string }[]>;
  };
  runtime: {
    openOptionsPage(): Promise<void>;
  };
};
