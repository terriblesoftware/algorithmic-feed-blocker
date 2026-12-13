import assert from "node:assert/strict";
import test from "node:test";
import { covers, effectiveRules, effectiveSites, isEnabled, isLock, isRule, isSite, isTarget, loosens, patternHosts, uncovered, matchPath, matchPatterns, normalizePath, parentRule, plan, siteFor } from "../src/core.ts";
import { rules, sites } from "../src/sites.ts";
import { defaults } from "../src/settings.ts";
import type { Rule, Settings, Site } from "../src/types.ts";

const site = (host: string): Site => {
  const s = siteFor(sites, host);
  assert.ok(s, `no site for ${host}`);
  return s;
};
const ids = (host: string, path: string, settings: Settings = defaults) =>
  plan(rules, settings, site(host), normalizePath(path)).ids;

test("hosts resolve to sites", () => {
  assert.equal(site("x.com").id, "x");
  assert.equal(site("mobile.twitter.com").id, "x");
  assert.equal(site("www.reddit.com").id, "reddit");
  assert.equal(site("m.youtube.com").id, "youtube");
  assert.equal(site("tiktok.com").id, "tiktok");
  assert.equal(site("www.tiktok.com").id, "tiktok");
  assert.equal(site("WWW.Instagram.com").id, "instagram");
  assert.equal(siteFor(sites, "old.reddit.com"), undefined);
  assert.equal(siteFor(sites, "notx.com"), undefined);
});

test("path globs", () => {
  assert.equal(normalizePath("/home/"), "/home");
  assert.equal(normalizePath("/"), "/");
  assert.equal(normalizePath(""), "/");
  assert.ok(matchPath("*", "/anything/here"));
  assert.ok(matchPath("/", "/"));
  assert.ok(!matchPath("/", "/home"));
  assert.ok(matchPath("/explore/**", "/explore"));
  assert.ok(matchPath("/explore/**", "/explore/tabs/news"));
  assert.ok(!matchPath("/explore/**", "/explorer"));
  assert.ok(matchPath("/*/status/*", "/jack/status/20"));
  assert.ok(!matchPath("/*/status/*", "/jack/status/20/photo/1"));
  assert.ok(!matchPath("/*/status/*", "/jack/status"));
});

test("toggles: rule default, explicit choice, and site switch", () => {
  const following = { id: "tiktok.following" };
  const subs = { id: "youtube.subscriptions", defaultOff: true };
  assert.ok(isEnabled(following, {}));
  assert.ok(!isEnabled(following, { "tiktok.following": false }));
  assert.ok(!isEnabled(following, { tiktok: false }));
  assert.ok(isEnabled(following, { tik: false }));
  assert.ok(!isEnabled(subs, {}));
  assert.ok(isEnabled(subs, { "youtube.subscriptions": true }));
  assert.ok(!isEnabled(subs, { "youtube.subscriptions": true, youtube: false }));
});

test("built-in routes activate the expected rules", () => {
  assert.deepEqual(ids("x.com", "/home"), ["x.home", "x.sidebar", "x.premium"]);
  assert.deepEqual(ids("x.com", "/jack/status/20"), ["x.replies", "x.sidebar", "x.premium"]);
  assert.deepEqual(ids("x.com", "/explore/tabs/for-you"), ["x.explore", "x.sidebar", "x.premium"]);
  assert.deepEqual(ids("www.reddit.com", "/r/all/top"), ["reddit.front", "reddit.sidebar", "reddit.nav"]);
  assert.deepEqual(ids("www.reddit.com", "/r/rust"), ["reddit.nav"]);
  assert.deepEqual(ids("www.youtube.com", "/"), ["youtube.home", "youtube.shorts"]);
  assert.deepEqual(ids("www.youtube.com", "/feed/subscriptions"), ["youtube.shorts"]);
  assert.deepEqual(ids("www.youtube.com", "/feed/subscriptions", { ...defaults, toggles: { "youtube.subscriptions": true } }), [
    "youtube.subscriptions",
    "youtube.shorts"
  ]);
  assert.deepEqual(ids("m.youtube.com", "/watch"), ["youtube.related", "youtube.endscreen", "youtube.shorts"]);
  assert.deepEqual(ids("www.tiktok.com", "/"), ["tiktok.foryou"]);
  assert.deepEqual(ids("www.tiktok.com", "/foryou"), ["tiktok.foryou"]);
  assert.deepEqual(ids("www.tiktok.com", "/following"), ["tiktok.following"]);
  assert.deepEqual(ids("www.tiktok.com", "/@someone"), []);
  assert.deepEqual(ids("www.instagram.com", "/reels/abc"), ["instagram.reels"]);
});

