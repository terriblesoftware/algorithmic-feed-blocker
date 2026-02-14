import { isDebugTraceEnabled } from "../debug";
import { condToSelector, Cond } from "./cond";
import type { Rule, RuleAction, RuleStep } from "./types";

type ContextNode = Element | ShadowRoot;

const toArray = <T extends Element>(list: ArrayLike<T>): T[] => Array.from(list);

const isDocumentLike = (root: ParentNode): root is Document =>
  typeof (root as Document).documentElement !== "undefined";

const isShadowLike = (root: ParentNode): root is ShadowRoot =>
  typeof (root as ShadowRoot).host !== "undefined" && typeof (root as ShadowRoot).mode !== "undefined";

const isElementNode = (node: ContextNode): node is Element => typeof (node as Element).matches === "function";

const getShadowRoot = (node: Element): ShadowRoot | null => {
  const anyNode = node as any;
  const direct =
    (anyNode.openOrClosedShadowRoot as ShadowRoot | null) ??
    (anyNode.shadowRoot as ShadowRoot | null) ??
    null;
  if (direct) return direct;
  const wrapped = anyNode.wrappedJSObject as any | undefined;
  if (!wrapped) return null;
  return (wrapped.openOrClosedShadowRoot as ShadowRoot | null) ?? (wrapped.shadowRoot as ShadowRoot | null) ?? null;
};

const dedupe = (elements: ContextNode[]): ContextNode[] => {
  const out: ContextNode[] = [];
  const seen = new Set<ContextNode>();
  for (const el of elements) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    out.push(el);
  }
  return out;
};

const selectWithin = (context: ContextNode[], selector: string): Element[] => {
  const out: Element[] = [];
  for (const node of context) {
    out.push(...toArray(node.querySelectorAll(selector)));
  }
  return out;
};

const compileRegex = (pattern: string, flags?: string): RegExp | null => {
  try {
    return new RegExp(pattern, flags);
  } catch (_) {
    return null;
  }
};

const applyActionListToElement = (element: Element, actionsList: RuleAction[], ruleName?: string): boolean => {
  let alive = true;
  for (const action of actionsList) {
    if (!alive) break;
    alive = applyActionToElement(element, action, ruleName);
  }
  return alive;
};

const condNeedsJs = (selector: Cond): boolean => {
  switch (selector.type) {
    case "class-prefix":
    case "class-suffix":
    case "text-contains":
    case "attr-count":
    case "child-count":
    case "true":
    case "false":
      return true;
    case "has":
    case "child":
    case "not":
      return condNeedsJs(selector.cond);
    case "and":
    case "or":
    case "is":
    case "where":
      return selector.conds.some((cond) => condNeedsJs(cond));
    default:
      return false;
  }
};

const getAttrCount = (node: Element): number => {
  const attrs = (node as unknown as { attributes?: { length?: number } }).attributes;
  if (attrs && typeof attrs.length === "number") return attrs.length;
  const names = (node as unknown as { getAttributeNames?: () => string[] }).getAttributeNames;
  if (typeof names === "function") return names.call(node).length;
  const plain = (node as unknown as { attributes?: Record<string, string> }).attributes;
  if (plain && typeof plain === "object") return Object.keys(plain).length;
  return 0;
};

const matchAttr = (el: Element, name: string, value?: string) => {
  const current = el.getAttribute(name);
  if (typeof value === "undefined") return current !== null;
  return current === value;
};

const matchAttrOp = (el: Element, name: string, value: string, op: "prefix" | "suffix" | "contains") => {
  const current = el.getAttribute(name);
  if (typeof current !== "string") return false;
  if (op === "prefix") return current.startsWith(value);
  if (op === "suffix") return current.endsWith(value);
  return current.includes(value);
};

const classTokens = (el: Element): string[] => (el.getAttribute("class") || "").split(/\s+/).filter(Boolean);

