type AttrMap = Record<string, string>;
type ParentContainer = { childrenList: TestElement[] };

export class TestElement {
  public parentNode: ParentContainer | null = null;
  public childrenList: TestElement[] = [];
  public style: { setProperty: (name: string, value: string, _priority?: string) => void };
  public styleMap: Record<string, string> = {};
  public attributes: AttrMap = {};
  public textContent: string | null = null;
  public muted = false;
  public currentTime = 0;
  public paused = false;
  public loaded = false;
  public src = "";
  public autoplay = false;
  public openOrClosedShadowRoot: TestShadowRoot | null = null;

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

  get parentElement(): TestElement | null {
    const parent = this.parentNode;
    if (!parent || typeof (parent as TestElement).tagName !== "string") return null;
    return parent as TestElement;
  }

  get nextElementSibling(): TestElement | null {
    const parent = this.parentNode;
    if (!parent) return null;
    const idx = parent.childrenList.indexOf(this);
    if (idx < 0) return null;
    return parent.childrenList[idx + 1] ?? null;
  }

  get previousElementSibling(): TestElement | null {
    const parent = this.parentNode;
    if (!parent) return null;
    const idx = parent.childrenList.indexOf(this);
    if (idx <= 0) return null;
    return parent.childrenList[idx - 1] ?? null;
  }

