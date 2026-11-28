import assert from "node:assert/strict";
import test from "node:test";
import { isDisabled, isRule, matchPath, normalizePath, plan, siteFor } from "../src/core.ts";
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

test("disabling is by id or dotted prefix", () => {
  assert.ok(isDisabled("tiktok.following", ["tiktok.following"]));
  assert.ok(isDisabled("tiktok.following", ["tiktok"]));
  assert.ok(!isDisabled("tiktok.following", ["tik"]));
  assert.ok(!isDisabled("tiktok.foryou", ["tiktok.following"]));
});

test("built-in routes activate the expected rules", () => {
  assert.deepEqual(ids("x.com", "/home"), ["x.premium", "x.sidebar", "x.home"]);
  assert.deepEqual(ids("x.com", "/jack/status/20"), ["x.premium", "x.sidebar", "x.replies"]);
  assert.deepEqual(ids("x.com", "/explore/tabs/for-you"), ["x.premium", "x.sidebar", "x.explore"]);
  assert.deepEqual(ids("www.reddit.com", "/r/all/top"), ["reddit.nav", "reddit.front"]);
  assert.deepEqual(ids("www.reddit.com", "/r/rust"), ["reddit.nav"]);
  assert.deepEqual(ids("www.youtube.com", "/"), ["youtube.shorts", "youtube.home"]);
  assert.deepEqual(ids("m.youtube.com", "/watch"), ["youtube.shorts", "youtube.related"]);
  assert.deepEqual(ids("www.tiktok.com", "/"), ["tiktok.foryou"]);
  assert.deepEqual(ids("www.tiktok.com", "/following"), ["tiktok.following"]);
  assert.deepEqual(ids("www.tiktok.com", "/@someone"), []);
  assert.deepEqual(ids("www.instagram.com", "/reels/abc"), ["instagram.reels"]);
});

test("plan reflects toggles, mute, messages and shorts", () => {
  const tiktok = site("www.tiktok.com");
  const on = plan(rules, defaults, tiktok, "/following");
  assert.equal(on.mute, true);
  assert.equal(on.message, "Following blocked.");
  assert.ok(on.css.includes("#column-list-container"));

  const off = plan(rules, { ...defaults, disabled: ["tiktok.following"] }, tiktok, "/following");
  assert.deepEqual(off.ids, []);
  assert.equal(off.mute, false);
  assert.equal(off.css, "");

  assert.equal(plan(rules, defaults, site("youtube.com"), "/shorts/abc").shorts, true);
  assert.equal(plan(rules, { ...defaults, disabled: ["youtube"] }, site("youtube.com"), "/shorts/abc").shorts, false);
});

test("targets split into stylesheet, shadow styles and JS", () => {
  const status = plan(rules, defaults, site("x.com"), "/a/status/1");
  assert.equal(status.js.length, 1);
  assert.equal(status.js[0]?.notText, "Probable spam");
  assert.ok(!status.css.includes("Timeline: Conversation"));

  const reddit = plan(rules, defaults, site("www.reddit.com"), "/");
  assert.deepEqual(reddit.shadow.map((s) => s.host), ["left-nav-top-section"]);
  assert.ok(reddit.shadow[0]?.css.includes("#popular-posts"));
  assert.ok(reddit.shadow[0]?.css.includes("data-afb-hidden"));

  const andAfter: Rule = { id: "t", site: "x", paths: ["*"], targets: [{ css: ".a", andAfter: true }] };
  assert.equal(plan([andAfter], defaults, site("x.com"), "/").css, ":is(.a), :is(.a) ~ * { display: none !important; }");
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
  for (const r of rules.filter((r) => !r.special)) assert.ok(isRule(r, sites), r.id);
  assert.ok(!isRule({ id: "a", site: "nope", paths: ["*"], targets: [] }, sites));
  assert.ok(!isRule({ id: "a", site: "x", paths: [], targets: [] }, sites));
  assert.ok(!isRule({ id: "a", site: "x", paths: ["*"], targets: [{ css: "" }] }, sites));
  assert.ok(!isRule({ id: "a", site: "x", paths: ["*"], targets: [], special: "shorts" }, sites));
});
