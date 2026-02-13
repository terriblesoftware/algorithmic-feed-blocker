// Steps are applied in order; `select` is document-wide on first use, then scoped to the current set.
export type RuleStep =
  | { type: "select"; selector: string }
  | { type: "children"; selector?: string }
  | { type: "parent"; levels?: number }
  | { type: "closest"; selector: string }
  | { type: "filter"; selector: string }
  | { type: "first" }
  | { type: "last" }
  | { type: "nth"; index: number };

export type RuleAction =
  | { type: "hide" }
  | { type: "remove" }
  | { type: "stop-media" }
  | { type: "remove-first-child" }
  | { type: "set-state"; key: string; value: string }
  | { type: "when-state"; key: string; equals: string | null; action?: RuleAction; set?: string };

export interface Rule {
  steps: RuleStep[];
  action: RuleAction;
  name?: string;
}

export const rule = (steps: RuleStep[], action: RuleAction, name?: string): Rule => ({
  steps,
  action,
  name
});

class RuleBuilder {
  private readonly stepsList: RuleStep[];
  private readonly actionList: RuleAction[];

  constructor(steps: RuleStep[] = [], actions: RuleAction[] = []) {
    this.stepsList = steps;
    this.actionList = actions;
  }

  private withStep(step: RuleStep) {
    return new RuleBuilder([...this.stepsList, step], this.actionList);
  }

  private withAction(action: RuleAction) {
    return new RuleBuilder(this.stepsList, [...this.actionList, action]);
  }

  root() {
    return new RuleBuilder([], this.actionList);
  }

  select(selector: string) {
    return this.withStep({ type: "select", selector });
  }

  children(selector?: string) {
    return this.withStep({ type: "children", selector });
  }

  parent(levels = 1) {
    return this.withStep({ type: "parent", levels });
  }

  closest(selector: string) {
    return this.withStep({ type: "closest", selector });
  }

  filter(selector: string) {
    return this.withStep({ type: "filter", selector });
  }

  first() {
    return this.withStep({ type: "first" });
  }

  last() {
    return this.withStep({ type: "last" });
  }

  nth(index: number) {
    return this.withStep({ type: "nth", index });
  }

  hide() {
    return this.withAction(actions.hide());
  }

  remove() {
    return this.withAction(actions.remove());
  }

  stopMedia() {
    return this.withAction(actions.stopMedia());
  }

  removeFirstChild() {
    return this.withAction(actions.removeFirstChild());
  }

  setState(key: string, value: string) {
    return this.withAction(actions.setState(key, value));
  }

  whenState(key: string, equals: string | null, fn: (m: RuleBuilder) => RuleBuilder, set?: string) {
    const branch = fn(this);
    const action = actions.whenState(key, equals, branch.actionList[branch.actionList.length - 1], set);
    return this.withAction(action);
  }

  once(key: string, fn: (m: RuleBuilder) => RuleBuilder, value = "done") {
    return this.whenState(key, null, fn, value);
  }

  build(name?: string): Rule[] {
    if (!this.actionList.length) return [];
    return this.actionList.map((action) => rule(this.stepsList, action, name));
  }
}

export const m = () => new RuleBuilder();

export const steps = {
  select: (selector: string): RuleStep => ({ type: "select", selector }),
  children: (selector?: string): RuleStep => ({ type: "children", selector }),
  parent: (levels = 1): RuleStep => ({ type: "parent", levels }),
  closest: (selector: string): RuleStep => ({ type: "closest", selector }),
  filter: (selector: string): RuleStep => ({ type: "filter", selector }),
  first: (): RuleStep => ({ type: "first" }),
  last: (): RuleStep => ({ type: "last" }),
  nth: (index: number): RuleStep => ({ type: "nth", index })
};

export const actions = {
  hide: (): RuleAction => ({ type: "hide" }),
  remove: (): RuleAction => ({ type: "remove" }),
  stopMedia: (): RuleAction => ({ type: "stop-media" }),
  removeFirstChild: (): RuleAction => ({ type: "remove-first-child" }),
  setState: (key: string, value: string): RuleAction => ({ type: "set-state", key, value }),
  whenState: (key: string, equals: string | null, action?: RuleAction, set?: string): RuleAction => ({
    type: "when-state",
    key,
    equals,
    action,
    set
  }),
  once: (key: string, action: RuleAction, value = "done"): RuleAction => ({
    type: "when-state",
    key,
    equals: null,
    action,
    set: value
  })
};

const toArray = <T extends Element>(list: ArrayLike<T>): T[] => Array.from(list);

const dedupe = (elements: Element[]): Element[] => {
  const out: Element[] = [];
  const seen = new Set<Element>();
  for (const el of elements) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    out.push(el);
  }
  return out;
};