  append(child: TestElement) {
    child.parentNode = this;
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
    const parent = this.parentNode;
    if (!parent) return;
    parent.childrenList = parent.childrenList.filter((child) => child !== this);
    this.parentNode = null;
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

export class TestShadowRoot {
  public childrenList: TestElement[] = [];
  public mode = "open";

  constructor(public host: TestElement) {}

  append(child: TestElement) {
    child.parentNode = this;
    this.childrenList.push(child);
  }

  get children() {
    return this.childrenList;
  }

  querySelectorAll(selector: string): TestElement[] {
    const out: TestElement[] = [];
    walk(this, (node) => {
      if (matchesAnySelector(node, selector)) out.push(node);
    });
    return out;
  }
}

export class TestDocument {
  public documentElement: TestElement | null;
  public body: TestElement | null;
  public head: TestElement | null;

  constructor(private root: TestElement) {
    this.documentElement = root;
    this.body = root;
    this.head = root;
  }

  querySelectorAll(selector: string) {
    return this.root.querySelectorAll(selector);
  }
}

const splitTopLevel = (selector: string, delimiter: string) => {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < selector.length; i += 1) {
    const char = selector[i];
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (char === delimiter && depth === 0) {
      out.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  if (current) out.push(current);
  return out.map((part) => part.trim()).filter(Boolean);
};

const matchesAnySelector = (node: TestElement, selector: string) => {
  const parts = splitTopLevel(selector, ",");
  return parts.some((part) => matchesSelector(node, part));
};

const consumeParens = (selector: string, start: number) => {
  let depth = 0;
  for (let i = start; i < selector.length; i += 1) {
    const char = selector[i];
    if (char === "(") depth += 1;
    if (char === ")") {
      depth -= 1;
      if (depth === 0) {
        return { inner: selector.slice(start + 1, i), end: i + 1 };
      }
    }
  }
  return null;
};

const matchAttr = (node: TestElement, content: string) => {
  const trimmed = content.trim();
  if (!trimmed) return false;
  const opMatch = trimmed.match(/^(.*?)\s*(\^=|\$=|\*=|~=|\|=|=)\s*(.*)$/);
  if (!opMatch) {
    return Object.prototype.hasOwnProperty.call(node.attributes, trimmed);
  }
  const name = opMatch[1].trim();
  const op = opMatch[2];
  let value = opMatch[3].trim();
  if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  const current = node.getAttribute(name);
  if (current === null) return false;
  if (op === "=") return current === value;
  if (op === "^=") return current.startsWith(value);
  if (op === "$=") return current.endsWith(value);
  if (op === "*=") return current.includes(value);
  if (op === "~=") return current.split(/\s+/).includes(value);
  if (op === "|=") return current === value || current.startsWith(`${value}-`);
  return false;
};

const hasClass = (node: TestElement, className: string) => {
  const classes = (node.getAttribute("class") || "").split(/\s+/).filter(Boolean);
  return classes.includes(className);
};

const matchesSelector = (node: TestElement, selector: string) => {
  let index = 0;
  const source = selector.trim();
  if (!source) return false;
  if (source === "*") return true;
  const acceptTag = (tag: string) => node.tagName.toLowerCase() === tag.toLowerCase();
  while (index < source.length) {
    const char = source[index];
    if (char === " ") return false;
    if (source.startsWith(":is(", index)) {
      const parsed = consumeParens(source, index + 3);
      if (!parsed) return false;
      if (!matchesAnySelector(node, parsed.inner)) return false;
      index = parsed.end;
      continue;
    }
    if (source.startsWith(":empty", index)) {
      const text = node.textContent ?? "";
      if (node.childrenList.length > 0) return false;
      if (text.length > 0) return false;
      index += ":empty".length;
      continue;
    }
    if (source.startsWith(":not(", index)) {
      const parsed = consumeParens(source, index + 4);
      if (!parsed) return false;
      if (matchesAnySelector(node, parsed.inner)) return false;
      index = parsed.end;
      continue;
    }
    if (source.startsWith(":has(", index)) {
      const parsed = consumeParens(source, index + 4);
      if (!parsed) return false;
      const raw = parsed.inner.trim();
      const direct = raw.startsWith(">") ? raw.slice(1).trim() : null;
      const inner = direct ?? raw;
      if (!inner) return false;
      const matches = (target: TestElement) => matchesAnySelector(target, inner);
      if (direct) {
        const found = node.childrenList.some((child) => matches(child));
        if (!found) return false;
      } else {
        let found = false;
        walk(node, (child) => {
          if (child !== node && matches(child)) found = true;
        });
        if (!found) return false;
      }
      index = parsed.end;
      continue;
    }
    if (char === "#") {
      index += 1;
      const start = index;
      while (index < source.length && /[\w-]/.test(source[index])) index += 1;
      const id = source.slice(start, index);
      if (node.id !== id) return false;
      continue;
    }
    if (char === ".") {
      index += 1;
      const start = index;
      while (index < source.length && /[\w-]/.test(source[index])) index += 1;
      const className = source.slice(start, index);
      if (!hasClass(node, className)) return false;
      continue;
    }
    if (char === "[") {
      const end = source.indexOf("]", index + 1);
      if (end === -1) return false;
      const content = source.slice(index + 1, end);
      if (!matchAttr(node, content)) return false;
      index = end + 1;
      continue;
    }
    const tagMatch = /^[a-zA-Z*][\w-]*/.exec(source.slice(index));
    if (tagMatch) {
      if (!acceptTag(tagMatch[0])) return false;
      index += tagMatch[0].length;
      continue;
    }
    return false;
  }
  return true;
};

const walk = (node: TestElement | TestShadowRoot, fn: (node: TestElement) => void) => {
  if (typeof (node as TestElement).tagName === "string") {
    fn(node as TestElement);
  }
  for (const child of node.childrenList) {
    walk(child, fn);
  }
};

export const buildTree = () => {
  const root = new TestElement("div", "root");
  const content = new TestElement("section", "content");
  const card = new TestElement("div", "card");
  const hero = new TestElement("img", "hero");
  const secondary = new TestElement("img", "secondary");
  const video = new TestElement("video", "video");
  const wrapper = new TestElement("div", "wrapper");
  const nav = new TestElement("nav", "nav");
  const sidebar = new TestElement("aside", "sidebar");

  content.setAttribute("aria-label", "Main");
  content.textContent = "Main feed";
  card.setAttribute("data-kind", "card");
  wrapper.setAttribute("class", "wrap highlight");
  wrapper.setAttribute("aria-label", "Broadcast, ThePrimeagen is hosting");
  sidebar.setAttribute("class", "side");

  root.append(content);
  root.append(sidebar);
  content.append(card);
  card.append(hero);
  content.append(secondary);
  content.append(video);
  content.append(wrapper);
  wrapper.append(nav);

  return { root, content, card, hero, secondary, video, wrapper, nav, sidebar };
};

export const buildScopeTree = () => {
  const root = new TestElement("div", "root");
  const content = new TestElement("section", "content");
  const inside = new TestElement("img", "inside");
  const outside = new TestElement("img", "outside");
  root.append(content);
  root.append(outside);
  content.append(inside);
  return { root, content, inside, outside };
};

export const buildDedupeTree = () => {
  const root = new TestElement("div", "root");
  const parent = new TestElement("div", "parent");
  const first = new TestElement("span", "first");
  const second = new TestElement("span", "second");
  first.setAttribute("class", "item");
  second.setAttribute("class", "item");
  parent.append(first);
  parent.append(second);
  root.append(parent);
  return { root, parent, first, second };
};

export const setup = (root: TestElement) => {
  (globalThis as any).document = new TestDocument(root);
  (globalThis as any).HTMLElement = TestElement;
};
