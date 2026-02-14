import type { Rule } from "./selectorRules";
import type { Settings } from "./settings";

export type HostPattern = string;
export type PathMatcher = string | RegExp | ((path: string) => boolean);

export type HookSpec = {
  kind: "media-guard";
  htmlMedia?: boolean;
  webAudio?: boolean;
} | {
  kind: "youtube-shorts-redirect";
} | {
  kind: "youtube-shorts-pending";
};

export type FlagSpec = string[] | Record<string, boolean>;

export type BuildableRules = {
  build: (name?: string) => Rule[];
};

export type SelectorInput = Rule | Rule[] | BuildableRules | Array<Rule | Rule[] | BuildableRules>;

export type RouteSpec = {
  selectors?: SelectorInput;
  hooks?: HookSpec[];
  redirect?: string | ((ctx: SiteContext) => string | null | undefined);
  message?: string | ((ctx: SiteContext) => string);
  when?: (ctx: SiteContext) => boolean;
  requires?: string | string[];
  flags?: FlagSpec;
  run?: (ctx: SiteContext) => void;
  hosts?: HostPattern[];
  excludeHosts?: HostPattern[];
};

export type RouteKey = PathMatcher | PathMatcher[];
export type RouteEntry = [RouteKey, RouteSpec];
export type Routes = RouteEntry[];

export type SiteBeforeResult = {
  stop?: boolean;
  message?: string;
};

export type HostOptions = {
  before?: (ctx: SiteContext) => SiteBeforeResult | void;
};

export type HostEntry = [HostPattern[], Routes, HostOptions?];

export type SiteContext = {
  host: string;
  path: string;
  settings: Settings;
  state: Record<string, any>;
};

export const route = (path: RouteKey, spec: RouteSpec): RouteEntry => [path, spec];

export const whenSetting = (path: string | string[], spec: RouteSpec): RouteSpec => ({
  ...spec,
  requires: path
});

export const hook = {
  mediaGuard: (options: { htmlMedia?: boolean; webAudio?: boolean } = {}): HookSpec => ({
    kind: "media-guard",
    htmlMedia: options.htmlMedia !== false,
    webAudio: !!options.webAudio
  }),
  youtubeShortsRedirect: (): HookSpec => ({ kind: "youtube-shorts-redirect" }),
  youtubeShortsPending: (): HookSpec => ({ kind: "youtube-shorts-pending" })
};

export const host = (hosts: HostPattern[], routes: Routes, options: HostOptions = {}): HostEntry => [
  hosts,
  routes,
  options
];