const selectWithin = (context: Element[], selector: string): Element[] => {
  const out: Element[] = [];
  for (const el of context) {
    out.push(...toArray(el.querySelectorAll(selector)));
  }
  return out;
};

const climbParent = (el: Element, levels: number): Element | null => {
  let current: Element | null = el;
  const steps = Math.max(1, Math.floor(levels));
  for (let i = 0; i < steps; i += 1) {
    if (!current) return null;
    current = current.parentElement;
  }
  return current;
};

const resolveSteps = (steps: RuleStep[]): Element[] => {
  let current: Element[] = [];
  let started = false;
  for (const step of steps) {
    if (step.type === "select") {
      if (!started) {
        current = toArray(document.querySelectorAll(step.selector));
        started = true;
      } else {
        current = selectWithin(current, step.selector);
      }
    } else if (step.type === "children") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const el of current) {
          const children = toArray(el.children);
          if (step.selector) {
            out.push(...children.filter((child) => child.matches(step.selector!)));
          } else {
            out.push(...children);
          }
        }
        current = out;
      }
    } else if (step.type === "parent") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const el of current) {
          const parent = climbParent(el, step.levels ?? 1);
          if (parent) out.push(parent);
        }
        current = out;
      }
    } else if (step.type === "closest") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const el of current) {
          const found = el.closest(step.selector);
          if (found) out.push(found);
        }
        current = out;
      }
    } else if (step.type === "filter") {
      if (!started) {
        current = [];
        started = true;
      } else {
        current = current.filter((el) => el.matches(step.selector));
      }
    } else if (step.type === "first") {
      current = current.length ? [current[0]] : [];
      started = true;
    } else if (step.type === "last") {
      current = current.length ? [current[current.length - 1]] : [];
      started = true;
    } else if (step.type === "nth") {
      const idx = Math.floor(step.index);
      current = idx >= 0 && idx < current.length ? [current[idx]] : [];
      started = true;
    }
  }
  return dedupe(current);
};

const hideElements = (elements: Element[]) => {
  elements.forEach((el) => {
    try {
      if ("style" in el) (el as HTMLElement).style.setProperty("display", "none", "important");
    } catch (_) {}
  });
};

const removeFirstChildElements = (elements: Element[]) => {
  elements.forEach((el) => {
    try {
      const first = (el as Element).firstElementChild;
      if (first) first.remove();
    } catch (_) {}
  });
};

const removeElements = (elements: Element[]) => {
  elements.forEach((el) => {
    try {
      el.remove();
    } catch (_) {}
  });
};

const sanitizeStateKey = (key: string) =>
  (key || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-");

const stateAttr = (key: string) => `data-algoblock-state-${sanitizeStateKey(key)}`;

const getState = (el: Element, key: string): string | null => {
  try {
    return el.getAttribute(stateAttr(key));
  } catch (_) {
    return null;
  }
};

const setState = (el: Element, key: string, value: string) => {
  try {
    el.setAttribute(stateAttr(key), value);
  } catch (_) {}
};

// Aggressively stop autoplay: pause, mute, clear sources, and reload.
const stopMediaElements = (elements: Element[]) => {
  elements.forEach((media) => {
    try {
      if (typeof (media as any).pause === "function") (media as any).pause();
      if ("muted" in (media as any)) (media as any).muted = true;
      if ("currentTime" in (media as any)) (media as any).currentTime = 0;
      if (media instanceof HTMLElement) media.removeAttribute("autoplay");
      if ("src" in (media as any)) (media as any).src = "";
      if (media instanceof HTMLElement) media.removeAttribute("src");
      if (typeof (media as any).load === "function") (media as any).load();
    } catch (_) {}
  });
};

const applyAction = (elements: Element[], action: RuleAction) => {
  if (action.type === "hide") hideElements(elements);
  else if (action.type === "remove") removeElements(elements);
  else if (action.type === "stop-media") stopMediaElements(elements);
  else if (action.type === "remove-first-child") removeFirstChildElements(elements);
  else if (action.type === "set-state") elements.forEach((el) => setState(el, action.key, action.value));
  else if (action.type === "when-state") {
    elements.forEach((el) => {
      const current = getState(el, action.key);
      if (current !== action.equals) return;
      if (action.action) applyAction([el], action.action);
      if (typeof action.set !== "undefined") setState(el, action.key, action.set);
    });
  }
};

export const applyRules = (rules: Rule[]) => {
  for (const r of rules) {
    const targets = resolveSteps(r.steps);
    if (!targets.length) continue;
    applyAction(targets, r.action);
  }
};