const matchesCond = (el: Element, selector: Cond): boolean => {
  switch (selector.type) {
    case "tag":
      return el.tagName.toLowerCase() === selector.name.toLowerCase();
    case "id":
      return el.id === selector.value;
    case "class":
      return classTokens(el).includes(selector.name);
    case "class-prefix":
      return classTokens(el).some((token) => token.startsWith(selector.value));
    case "class-suffix":
      return classTokens(el).some((token) => token.endsWith(selector.value));
    case "text-contains":
      return (el.textContent || "").includes(selector.value);
    case "attr":
      return matchAttr(el, selector.name, selector.value);
    case "attr-prefix":
      return matchAttrOp(el, selector.name, selector.value, "prefix");
    case "attr-suffix":
      return matchAttrOp(el, selector.name, selector.value, "suffix");
    case "attr-contains":
      return matchAttrOp(el, selector.name, selector.value, "contains");
    case "attr-word": {
      const current = el.getAttribute(selector.name);
      if (typeof current !== "string") return false;
      return current.split(/\s+/).includes(selector.value);
    }
    case "attr-dash": {
      const current = el.getAttribute(selector.name);
      if (typeof current !== "string") return false;
      return current === selector.value || current.startsWith(`${selector.value}-`);
    }
    case "empty":
      return (el.childNodes?.length ?? el.children.length) === 0 && (el.textContent ?? "") === "";
    case "attr-count":
      return getAttrCount(el) === Math.max(0, Math.floor(selector.count));
    case "child-count":
      return el.children.length === Math.max(0, Math.floor(selector.count));
    case "true":
      return true;
    case "false":
      return false;
    case "pseudo":
      try {
        return el.matches(condToSelector(selector));
      } catch (_) {
        return false;
      }
    case "has": {
      const css = condToSelector(selector.cond);
      const candidates = css === "*" ? el.querySelectorAll("*") : el.querySelectorAll(css);
      return Array.from(candidates).some((node) => matchesCond(node as Element, selector.cond));
    }
    case "child":
      return Array.from(el.children).some((child) => matchesCond(child, selector.cond));
    case "not":
      return !matchesCond(el, selector.cond);
    case "and":
      return selector.conds.every((cond) => matchesCond(el, cond));
    case "or":
      return selector.conds.some((cond) => matchesCond(el, cond));
    case "is":
    case "where":
      return selector.conds.some((cond) => matchesCond(el, cond));
    default:
      return false;
  }
};

