import test from "node:test";
import assert from "node:assert/strict";
import { actions, applyRules, applyRulesInRoot, rule, steps, monad, cond } from "../src/selectorRules";
import { setDebugTraceEnabled } from "../src/debug";
import { buildTree, buildScopeTree, buildDedupeTree, setup, TestElement, TestShadowRoot } from "./testDom";

test("steps: root + select -> parent -> select hides descendant", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  const chain = rule(
    [steps.root(), steps.select(cond.id("hero")), steps.parent(2), steps.select(cond.tag("img"))],
    actions.hide()
  );

  applyRules([chain]);

  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
});

test("steps: children selects direct children only", () => {
  const { root, content, card, secondary, video, wrapper, sidebar } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.id("content")), steps.children()], actions.hide())]);

  assert.equal(content.styleMap.display, undefined);
  assert.equal(card.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
  assert.equal(video.styleMap.display, "none");
  assert.equal(wrapper.styleMap.display, "none");
  assert.equal(sidebar.styleMap.display, undefined);
});

test("steps: children selector filters by tag", () => {
  const { root, card, wrapper } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.id("content")), steps.children(cond.tag("div"))], actions.hide())]);

  assert.equal(card.styleMap.display, "none");
  assert.equal(wrapper.styleMap.display, "none");
});

test("steps: filter narrows selection", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.tag("img")), steps.filter(cond.id("hero"))], actions.remove())]);

  assert.equal(hero.parentElement, null);
  assert.equal(secondary.parentElement?.id, "content");
});

test("steps: select applies to all matches and scopes to current set", () => {
  const { root, content, inside, outside } = buildScopeTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.id("content")), steps.select(cond.tag("img"))], actions.hide())]);

  assert.equal(inside.styleMap.display, "none");
  assert.equal(outside.styleMap.display, undefined);
  assert.equal(content.styleMap.display, undefined);
});

test("steps: applyRulesInRoot scopes selection to provided root", () => {
  const { root, content, inside, outside } = buildScopeTree();
  setup(root);

  const ruleSet = monad().root().select(cond.tag("img")).hide().build();
  applyRulesInRoot(content as unknown as ParentNode, ruleSet);

  assert.equal(inside.styleMap.display, "none");
  assert.equal(outside.styleMap.display, undefined);
});

test("steps: select applies to all matches in document", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.tag("img"))], actions.hide())]);

  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
});

test("steps: shadowRoot scopes selection inside shadow DOM", () => {
  const root = new TestElement("div", "root");
  const host = new TestElement("div", "host");
  const light = new TestElement("div", "light");
  const inside = new TestElement("span", "inside");
  root.append(host);
  root.append(light);

  const shadow = new TestShadowRoot(host);
  shadow.append(inside);
  (host as any).shadowRoot = shadow;
  (host as any).openOrClosedShadowRoot = shadow;

  setup(root);

  const ruleSet = rule(
    [steps.root(), steps.select(cond.id("host")), steps.shadowRoot(), steps.select(cond.id("inside"))],
    actions.remove()
  );
  applyRules([ruleSet]);

  assert.equal(inside.parentNode, null);
  assert.equal(light.parentElement?.id, "root");
});

test("steps: shadowRoot uses openOrClosedShadowRoot when available", () => {
  const root = new TestElement("div", "root");
  const host = new TestElement("div", "host");
  const light = new TestElement("div", "light");
  const inside = new TestElement("span", "inside");
  const hidden = new TestElement("span", "hidden");
  root.append(host);
  root.append(light);

  const shadow = new TestShadowRoot(host);
  shadow.append(inside);
  (host as any).openOrClosedShadowRoot = shadow;
  (host as any).shadowRoot = null;
  host.append(hidden);

  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("host"))
    .shadowRoot()
    .select(cond.id("inside"))
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(inside.parentNode, null);
  assert.equal(hidden.parentElement, host);
});

test("steps: shadowPath traverses nested shadow roots", () => {
  const root = new TestElement("div", "root");
  const host1 = new TestElement("div", "host1");
  const host2 = new TestElement("div", "host2");
  const target = new TestElement("div", "target");
  const light = new TestElement("div", "light");
  root.append(host1);
  root.append(light);

  const shadow1 = new TestShadowRoot(host1);
  shadow1.append(host2);
  (host1 as any).shadowRoot = shadow1;

  const shadow2 = new TestShadowRoot(host2);
  shadow2.append(target);
  (host2 as any).shadowRoot = shadow2;

  setup(root);

  const ruleSet = monad()
    .root()
    .shadowPath(cond.id("host1"), cond.id("host2"))
    .select(cond.id("target"))
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(target.parentNode, null);
  assert.equal(light.parentElement?.id, "root");
});

test("steps: trace does not alter selection", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.tag("img")).trace("images").hide().build();
  applyRules(ruleSet);

  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
});

test("steps: traceShadow does not alter selection", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  const ruleSet = monad().root().select(cond.tag("img")).traceShadow("images").hide().build();
  applyRules(ruleSet);

  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
});