test("sub-rules nest under the rule their id extends", () => {
  const shorts = rules.find((r) => r.id === "youtube.shorts")!;
  const channels = rules.find((r) => r.id === "youtube.shorts.channels")!;
  assert.equal(parentRule(rules, channels), shorts);
  assert.equal(parentRule(rules, shorts), undefined);
  const grandchild = { ...channels, id: "youtube.shorts.channels.x" };
  assert.equal(parentRule([...rules, grandchild], grandchild), channels, "nearest wins");
  assert.ok(!isEnabled(channels, {}), "opt-in");
  assert.ok(!isEnabled(channels, { "youtube.shorts.channels": true, "youtube.shorts": false }), "follows its parent");
  assert.deepEqual(ids("www.youtube.com", "/@someone", { ...defaults, toggles: { "youtube.shorts.channels": true } }), ["youtube.shorts", "youtube.shorts.channels"]);
});

test("plan reflects toggles, mute, messages and shorts", () => {
  const tiktok = site("www.tiktok.com");
  const on = plan(rules, defaults, tiktok, "/following");
  assert.equal(on.mute, true);
  assert.equal(on.message, "Following blocked.");
  assert.ok(on.css.includes("#column-list-container"));

  const off = plan(rules, { ...defaults, toggles: { "tiktok.following": false } }, tiktok, "/following");
  assert.deepEqual(off.ids, []);
  assert.equal(off.mute, false);
  assert.ok(!off.css.includes("#column-list-container"));
  // The other feeds' sidebar links stay hidden on every page; Following's comes back.
  assert.ok(off.css.includes("nav-foryou") && !off.css.includes("nav-following"));

  assert.equal(plan(rules, defaults, site("youtube.com"), "/shorts/abc").shorts, true);
  assert.equal(plan(rules, { ...defaults, toggles: { youtube: false } }, site("youtube.com"), "/shorts/abc").shorts, false);
});

test("targets split into stylesheet, shadow styles and JS", () => {
  const status = plan(rules, defaults, site("x.com"), "/a/status/1");
  assert.ok(status.js.some((t) => t.notText === "Probable spam"));
  assert.ok(status.js.some((t) => t.text === "Who to follow" && t.up === 2));
  assert.ok(!status.css.includes("Timeline: Conversation"));
  // `targets` lists CSS and JS targets alike, so leaving the page can keep both hidden.
  assert.ok(status.js.every((t) => status.targets.includes(t)));
  assert.ok(status.targets.length > status.js.length);
  assert.deepEqual(plan(rules, defaults, site("www.reddit.com"), "/r/rust").targets.map((t) => t.css), rules.find((r) => r.id === "reddit.nav")!.targets.map((t) => t.css));

  const reddit = plan(rules, defaults, site("www.reddit.com"), "/");
  assert.deepEqual(reddit.shadow.map((s) => s.host), ["left-nav-top-section"]);
  assert.ok(reddit.shadow[0]?.css.includes("#popular-posts"));
  assert.ok(reddit.shadow[0]?.css.includes("data-afb-hidden"));

  const andAfter: Rule = { id: "t", site: "x", paths: ["*"], targets: [{ css: ".a", andAfter: true }] };
  assert.equal(plan([andAfter], defaults, site("x.com"), "/").css, ":is(.a), :is(.a) ~ * { display: none !important; }");

  // Without text filters, `up` compiles to CSS too.
  const up: Rule = { id: "t", site: "x", paths: ["*"], targets: [{ css: "h2", up: 2 }] };
  assert.equal(plan([up], defaults, site("x.com"), "/").css, ":has(> * > :is(h2)) { display: none !important; }");
  assert.ok(!isTarget({ css: "h2", up: 0 }) && !isTarget({ css: "h2", up: 1.5 }) && isTarget({ css: "h2", up: 3 }));
  assert.ok(!isTarget({ css: "h2", paths: ["watch"] }) && isTarget({ css: "h2", paths: ["*", "/watch/**"] }));
});

