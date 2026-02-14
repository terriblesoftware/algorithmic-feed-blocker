import test from "node:test";
import assert from "node:assert/strict";
import { actions, applyRules, rule, steps, monad, cond } from "../src/selectorRules";
import { buildTree, setup, TestElement } from "./testDom";

test("actions: remove deletes matched element", () => {
  const { root, sidebar } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.id("sidebar"))], actions.remove())]);

  assert.equal(sidebar.parentElement, null);
  assert.equal(root.childrenList.some((child) => child.id === "sidebar"), false);
});

test("actions: closest targets ancestor for removal", () => {
  const { root, hero, content } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.id("hero")), steps.closest(cond.tag("section"))], actions.remove())]);

  assert.equal(content.parentElement, null);
  assert.equal(root.childrenList.some((child) => child.id === "content"), false);
});

test("actions: stop-media pauses and clears media sources", () => {
  const { root, video } = buildTree();
  setup(root);

  video.src = "http://example/video.mp4";
  video.autoplay = true;

  applyRules([rule([steps.root(), steps.select(cond.tag("video"))], actions.stopMedia())]);

  assert.equal(video.paused, true);
  assert.equal(video.muted, true);
  assert.equal(video.currentTime, 0);
  assert.equal(video.src, "");
  assert.equal(video.loaded, true);
});

test("actions: branch can remove first child via child chain", () => {
  const { root, content, card } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).branch((b) => b.children().first().remove()).build();
  applyRules(ruleSet);

  assert.equal(card.parentElement, null);
  assert.equal(content.childrenList[0]?.id, "secondary");
});

test("actions: branch can remove a derived sibling then the original", () => {
  const { root, card, secondary } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("card"))
    .branch((b) => b.nextSibling().remove())
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(secondary.parentElement, null);
  assert.equal(card.parentElement, null);
});

test("actions: branch removing current element stops later actions", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .branch((b) => b.remove())
    .setState("after", "1")
    .build();
  applyRules(ruleSet);

  assert.equal(content.parentElement, null);
  assert.equal(content.getAttribute("data-algoblock-state-after"), null);
});

test("actions: branch that keeps element continues chain", () => {
  const { root, content, card } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .branch((b) => b.children().first().remove())
    .setState("after", "1")
    .build();
  applyRules(ruleSet);

  assert.equal(card.parentElement, null);
  assert.equal(content.getAttribute("data-algoblock-state-after"), "1");
});

test("actions: retain-children keeps only matching children", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).retainChildren(cond.id("card")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 1);
  assert.equal(content.childrenList[0]?.id, "card");
});

test("actions: retain-children honors attrCount in cond", () => {
  const { root, content } = buildTree();
  const plain = new TestElement("div");
  content.append(plain);
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .retainChildren(cond.and(cond.tag("div"), cond.attrCount(0)))
    .build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 1);
  assert.equal(content.childrenList[0], plain);
});

test("actions: retain-children honors childCount in cond", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .retainChildren(cond.childCount(0))
    .build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 2);
  assert.equal(content.childrenList.some((child) => child.id === "secondary"), true);
  assert.equal(content.childrenList.some((child) => child.id === "video"), true);
});

test("actions: retain-children removes all when no match", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).retainChildren(cond.id("missing")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 0);
});

test("actions: retain-children-until keeps children up to first match", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).retainChildrenUntil(cond.id("secondary")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 1);
  assert.equal(content.childrenList[0]?.id, "card");
});

test("actions: retain-children-until keeps all children when no match", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).retainChildrenUntil(cond.id("missing")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 4);
});

test("actions: remove-children removes matching children", () => {
  const { root, content, wrapper } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .removeChildren(cond.attrPrefix("aria-label", "Broadcast"))
    .build();
  applyRules(ruleSet);

  assert.equal(wrapper.parentElement, null);
  assert.equal(content.childrenList.some((child) => child.id === "wrapper"), false);
});

test("actions: remove-children-until removes none when match is first", () => {
  const { root, content, card } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).removeChildrenUntil(cond.id("card")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 4);
  assert.equal(card.parentElement, content);
});

test("actions: remove-children-until removes before first match", () => {
  const { root, content, card, secondary } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).removeChildrenUntil(cond.id("secondary")).build();
  applyRules(ruleSet);

  assert.equal(card.parentElement, null);
  assert.equal(secondary.parentElement, content);
});

test("actions: remove-children-until no match is no-op", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).removeChildrenUntil(cond.id("missing")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 4);
});

test("actions: remove-children-after removes none when match is last", () => {
  const { root, content, wrapper } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).removeChildrenAfter(cond.id("wrapper")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 4);
  assert.equal(wrapper.parentElement, content);
});

test("actions: remove-children-after removes after first match", () => {
  const { root, content, video, wrapper } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).removeChildrenAfter(cond.id("secondary")).build();
  applyRules(ruleSet);

  assert.equal(video.parentElement, null);
  assert.equal(wrapper.parentElement, null);
});

test("actions: remove-children-after no match is no-op", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.id("content")).removeChildrenAfter(cond.id("missing")).build();
  applyRules(ruleSet);

  assert.equal(content.childrenList.length, 4);
});
