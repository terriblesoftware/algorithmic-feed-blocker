import test from "node:test";
import assert from "node:assert/strict";
import { actions, applyRules, rule, steps, m } from "../src/selectorRules";

type AttrMap = Record<string, string>;

class TestElement {
  public parentElement: TestElement | null = null;
  public childrenList: TestElement[] = [];
  public style: { setProperty: (name: string, value: string, _priority?: string) => void };
  public styleMap: Record<string, string> = {};
  public attributes: AttrMap = {};
  public muted = false;
  public currentTime = 0;
  public paused = false;
  public loaded = false;
  public src = "";
  public autoplay = false;

  constructor(public tagName: string, public id = "") {
    if (id) this.attributes.id = id;
    this.style = {
      setProperty: (name, value) => {
        this.styleMap[name] = value;
      }
    };
  }

  get firstElementChild() {
    return this.childrenList[0] ?? null;
  }

  append(child: TestElement) {
    child.parentElement = this;
    this.childrenList.push(child);
  }

  get children() {
    return this.childrenList;
  }

  matches(selector: string) {
    return matchesAnySelector(this, selector);
  }

  querySelectorAll(selector: string): TestElement[] {
    const out: TestElement[] = [];
    walk(this, (node) => {
      if (matchesAnySelector(node, selector)) out.push(node);
    });
    return out;
  }

  closest(selector: string): TestElement | null {
    let current: TestElement | null = this;
    while (current) {
      if (matchesAnySelector(current, selector)) return current;
      current = current.parentElement;
    }
    return null;
  }

  pause() {
    this.paused = true;
  }

  load() {
    this.loaded = true;
  }

  remove() {
    if (!this.parentElement) return;
    this.parentElement.childrenList = this.parentElement.childrenList.filter((child) => child !== this);
    this.parentElement = null;
  }

  getAttribute(name: string) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }

  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
  }

  removeAttribute(name: string) {
    delete this.attributes[name];
    if (name === "autoplay") this.autoplay = false;
    if (name === "src") this.src = "";
  }
}

class TestDocument {
  constructor(private root: TestElement) {}
  querySelectorAll(selector: string) {
    return this.root.querySelectorAll(selector);
  }
}

const matchesAnySelector = (node: TestElement, selector: string) => {
  const parts = selector.split(",").map((part) => part.trim()).filter(Boolean);
  return parts.some((part) => matchesSelector(node, part));
};

const matchesSelector = (node: TestElement, selector: string) => {
  if (selector.startsWith("#")) return node.id === selector.slice(1);
  if (selector.startsWith(".")) return false;
  return node.tagName.toLowerCase() === selector.toLowerCase();
};

const walk = (node: TestElement, fn: (node: TestElement) => void) => {
  fn(node);
  for (const child of node.childrenList) {
    walk(child, fn);
  }
};

const buildTree = () => {
  const root = new TestElement("div", "root");
  const content = new TestElement("section", "content");
  const card = new TestElement("div", "card");
  const hero = new TestElement("img", "hero");
  const secondary = new TestElement("img", "secondary");
  const video = new TestElement("video", "video");
  const sidebar = new TestElement("aside", "sidebar");

  root.append(content);
  content.append(card);
  card.append(hero);
  content.append(secondary);
  content.append(video);
  root.append(sidebar);

  return { root, content, card, hero, secondary, video, sidebar };
};

test("rule chain: select -> parent -> select hides descendant", () => {
  const { root, hero, secondary } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  const chain = rule(
    [steps.select("#hero"), steps.parent(2), steps.select("img")],
    actions.hide()
  );

  applyRules([chain]);

  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
});

test("children step selects direct children only", () => {
  const { root, content, card, secondary, video, sidebar } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  applyRules([rule([steps.select("#content"), steps.children()], actions.hide())]);

  assert.equal(content.styleMap.display, undefined);
  assert.equal(card.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, "none");
  assert.equal(video.styleMap.display, "none");
  assert.equal(sidebar.styleMap.display, undefined);
});

test("children with selector filters by tag", () => {
  const { root, card } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  applyRules([rule([steps.select("#content"), steps.children("div")], actions.hide())]);

  assert.equal(card.styleMap.display, "none");
});

test("filter step narrows selection by selector", () => {
  const { root, hero, secondary } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  applyRules([rule([steps.select("img"), steps.filter("#hero")], actions.remove())]);

  assert.equal(hero.parentElement, null);
  assert.equal(secondary.parentElement?.id, "content");
});

test("first/last/nth steps select expected element", () => {
  const { root, hero, secondary } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  applyRules([rule([steps.select("img"), steps.first()], actions.hide())]);
  assert.equal(hero.styleMap.display, "none");
  assert.equal(secondary.styleMap.display, undefined);

  applyRules([rule([steps.select("img"), steps.last()], actions.hide())]);
  assert.equal(secondary.styleMap.display, "none");

  const { root: root2, hero: hero2, secondary: secondary2 } = buildTree();
  (globalThis as any).document = new TestDocument(root2);
  (globalThis as any).HTMLElement = TestElement;
  applyRules([rule([steps.select("img"), steps.nth(1)], actions.hide())]);
  assert.equal(hero2.styleMap.display, undefined);
  assert.equal(secondary2.styleMap.display, "none");
});

test("remove action deletes matched element", () => {
  const { root, sidebar } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  applyRules([rule([steps.select("#sidebar")], actions.remove())]);

  assert.equal(sidebar.parentElement, null);
  assert.equal(root.childrenList.some((child) => child.id === "sidebar"), false);
});

test("closest step targets ancestor for removal", () => {
  const { root, hero, content } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  applyRules([rule([steps.select("#hero"), steps.closest("section")], actions.remove())]);

  assert.equal(content.parentElement, null);
  assert.equal(root.childrenList.some((child) => child.id === "content"), false);
});

test("stop-media action pauses and clears media sources", () => {
  const { root, video } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  video.src = "http://example/video.mp4";
  video.autoplay = true;

  applyRules([rule([steps.select("video")], actions.stopMedia())]);

  assert.equal(video.paused, true);
  assert.equal(video.muted, true);
  assert.equal(video.currentTime, 0);
  assert.equal(video.src, "");
  assert.equal(video.loaded, true);
});

test("once action runs only once per element", () => {
  const { root, content, card, secondary } = buildTree();
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;

  const prune = m().select("#content").once("tabs-pruned", (chain) => chain.removeFirstChild()).build();
  applyRules(prune);
  assert.equal(card.parentElement, null);
  assert.equal(content.childrenList[0]?.id, "secondary");
  assert.equal(content.getAttribute("data-algoblock-state-tabs-pruned"), "done");

  applyRules(prune);
  assert.equal(content.childrenList[0]?.id, "secondary");
});