const describeStep = (step: RuleStep): string => {
  switch (step.type) {
    case "root":
      return "root()";
    case "select":
      return `select(${step.selector})`;
    case "children":
      return step.selector ? `children(${step.selector})` : "children()";
    case "shadow-root":
      return "shadowRoot()";
    case "next-sibling":
      return "nextSibling()";
    case "prev-sibling":
      return "prevSibling()";
    case "siblings":
      return "siblings()";
    case "parent":
      return step.levels && step.levels !== 1 ? `parent(${step.levels})` : "parent()";
    case "closest":
      return `closest(${step.selector})`;
    case "filter":
      return `filter(${step.selector})`;
    case "filter-attr-count":
      return `filterAttrCount(${step.count})`;
    case "filter-child-count":
      return `filterChildCount(${step.count})`;
    case "filter-attr-regex":
      return `filterAttrRegex(${step.name},/${step.pattern}/${step.flags ?? ""})`;
    case "filter-text-regex":
      return `filterTextRegex(/${step.pattern}/${step.flags ?? ""})`;
    case "filter-has-attr-regex":
      return `filterHasAttrRegex(${step.name},/${step.pattern}/${step.flags ?? ""})`;
    case "branch":
      return "branch()";
    case "trace":
      return step.label ? `trace(${step.label})` : "trace()";
    case "trace-shadow":
      return step.label ? `traceShadow(${step.label})` : "traceShadow()";
    case "assert-non-empty":
      return step.label ? `assertNonEmpty(${step.label})` : "assertNonEmpty()";
    case "first":
      return "first()";
    case "last":
      return "last()";
    case "nth":
      return `nth(${step.index})`;
    default:
      return "unknown";
  }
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

export const resolveSteps = (steps: RuleStep[], root: ParentNode = document, ruleName?: string): Element[] => {
  let current: ContextNode[] = [];
  let started = false;
  const debugEnabled = isDebugTraceEnabled();
  const traceSteps: string[] = [];
  const currentCount = () => (started ? current.length : 0);
  const logPrefix = ruleName ? `[algoblock][${ruleName}]` : "[algoblock]";
  const logTrace = (step: RuleStep) => {
    if (!debugEnabled) return;
    const payload = {
      rule: ruleName,
      step: describeStep(step),
      count: currentCount(),
      chain: traceSteps.join(" -> ")
    };
    console.log(`${logPrefix} trace`, payload);
  };
  const logShadow = (step: RuleStep) => {
    if (!debugEnabled) return;
    const elements = current
      .filter((node): node is Element => isElementNode(node))
      .slice(0, 5)
      .map((el) => {
        const wrapped = (el as any).wrappedJSObject as any | undefined;
        return {
          tag: el.tagName.toLowerCase(),
          id: el.id || null,
          class: (el as HTMLElement).className || null,
          hasOpenOrClosed: Boolean((el as any).openOrClosedShadowRoot),
          hasShadowRoot: Boolean((el as any).shadowRoot),
          hasWrapped: Boolean(wrapped),
          wrappedOpenOrClosed: Boolean(wrapped?.openOrClosedShadowRoot),
          wrappedShadowRoot: Boolean(wrapped?.shadowRoot)
        };
      });
    const payload = {
      rule: ruleName,
      step: describeStep(step),
      count: currentCount(),
      chain: traceSteps.join(" -> "),
      elements
    };
    console.log(`${logPrefix} traceShadow`, payload);
  };
  const logAssert = (step: RuleStep) => {
    if (!debugEnabled) return;
    if (currentCount() > 0) return;
    const payload = {
      rule: ruleName,
      step: describeStep(step),
      count: currentCount(),
      chain: traceSteps.join(" -> ")
    };
    console.error(`${logPrefix} assertNonEmpty failed`, payload);
    console.trace(`${logPrefix} assertNonEmpty trace`);
  };
  for (const step of steps) {
    if (step.type === "trace") {
      if (debugEnabled) {
        traceSteps.push(describeStep(step));
        logTrace(step);
      }
      continue;
    }
    if (step.type === "trace-shadow") {
      if (debugEnabled) {
        traceSteps.push(describeStep(step));
        logShadow(step);
      }
      continue;
    }
    if (step.type === "assert-non-empty") {
      if (debugEnabled) {
        traceSteps.push(describeStep(step));
        logAssert(step);
      }
      continue;
    }
    if (step.type === "root") {
      if (isDocumentLike(root)) {
        const rootEl = root.documentElement || root.body || root.head || null;
        current = rootEl ? [rootEl] : [];
      } else if (isShadowLike(root)) {
        current = [root];
      } else {
        current = "querySelectorAll" in (root as ParentNode) ? [root as Element] : [];
      }
      started = true;
    } else if (step.type === "select") {
      if (!started) {
        current = toArray(root.querySelectorAll(step.selector));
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
        for (const node of current) {
          const children = toArray(node.children);
          if (step.selector) {
            out.push(...children.filter((child) => child.matches(step.selector!)));
          } else {
            out.push(...children);
          }
        }
        current = out;
      }
    } else if (step.type === "shadow-root") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: ContextNode[] = [];
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const shadow = getShadowRoot(node);
          if (shadow) out.push(shadow);
        }
        current = dedupe(out);
      }
    } else if (step.type === "next-sibling") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const next = node.nextElementSibling;
          if (next) out.push(next);
        }
        current = out;
      }
    } else if (step.type === "prev-sibling") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const prev = node.previousElementSibling;
          if (prev) out.push(prev);
        }
        current = out;
      }
    } else if (step.type === "siblings") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const parent = node.parentElement;
          if (!parent) continue;
          const siblings = toArray(parent.children).filter((child) => child !== node);
          out.push(...siblings);
        }
        current = out;
      }
    } else if (step.type === "parent") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: Element[] = [];
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const parent = climbParent(node, step.levels ?? 1);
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
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const found = node.closest(step.selector);
          if (found) out.push(found);
        }
        current = out;
      }
    } else if (step.type === "filter") {
      if (!started) {
        current = [];
        started = true;
      } else {
        current = current.filter((node) => isElementNode(node) && node.matches(step.selector));
      }
    } else if (step.type === "filter-attr-count") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const target = Math.max(0, Math.floor(step.count));
        current = current.filter((node) => isElementNode(node) && getAttrCount(node) === target);
      }
    } else if (step.type === "filter-child-count") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const target = Math.max(0, Math.floor(step.count));
        current = current.filter((node) => isElementNode(node) && node.children.length === target);
      }
    } else if (step.type === "filter-attr-regex") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const regex = compileRegex(step.pattern, step.flags);
        if (!regex) {
          current = [];
        } else {
          current = current.filter((node) => {
            if (!isElementNode(node)) return false;
            const value = node.getAttribute(step.name);
            return typeof value === "string" && regex.test(value);
          });
        }
      }
    } else if (step.type === "filter-text-regex") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const regex = compileRegex(step.pattern, step.flags);
        if (!regex) {
          current = [];
        } else {
          current = current.filter((node) => {
            if (!isElementNode(node)) return false;
            const text = (node.textContent ?? "").trim();
            return regex.test(text);
          });
        }
      }
    } else if (step.type === "filter-has-attr-regex") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const regex = compileRegex(step.pattern, step.flags);
        if (!regex) {
          current = [];
        } else {
          current = current.filter((node) => {
            if (!isElementNode(node)) return false;
            const matches = node.querySelectorAll(`[${step.name}]`);
            return Array.from(matches).some((match) => {
              const value = match.getAttribute(step.name);
              return typeof value === "string" && regex.test(value);
            });
          });
        }
      }
    } else if (step.type === "branch") {
      if (!started) {
        current = [];
        started = true;
      } else {
        const out: ContextNode[] = [];
        for (const node of current) {
          if (!isElementNode(node)) continue;
          const targets = resolveSteps(step.steps, node, ruleName);
          if (targets.length && step.actions.length) {
            targets.forEach((target) => {
              applyActionListToElement(target, step.actions, ruleName);
            });
          }
          if (isElementAlive(node)) out.push(node);
        }
        current = out;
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
    if (debugEnabled) traceSteps.push(describeStep(step));
  }
  return dedupe(current).filter((node): node is Element => isElementNode(node));
};