test("generated selectors are well-formed", () => {
  for (const r of rules) {
    for (const t of r.targets) {
      let depth = 0;
      for (const ch of t.css) {
        depth += ch === "(" ? 1 : ch === ")" ? -1 : 0;
        assert.ok(depth >= 0, `${r.id}: unbalanced ${t.css}`);
      }
      assert.equal(depth, 0, `${r.id}: unbalanced ${t.css}`);
      assert.ok(!t.css.includes("undefined"), `${r.id}: ${t.css}`);
    }
  }
});

test("rule ids are unique and built-ins validate as rules", () => {
  assert.equal(new Set(rules.map((r) => r.id)).size, rules.length);
  const siteIds = sites.map((s) => s.id);
  for (const r of rules.filter((r) => !r.special)) assert.ok(isRule(r, siteIds), r.id);
  assert.ok(!isRule({ id: "a", site: "nope", paths: ["*"], targets: [] }, siteIds));
  assert.ok(!isRule({ id: "a", site: "x", paths: [], targets: [] }, siteIds));
  assert.ok(!isRule({ id: "a", site: "x", paths: ["*"], targets: [{ css: "" }] }, siteIds));
  assert.ok(!isRule({ id: "a", site: "x", paths: ["*"], targets: [], special: "shorts" }, siteIds));
  assert.ok(!isRule({ id: "a", site: "x", paths: ["*"], targets: [{ css: "a", paths: [] }] }, siteIds));
});

test("targets can apply on more pages than their rule", () => {
  const yt = site("www.youtube.com");
  const results = plan(rules, defaults, yt, "/results");
  assert.ok(results.css.includes(`[page-subtype="home"]`), "home feed stays hidden while YouTube swaps pages");
  assert.ok(!results.ids.includes("youtube.home"));
  assert.equal(results.message, "");
  assert.ok(!plan(rules, { ...defaults, toggles: { "youtube.home": false } }, yt, "/results").css.includes(`[page-subtype="home"]`));
});

const mySite = { id: "example-com", name: "Example", hosts: ["example.com", "*.example.org"] };
const myRule: Rule = { id: "example-com.h1", site: "example-com", paths: ["*"], targets: [{ css: "h1" }] };

test("user sites and rules", () => {
  assert.ok(isSite(mySite));
  assert.ok(!isSite({ ...mySite, id: "a.b" }), "ids must be dot-free");
  assert.ok(!isSite({ ...mySite, hosts: ["https://example.com"] }));
  assert.ok(!isSite({ ...mySite, hosts: [] }));
  assert.deepEqual(matchPatterns(mySite.hosts), ["*://example.com/*", "*://*.example.org/*"]);

  const s: Settings = { ...defaults, sites: [mySite, { id: "youtube", name: "Fake", hosts: ["evil.com"] }, { junk: 1 } as never], custom: [myRule] };
  const all = effectiveSites(sites, s);
  assert.deepEqual(all.map((x) => x.id), [...sites.map((x) => x.id), "example-com"], "invalid and shadowing sites are dropped");
  assert.equal(siteFor(all, "sub.example.org")?.id, "example-com");

  const ids = all.map((x) => x.id);
  const effective = effectiveRules(rules, s, ids);
  assert.ok(effective.some((r) => r.id === "example-com.h1"));
  assert.ok(!effectiveRules(rules, { ...s, sites: [] }, sites.map((x) => x.id)).some((r) => r.id === "example-com.h1"), "rules of a deleted site vanish");
  assert.deepEqual(plan(effective, s, mySite, "/anything").ids, ["example-com.h1"]);
  assert.ok(!isEnabled(myRule, { "example-com": false }));
});

