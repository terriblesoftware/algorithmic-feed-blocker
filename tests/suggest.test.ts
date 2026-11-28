import assert from "node:assert/strict";
import test from "node:test";
import { suggest } from "../src/suggest.ts";
import type { ElementInfo } from "../src/suggest.ts";

// el("div#id.a.b", { attr: "v" }, parent)
const el = (spec: string, attrs: Record<string, string> = {}, parent: ElementInfo | null = null): ElementInfo => {
  const [head = "", ...classes] = spec.split(".");
  const [tag = "", id = ""] = head.split("#");
  return { tag, id, classes, attrs, parent };
};

const body = el("body", {}, el("html"));

test("prefers stable ids and test attributes", () => {
  assert.equal(suggest(el("div#related", {}, body)), "#related");
  const tiktokFeed = el("div#column-list-container", {}, body);
  const item = el("article#one-column-item-0", { "data-e2e": "recommend-list-item-container" }, tiktokFeed);
  assert.equal(suggest(item), `article[data-e2e="recommend-list-item-container"]`, "ids with digits are list positions");
});

test("custom elements are stable on their own", () => {
  const grid = el("ytd-rich-grid-renderer", {}, body);
  assert.equal(suggest(el("ytd-rich-item-renderer.style-scope", {}, grid)), "ytd-rich-item-renderer");
});

test("generated class names are matched by their readable suffix", () => {
  const app = el("div#app", {}, body);
  const tab = el("div.css-1a2b-DivNavTab.e1x9", {}, app);
  assert.equal(suggest(tab), `#app div[class*="-DivNavTab"]`);
});

test("walks up past plain wrappers to an anchor", () => {
  const side = el("aside", { "aria-label": "Trending" }, el("div", {}, body));
  const box = el("section.trends", {}, el("div", {}, el("div", {}, side)));
  assert.equal(suggest(box), `aside[aria-label="Trending"] section.trends`);
  const deep = el("span", {}, el("div.a", {}, el("div.b", {}, el("div.c", {}, el("div.d", {}, body)))));
  assert.equal(suggest(deep), "div.c div.b div.a span", "stops after a few ancestors");
});

test("quotes attribute values safely", () => {
  assert.equal(suggest(el("button", { "aria-label": 'Say "hi"' }, body)), `button[aria-label="Say \\"hi\\""]`);
});

test("ignores framework scoping and utility classes", () => {
  const shadow = el("yt-img-shadow", {}, el("div#owner", {}, body));
  assert.equal(suggest(el("img.style-scope.yt-img-shadow", {}, shadow)), "yt-img-shadow img");
  const logo = el("a#reddit-logo", {}, body);
  const span = el("span.hidden.items-center.logo-mark", {}, logo);
  assert.equal(suggest(el("svg", {}, span)), "#reddit-logo span.logo-mark svg");
});