test("steps: assertNonEmpty logs when selection is empty", () => {
  const { root } = buildTree();
  setup(root);

  setDebugTraceEnabled(true);
  const originalError = console.error;
  const originalTrace = console.trace;
  let errorCount = 0;
  let traceCount = 0;
  console.error = () => {
    errorCount += 1;
  };
  console.trace = () => {
    traceCount += 1;
  };
  try {
    const ruleSet = monad().root().select(cond.id("missing")).assertNonEmpty("missing").hide().build();
    applyRules(ruleSet);
  } finally {
    console.error = originalError;
    console.trace = originalTrace;
    setDebugTraceEnabled(false);
  }

  assert.equal(errorCount, 1);
  assert.equal(traceCount, 1);
});

test("steps: first/last/nth select expected element", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.tag("img")), steps.first()], actions.hide())]);
  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, undefined);

  applyRules([rule([steps.root(), steps.select(cond.tag("img")), steps.last()], actions.hide())]);
  assert.equal(secondary.styleMap.display, "none");

  const { root: root2, hero: hero2, secondary: secondary2 } = buildTree();
  setup(root2);
  applyRules([rule([steps.root(), steps.select(cond.tag("img")), steps.nth(1)], actions.hide())]);
  assert.equal(hero2.styleMap.display, undefined);
  assert.equal(secondary2.styleMap.display, "none");
});

test("steps: parent dedupes to avoid repeated actions", () => {
  const { root, parent } = buildDedupeTree();
  setup(root);

  const ruleSet = rule(
    [steps.root(), steps.select(cond.className("item")), steps.parent(), steps.children(), steps.first()],
    actions.remove()
  );
  applyRules([ruleSet]);

  assert.equal(parent.childrenList.length, 1);
  assert.equal(parent.childrenList[0]?.id, "second");
});

test("steps: next/prev/siblings select expected elements", () => {
  const { root, content, card, secondary, video, wrapper } = buildTree();
  setup(root);

  applyRules([rule([steps.root(), steps.select(cond.id("secondary")), steps.nextSibling()], actions.hide())]);
  assert.equal(video.styleMap.display, "none");

  applyRules([rule([steps.root(), steps.select(cond.id("secondary")), steps.prevSibling()], actions.hide())]);
  assert.equal(card.styleMap.display, "none");

  applyRules([rule([steps.root(), steps.select(cond.id("secondary")), steps.siblings()], actions.hide())]);
  assert.equal(card.styleMap.display, "none");
  assert.equal(video.styleMap.display, "none");
  assert.equal(wrapper.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, undefined);
  assert.equal(content.styleMap.display, undefined);
});

test("steps: complex chain yields expected targets", () => {
  const { root, hero, secondary } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .children()
    .filter(cond.className("wrap"))
    .parent()
    .select(cond.tag("img"))
    .hide()
    .build();
  applyRules(ruleSet);

  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
});

test("steps: where composes multiple filters over children", () => {
  const { root, content, card, wrapper } = buildTree();
  setup(root);

  wrapper.textContent = "Broadcast update";

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .childrenWhere({
      cond: [cond.has(cond.tag("nav")), cond.attr("aria-label")],
      attrRegex: { name: "aria-label", pattern: "^Broadcast", flags: "i" },
      textRegex: { pattern: "update", flags: "i" }
    })
    .hide()
    .build();
  applyRules(ruleSet);

  assert.equal(wrapper.styleMap.display, "none");
  assert.equal(card.styleMap.display, undefined);
  assert.equal(content.styleMap.display, undefined);
});

test("steps: whereAll combines multiple conditions", () => {
  const { root, content, card, wrapper } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .childrenWhereAll(cond.tag("div"), cond.className("wrap"))
    .hide()
    .build();
  applyRules(ruleSet);

  assert.equal(wrapper.styleMap.display, "none");
  assert.equal(card.styleMap.display, undefined);
  assert.equal(content.styleMap.display, undefined);
});

test("steps: filterAttrCount keeps only elements with matching attribute count", () => {
  const { root, content, card, wrapper } = buildTree();
  const plain = new TestElement("div");
  content.append(plain);
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .children(cond.tag("div"))
    .filterAttrCount(0)
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(plain.parentElement, null);
  assert.equal(card.parentElement, content);
  assert.equal(wrapper.parentElement, content);
});

test("steps: filterChildCount keeps only elements with matching child count", () => {
  const { root, content } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.tag("section"))
    .filterChildCount(4)
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(content.parentElement, null);
});

test("steps: branch runs actions and continues with surviving elements", () => {
  const { root, content, card } = buildTree();
  setup(root);

  const ruleSet = monad()
    .root()
    .select(cond.id("content"))
    .branch((b) => b.children().first().remove())
    .remove()
    .build();
  applyRules(ruleSet);

  assert.equal(card.parentElement, null);
  assert.equal(content.parentElement, null);
});