test("overrides edit built-in rules and keep their special behaviour", () => {
  const ids = sites.map((x) => x.id);
  const shorts = rules.find((r) => r.id === "youtube.shorts")!;
  const { special: _, ...base } = shorts;
  const edited: Rule = { ...base, targets: [{ css: ".my-shorts" }] };
  const s: Settings = { ...defaults, overrides: { "youtube.shorts": edited } };
  const result = effectiveRules(rules, s, ids).find((r) => r.id === "youtube.shorts")!;
  assert.deepEqual(result.targets, [{ css: ".my-shorts" }]);
  assert.equal(result.special, "shorts");
  assert.equal(effectiveRules(rules, defaults, ids).find((r) => r.id === "youtube.shorts"), shorts, "reset = no override");
  const wrongSite = { ...edited, site: "x" };
  assert.equal(effectiveRules(rules, { ...defaults, overrides: { "youtube.shorts": wrongSite } }, ids).find((r) => r.id === "youtube.shorts"), shorts);
  const clash = { ...myRule, id: "youtube.home", site: "youtube" };
  assert.equal(effectiveRules(rules, { ...defaults, custom: [clash] }, ids).filter((r) => r.id === "youtube.home").length, 1);
});

test("site edits, exceptions and address coverage", () => {
  const edited: Settings = {
    ...defaults,
    siteOverrides: { reddit: { id: "reddit", name: "Reddit", hosts: ["*.reddit.com", "redlib.example.org"], exclude: ["old.reddit.com"], note: "ignored" } }
  };
  const all = effectiveSites(sites, edited);
  const reddit = all.find((s) => s.id === "reddit")!;
  assert.deepEqual(reddit.hosts, ["*.reddit.com", "redlib.example.org"]);
  assert.equal(reddit.note, undefined); // notes only come from the built-in
  assert.equal(all.find((s) => s.id === "x")?.note, sites.find((s) => s.id === "x")?.note);
  assert.equal(siteFor(all, "redlib.example.org")?.id, "reddit");
  assert.equal(siteFor(all, "new.reddit.com")?.id, "reddit");
  assert.equal(siteFor(all, "old.reddit.com"), undefined);
  // An invalid override falls back to the built-in.
  const broken = effectiveSites(sites, { ...defaults, siteOverrides: { reddit: { id: "reddit", name: "R", hosts: [] } } });
  assert.deepEqual(broken.find((s) => s.id === "reddit")?.hosts, sites.find((s) => s.id === "reddit")?.hosts);

  const manifest = patternHosts(["*://*.reddit.com/*", "*://reddit.com/*"]);
  assert.deepEqual(manifest, ["*.reddit.com", "reddit.com"]);
  assert.deepEqual(uncovered(["*.reddit.com", "old.reddit.com", "*.np.reddit.com", "redlib.example.org", "*.reddit.org"], manifest), [
    "redlib.example.org",
    "*.reddit.org"
  ]);
  assert.ok(covers("*.a.com", "a.com") && !covers("a.com", "*.a.com") && covers("a.com", "a.com"));
});

test("the manifest's content scripts cover every built-in address", async () => {
  const { readFileSync } = await import("node:fs");
  const manifest = JSON.parse(readFileSync(new URL("../static/manifest.json", import.meta.url), "utf8")) as { content_scripts: { matches: string[] }[] };
  const hosts = patternHosts(manifest.content_scripts.flatMap((c) => c.matches));
  for (const site of sites) assert.deepEqual(uncovered(site.hosts, hosts), [], site.id);
});

