import test from "node:test";
import assert from "node:assert/strict";
import { actions, applyRules, rule, steps, m, cond } from "../src/selectorRules";
import { buildTree, setup, TestElement } from "./testDom";

test("conditions: whenState runs only when current state matches", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = m()
    .root()
    .select(cond.id("content"))
    .setState("flag", "yes")
    .whenState("flag", null, (chain) => chain.hide(), "done")
    .build();

  applyRules(ruleSet);

  assert.equal(content.styleMap.display, undefined);
  assert.equal(content.getAttribute("data-algoblock-state-flag"), "yes");
});

test("conditions: whenState skips when state mismatches", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = m()
    .root()
    .select(cond.id("content"))
    .setState("flag", "yes")
    .whenState("flag", "no", (chain) => chain.hide(), "done")
    .build();

  applyRules(ruleSet);

  assert.equal(content.styleMap.display, undefined);
  assert.equal(content.getAttribute("data-algoblock-state-flag"), "yes");
});

test("conditions: whenState applies actions and sets state", () => {
  const { root, content, card } = buildTree();
  setup(root);

  const ruleSet = m()
    .root()
    .select(cond.id("content"))
    .whenState("multi-action", null, (chain) => chain.branch((b) => b.children().first().remove()).hide(), "done")
    .build();

  applyRules(ruleSet);

  assert.equal(card.parentElement, null);
  assert.equal(content.styleMap.display, "none");
  assert.equal(content.getAttribute("data-algoblock-state-multi-action"), "done");
});

test("conditions: once runs only once per element", () => {
  const { root, content, card, secondary } = buildTree();
  setup(root);

  const prune = m()
    .root()
    .select(cond.id("content"))
    .once("tabs-pruned", (chain) => chain.branch((b) => b.children().first().remove()))
    .build();
  applyRules(prune);
  assert.equal(card.parentElement, null);
  assert.equal(content.childrenList[0]?.id, "secondary");
  assert.equal(content.getAttribute("data-algoblock-state-tabs-pruned"), "done");

  applyRules(prune);
  assert.equal(content.childrenList[0]?.id, "secondary");
});

test("invariant: remove stops later actions on the same element", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = [rule([steps.root(), steps.select(cond.id("content"))], [actions.remove(), actions.hide()])];
  applyRules(ruleSet);

  assert.equal(content.parentElement, null);
  assert.equal(content.styleMap.display, undefined);
});

test("invariant: remove in whenState prevents later setState", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = m()
    .root()
    .select(cond.id("content"))
    .whenState("gone", null, (chain) => chain.remove(), "set")
    .build();

  applyRules(ruleSet);

  assert.equal(content.parentElement, null);
  assert.equal(content.getAttribute("data-algoblock-state-gone"), null);
});

test("cond: attr and has selectors compose", () => {
  const { root, content, wrapper } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.attr("aria-label", "Main"))], actions.hide())]);
  assert.equal(content.styleMap.display, "none");

  const keepWrapper = m()
    .root()
    .select(cond.tag("div"))
    .filter(cond.child(cond.tag("nav")))
    .hide()
    .build();
  applyRules(keepWrapper);
  assert.equal(wrapper.styleMap.display, "none");
});

test("cond: class and or selection", () => {
  const { root, wrapper, sidebar } = buildTree();
  setup(root);

  const ruleSet = m()
    .root()
    .select(cond.or(cond.className("wrap"), cond.className("side")))
    .hide()
    .build();
  applyRules(ruleSet);

  assert.equal(wrapper.styleMap.display, "none");
  assert.equal(sidebar.styleMap.display, "none");
});

test("cond: and selects only elements matching all conditions", () => {
  const { root, wrapper, card } = buildTree();
  setup(root);

  applyRules([
    rule(
      [
        steps.root(),
        steps.select(
          cond.and(cond.tag("div"), cond.className("wrap"), cond.attrPrefix("aria-label", "Broadcast"))
        )
      ],
      actions.hide()
    )
  ]);

  assert.equal(wrapper.styleMap.display, "none");
  assert.equal(card.styleMap.display, undefined);
});

test("cond: not excludes matching elements", () => {
  const { root, card } = buildTree();
  card.setAttribute("class", "card");
  setup(root);

  const ruleSet = m()
    .root()
    .select(cond.className("card"))
    .filter(cond.not(cond.className("wrap")))
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(card.parentElement, null);
});

test("cond: attrContains and attrSuffix match expected nodes", () => {
  const { root, wrapper } = buildTree();
  setup(root);

  const containsRule = m()
    .root()
    .select(cond.attrContains("aria-label", "Primeagen"))
    .remove()
    .build();
  applyRules(containsRule);
  assert.equal(wrapper.parentElement, null);

  const { root: root2, card: card2 } = buildTree();
  setup(root2);
  const suffixRule = m()
    .root()
    .select(cond.attrSuffix("data-kind", "ard"))
    .remove()
    .build();
  applyRules(suffixRule);
  assert.equal(card2.parentElement, null);
});

test("cond: attrWord and attrDash match expected nodes", () => {
  const root = new TestElement("div", "root");
  const word = new TestElement("div", "word");
  const dash = new TestElement("div", "dash");
  word.setAttribute("data-tags", "alpha beta");
  dash.setAttribute("lang", "en-US");
  root.append(word);
  root.append(dash);
  setup(root);

  const wordRule = m().root().select(cond.attrWord("data-tags", "beta")).remove().build();
  applyRules(wordRule);
  assert.equal(word.parentElement, null);

  const dashRule = m().root().select(cond.attrDash("lang", "en")).remove().build();
  applyRules(dashRule);
  assert.equal(dash.parentElement, null);
});

test("cond: empty matches elements with no children and no text", () => {
  const { root } = buildTree();
  const empty = new TestElement("div", "empty");
  root.append(empty);
  setup(root);

  const ruleSet = m().root().select(cond.and(cond.tag("div"), cond.empty())).remove().build();
  applyRules(ruleSet);

  assert.equal(empty.parentElement, null);
});

test("cond: empty and matches all", () => {
  const { root, content, sidebar } = buildTree();
  setup(root);

  const ruleSet = m().root().select(cond.and()).hide().build();
  applyRules(ruleSet);

  assert.equal(content.styleMap.display, "none");
  assert.equal(sidebar.styleMap.display, "none");
});