const hideElements = (elements: Element[]) => {
  elements.forEach((el) => {
    try {
      if ("style" in el) (el as HTMLElement).style.setProperty("display", "none", "important");
    } catch (_) {}
  });
};


const retainChildrenElements = (elements: Element[], cond: Cond) => {
  elements.forEach((el) => {
    try {
      const children = Array.from((el as Element).children);
      const css = condToSelector(cond);
      const needsJs = condNeedsJs(cond);
      const keep = new Set<Element>();
      children.forEach((child) => {
        if (css !== "*" && !child.matches(css)) return;
        if (needsJs) {
          if (!matchesCond(child, cond)) return;
          keep.add(child);
          return;
        }
        if (css === "*" ? matchesCond(child, cond) : true) keep.add(child);
      });
      children.forEach((child) => {
        if (!keep.has(child)) child.remove();
      });
    } catch (_) {}
  });
};

const retainChildrenUntilElements = (elements: Element[], cond: Cond) => {
  elements.forEach((el) => {
    try {
      const children = Array.from((el as Element).children);
      const css = condToSelector(cond);
      const needsJs = condNeedsJs(cond);
      let matched = false;
      children.forEach((child) => {
        const cssMatch = css === "*" ? true : child.matches(css);
        const fullMatch = cssMatch && (!needsJs || matchesCond(child, cond));
        if (matched || fullMatch) {
          matched = true;
          child.remove();
          return;
        }
      });
    } catch (_) {}
  });
};