test("loosens: what a lock lets through without the PIN", () => {
  const lock = { salt: "c2FsdA==", hash: "aGFzaA==", iterations: 600000 };
  const a: Settings = { ...defaults, lock };
  const loose = (patch: Partial<Settings>, from: Settings = a) => loosens(from, { ...from, ...patch }, rules, sites);

  // Blocking more, or the same: no PIN.
  assert.ok(!loose({}));
  assert.ok(!loose({ theme: "dark", showNotice: true, noticeSec: 0, debug: true }));
  assert.ok(!loose({ toggles: { "youtube.subscriptions": true } }), "switching an opt-in rule on");
  assert.ok(!loose({ toggles: { youtube: true } }), "an explicit on for something already on");
  const mine: Rule = { id: "youtube.mine", site: "youtube", paths: ["*"], targets: [{ css: ".a" }] };
  assert.ok(!loose({ custom: [mine] }), "adding a rule");
  assert.ok(!loose({ custom: [{ ...mine, targets: [{ css: ".a" }, { css: ".b" }] }] }, { ...a, custom: [mine] }), "adding a selector");
  assert.ok(!loose({ custom: [{ ...mine, label: "Renamed", paths: ["*", "/x"] }] }, { ...a, custom: [mine] }), "renaming, adding a page");
  const site: Site = { id: "hn", name: "HN", hosts: ["news.ycombinator.com"] };
  assert.ok(!loose({ sites: [site] }), "adding a site");
  assert.ok(!loose({ sites: [{ ...site, hosts: [...site.hosts, "hn.example.com"] }] }, { ...a, sites: [site] }), "adding an address");
  const off: Settings = { ...a, toggles: { "youtube.home": false } };
  const home = rules.find((r) => r.id === "youtube.home")!;
  assert.ok(!loose({ overrides: { "youtube.home": { ...home, targets: [] } } }, off), "editing a rule that's off");
  assert.ok(!loose({ toggles: {} }, off), "switching it back on");

  // Anything that could block less: PIN.
  assert.ok(loose({ toggles: { youtube: false } }), "a site switch");
  assert.ok(loose({ toggles: { "youtube.home": false } }), "a rule switch");
  assert.ok(loose({ toggles: { "youtube.shorts": false } }), "a parent switch takes its sub-rules");
  assert.ok(loose({ toggles: {} }, { ...a, toggles: { "youtube.subscriptions": true } }), "dropping the on for an opt-in rule");
  assert.ok(loose({ overrides: { "youtube.home": { ...home, targets: home.targets.slice(1) } } }), "removing a selector");
  assert.ok(loose({ overrides: { "youtube.home": { ...home, paths: ["/nowhere"] } } }), "changing pages");
  const tiktok = rules.find((r) => r.id === "tiktok.foryou")!;
  assert.ok(loose({ overrides: { "tiktok.foryou": { ...tiktok, mute: false } } }), "unmuting");
  assert.ok(loose({ custom: [] }, { ...a, custom: [mine] }), "deleting a rule");
  assert.ok(loose({ sites: [] }, { ...a, sites: [site] }), "deleting a site");
  assert.ok(loose({ siteOverrides: { reddit: { id: "reddit", name: "Reddit", hosts: ["www.reddit.com"] } } }), "dropping an address");
  assert.ok(loose({ siteOverrides: { reddit: { id: "reddit", name: "Reddit", hosts: ["reddit.com", "www.reddit.com"], exclude: ["www.reddit.com"] } } }), "excluding an address");
  assert.ok(loose({ shortsMode: "prompt" }), "the Shorts redirect");
  assert.ok(loose({ lock: null }), "removing the lock");
  assert.ok(loose({ lock: { ...lock, hash: "b3RoZXI=" } }), "changing the PIN");
});

test("isLock", () => {
  assert.ok(isLock({ salt: "a", hash: "b", iterations: 1 }));
  assert.ok(!isLock(null) && !isLock({ salt: "a", hash: "", iterations: 1 }) && !isLock({ salt: "a", hash: "b", iterations: 0.5 }));
});
