// The whole extension is driven by this data. Built-in and user rules share
// one JSON-serialisable shape, so anything here can be stored, edited or toggled.

export type SiteId = string; // dot-free: rule ids are "<site>.<name>"

export type Site = {
  id: SiteId;
  name: string;
  hosts: string[]; // exact host, or "*.example.com" for the domain and its subdomains
  exclude?: string[]; // hosts (same patterns) where the site doesn't apply, e.g. "old.reddit.com"
  note?: string; // caveat shown with the site's settings (built-in sites only)
};

// One thing to block. Targets that only carry `css` (plus optional `andAfter`)
// compile into the stylesheet and cost no JS at all. `text`, `notText`,
// `shadow` and `action: "remove"` need a small JS pass instead.
export type Target = {
  css: string; // CSS selector (list)
  text?: string; // only elements whose textContent includes this
  notText?: string; // skip elements whose textContent includes this
  shadow?: string; // apply `css` inside the shadow roots of hosts matching this selector
  andAfter?: boolean; // also hide every following sibling of a match
  up?: number; // act on the ancestor this many levels above each match (1 = its parent)
  action?: "hide" | "remove"; // default "hide"
  paths?: string[]; // pages for this target, instead of the rule's (e.g. "*" for selectors that only match one page anyway)
};

export type Rule = {
  id: string; // dotted and hierarchical: disabling "tiktok" disables "tiktok.foryou"
  label?: string; // short name shown in the settings UI
  hint?: string; // one-line explanation shown under the label
  site: SiteId;
  paths: string[]; // "/a" exact, "/a/*" one segment per "*", "/a/**" subtree, "*" anything
  targets: Target[];
  mute?: boolean; // block media playback in the page while active
  message?: string; // in-page notice text
  special?: "shorts"; // YouTube Shorts redirect/prompt behaviour
  defaultOff?: boolean; // opt-in rule
};

export type Theme = "system" | "light" | "dark";

// A settings lock: PBKDF2-SHA-256 of the PIN, never the PIN itself. Base64 strings.
export type Lock = { salt: string; hash: string; iterations: number };
export type ShortsMode = "prompt" | "home" | "watch";

export type Settings = {
  toggles: Record<string, boolean>; // explicit on/off per rule id or id prefix (site)
  sites: Site[]; // user-added sites
  custom: Rule[]; // user rules, for any site
  overrides: Record<string, Rule>; // edited built-in rules, by id
  siteOverrides: Record<string, Site>; // edited built-in sites (name, addresses), by id
  showNotice: boolean;
  noticeSec: number; // 0 = keep visible
  theme: Theme;
  debug: boolean;
  shortsMode: ShortsMode;
  shortsPromptSec: number;
  lock: Lock | null; // while set, changes that block less need the PIN (see `loosens`)
};

// What the content script should do on a given page; computed purely by `plan`.
export type Plan = {
  css: string; // stylesheet for the document
  shadow: { host: string; css: string }[]; // stylesheets for shadow roots
  targets: Target[]; // every target on this page, CSS and JS
  js: Target[]; // targets needing the JS pass
  mute: boolean;
  message: string;
  shorts: boolean;
  ids: string[]; // active rule ids, for debugging
};