const removeChildrenElements = (elements: Element[], cond: Cond) => {
  elements.forEach((el) => {
    try {
      const children = Array.from((el as Element).children);
      const css = condToSelector(cond);
      const needsJs = condNeedsJs(cond);
      children.forEach((child) => {
        if (css !== "*" && !child.matches(css)) return;
        if (needsJs && !matchesCond(child, cond)) return;
        child.remove();
      });
    } catch (_) {}
  });
};

const removeChildrenUntilElements = (elements: Element[], cond: Cond) => {
  elements.forEach((el) => {
    try {
      const children = Array.from((el as Element).children);
      const css = condToSelector(cond);
      const needsJs = condNeedsJs(cond);
      const index = children.findIndex((child) => {
        if (css !== "*" && !child.matches(css)) return false;
        if (needsJs && !matchesCond(child, cond)) return false;
        return true;
      });
      if (index < 0) return;
      children.slice(0, index).forEach((child) => child.remove());
    } catch (_) {}
  });
};

const removeChildrenAfterElements = (elements: Element[], cond: Cond) => {
  elements.forEach((el) => {
    try {
      const children = Array.from((el as Element).children);
      const css = condToSelector(cond);
      const needsJs = condNeedsJs(cond);
      const index = children.findIndex((child) => {
        if (css !== "*" && !child.matches(css)) return false;
        if (needsJs && !matchesCond(child, cond)) return false;
        return true;
      });
      if (index < 0) return;
      children.slice(index + 1).forEach((child) => child.remove());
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

const isElementAlive = (el: Element) => {
  const anyEl = el as any;
  if (typeof anyEl.isConnected === "boolean") return anyEl.isConnected;
  if ("parentNode" in anyEl) return anyEl.parentNode !== null;
  return true;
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

function applyActionToElement(element: Element, action: RuleAction, ruleName?: string): boolean {
  if (action.type === "hide") {
    hideElements([element]);
    return true;
  }
  if (action.type === "remove") {
    removeElements([element]);
    return false;
  }
  if (action.type === "stop-media") {
    stopMediaElements([element]);
    return true;
  }
  if (action.type === "retain-children") {
    retainChildrenElements([element], action.cond);
    return true;
  }
  if (action.type === "retain-children-until") {
    retainChildrenUntilElements([element], action.cond);
    return true;
  }
  if (action.type === "remove-children") {
    removeChildrenElements([element], action.cond);
    return true;
  }
  if (action.type === "remove-children-until") {
    removeChildrenUntilElements([element], action.cond);
    return true;
  }
  if (action.type === "remove-children-after") {
    removeChildrenAfterElements([element], action.cond);
    return true;
  }
  if (action.type === "branch") {
    const targets = resolveSteps(action.steps, element, ruleName);
    if (targets.length && action.actions?.length) {
      targets.forEach((target) => {
        let alive = true;
        for (const next of action.actions) {
          if (!alive) break;
          alive = applyActionToElement(target, next, ruleName);
        }
      });
    }
    return isElementAlive(element);
  }
  if (action.type === "set-state") {
    setState(element, action.key, action.value);
    return true;
  }
  if (action.type === "when-state") {
    const current = getState(element, action.key);
    if (current !== action.equals) return true;
    let alive = true;
    if (action.actions?.length) {
      for (const next of action.actions) {
        if (!alive) break;
        alive = applyActionToElement(element, next, ruleName);
      }
    }
    if (alive && typeof action.set !== "undefined") setState(element, action.key, action.set);
    return alive;
  }
  return true;
}

export const applyRulesInRoot = (root: ParentNode, rules: Rule[]) => {
  for (const r of rules) {
    const hasStepActions = r.steps.some(
      (step) => step.type === "branch" && step.actions && step.actions.length
    );
    if (!r.actions.length && !hasStepActions) continue;
    const targets = resolveSteps(r.steps, root, r.name);
    if (!targets.length) continue;
    targets.forEach((el) => {
      let alive = true;
      for (const action of r.actions) {
        if (!alive) break;
        alive = applyActionToElement(el, action, r.name);
      }
    });
  }
};

export const applyRules = (rules: Rule[]) => applyRulesInRoot(document, rules);
