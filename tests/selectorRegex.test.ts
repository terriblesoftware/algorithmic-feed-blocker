import test from "node:test";
import assert from "node:assert/strict";
import { applyRules, monad, cond } from "../src/selectorRules";
import { buildTree, setup } from "./testDom";

test("regex filters: invalid pattern matches none", () => {
  const { root, wrapper } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.attr("aria-label"))
    .filterAttrRegex("aria-label", "[", "i")
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(wrapper.parentElement?.id, "content");
});

test("regex filters: attr and text", () => {
  const { root, content, wrapper } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.attr("aria-label"))
    .filterAttrRegex("aria-label", "^Broadcast", "i")
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(wrapper.parentElement, null);

  const textRule = monad()
    .root()
    .select(cond.tag("section"))
    .filterTextRegex("main", "i")
    .hide()
    .build();
  applyRules(textRule);
  assert.equal(content.styleMap.display, "none");
});

test("regex filters: has attribute regex", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.tag("section"))
    .filterHasAttrRegex("aria-label", "Broadcast", "i")
    .hide()
    .build();
  applyRules(ruleSet);

  assert.equal(content.styleMap.display, "none");
});
