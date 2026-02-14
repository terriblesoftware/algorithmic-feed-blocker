import { Cond, cond, condToSelector } from "./cond";
import { actions } from "./steps";
import { rule } from "./types";
import type { Rule, RuleAction, RuleStep } from "./types";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const classPrefixPattern = (value: string) => `(?:^|\\s)${escapeRegex(value)}\\S*(?:\\s|$)`;
const classSuffixPattern = (value: string) => `(?:^|\\s)\\S*${escapeRegex(value)}(?:\\s|$)`;
const textContainsPattern = (value: string) => escapeRegex(value);
const isClassPrefix = (selector?: Cond): selector is { type: "class-prefix"; value: string } =>
  !!selector && selector.type === "class-prefix";
const isClassSuffix = (selector?: Cond): selector is { type: "class-suffix"; value: string } =>
  !!selector && selector.type === "class-suffix";
const isTextContains = (selector?: Cond): selector is { type: "text-contains"; value: string } =>
  !!selector && selector.type === "text-contains";

export interface EntryBuilder {
  root(): ChainBuilder;
}

export interface ChainBuilder {
  select(selector: Cond): ChainBuilder;
  children(selector?: Cond): ChainBuilder;
  shadowRoot(): ChainBuilder;
  shadowPath(...hosts: Cond[]): ChainBuilder;
  trace(label?: string): ChainBuilder;
  traceShadow(label?: string): ChainBuilder;
  assertNonEmpty(label?: string): ChainBuilder;
  nextSibling(): ChainBuilder;
  prevSibling(): ChainBuilder;
  siblings(): ChainBuilder;
  parent(levels?: number): ChainBuilder;
  closest(selector: Cond): ChainBuilder;
  filter(selector: Cond): ChainBuilder;
  filterAttrCount(count: number): ChainBuilder;
  filterChildCount(count: number): ChainBuilder;
  where(spec: WhereSpec): ChainBuilder;
  whereAll(...conds: Cond[]): ChainBuilder;
  filterAttrRegex(name: string, pattern: string, flags?: string): ChainBuilder;
  filterTextRegex(pattern: string, flags?: string): ChainBuilder;
  filterHasAttrRegex(name: string, pattern: string, flags?: string): ChainBuilder;
  childrenWhere(spec: WhereSpec): ChainBuilder;
  childrenWhereAll(...conds: Cond[]): ChainBuilder;
  first(): ChainBuilder;
  last(): ChainBuilder;
  nth(index: number): ChainBuilder;
  hide(): ActionBuilder;
  remove(): TerminalBuilder;
  stopMedia(): ActionBuilder;
  branch(fn: (chain: ChainBuilder) => ActionChain): ChainBuilder;
  retainChildren(selector: Cond): ActionBuilder;
  retainChildrenUntil(selector: Cond): ActionBuilder;
  removeChildren(selector: Cond): ActionBuilder;
  removeChildrenUntil(selector: Cond): ActionBuilder;
  removeChildrenAfter(selector: Cond): ActionBuilder;
  setState(key: string, value: string): ActionBuilder;
  whenState(
    key: string,
    equals: string | null,
    fn: (chain: ActionBuilder) => ActionChain,
    set?: string
  ): ActionBuilder;
  once(key: string, fn: (chain: ActionBuilder) => ActionChain, value?: string): ActionBuilder;
  build(name?: string): Rule[];
}

export type WhereSpec = {
  cond?: Cond | Cond[];
  attrRegex?: { name: string; pattern: string; flags?: string };
  textRegex?: { pattern: string; flags?: string };
  hasAttrRegex?: { name: string; pattern: string; flags?: string };
};

export interface ActionBuilder {
  hide(): ActionBuilder;
  remove(): TerminalBuilder;
  stopMedia(): ActionBuilder;
  branch(fn: (chain: ChainBuilder) => ActionChain): ActionBuilder;
  retainChildren(selector: Cond): ActionBuilder;
  retainChildrenUntil(selector: Cond): ActionBuilder;
  removeChildren(selector: Cond): ActionBuilder;
  removeChildrenUntil(selector: Cond): ActionBuilder;
  removeChildrenAfter(selector: Cond): ActionBuilder;
  setState(key: string, value: string): ActionBuilder;
  whenState(
    key: string,
    equals: string | null,
    fn: (chain: ActionBuilder) => ActionChain,
    set?: string
  ): ActionBuilder;
  once(key: string, fn: (chain: ActionBuilder) => ActionChain, value?: string): ActionBuilder;
  build(name?: string): Rule[];
}

export interface TerminalBuilder {
  build(name?: string): Rule[];
}

export type ActionChain = ActionBuilder | TerminalBuilder;

class Builder implements EntryBuilder, ChainBuilder, ActionBuilder, TerminalBuilder {
  private readonly stepsList: RuleStep[];
  private readonly actionList: RuleAction[];
  private readonly terminated: boolean;
  private readonly mode: "chain" | "action";

  constructor(
    steps: RuleStep[] = [],
    actionsList: RuleAction[] = [],
    terminated = false,
    mode: "chain" | "action" = "chain"
  ) {
    this.stepsList = steps;
    this.actionList = actionsList;
    this.terminated = terminated;
    this.mode = mode;
  }

  private withStep(step: RuleStep) {
    if (this.terminated) return this;
    return new Builder([...this.stepsList, step], this.actionList, this.terminated, "chain");
  }

  private withAction(action: RuleAction) {
    if (this.terminated) return this;
    const isTerminal = action.type === "remove";
    return new Builder(this.stepsList, [...this.actionList, action], this.terminated || isTerminal, "action");
  }

  root(): ChainBuilder {
    return this.withStep({ type: "root" }) as ChainBuilder;
  }

  select(selector: Cond): ChainBuilder {
    if (isTextContains(selector)) {
      const next = this.withStep({ type: "select", selector: "*" }) as Builder;
      return next.filterTextRegex(textContainsPattern(selector.value));
    }
    if (isClassPrefix(selector)) {
      const next = this.withStep({ type: "select", selector: condToSelector(cond.attr("class")) }) as Builder;
      return next.filterAttrRegex("class", classPrefixPattern(selector.value));
    }
    if (isClassSuffix(selector)) {
      const next = this.withStep({ type: "select", selector: condToSelector(cond.attr("class")) }) as Builder;
      return next.filterAttrRegex("class", classSuffixPattern(selector.value));
    }
    return this.withStep({ type: "select", selector: condToSelector(selector) }) as ChainBuilder;
  }

  children(selector?: Cond): ChainBuilder {
    if (isTextContains(selector)) {
      const next = this.withStep({ type: "children" }) as Builder;
      return next.filterTextRegex(textContainsPattern(selector.value));
    }
    if (isClassPrefix(selector)) {
      const next = this.withStep({ type: "children" }) as Builder;
      return next.filterAttrRegex("class", classPrefixPattern(selector.value));
    }
    if (isClassSuffix(selector)) {
      const next = this.withStep({ type: "children" }) as Builder;
      return next.filterAttrRegex("class", classSuffixPattern(selector.value));
    }
    return this.withStep({
      type: "children",
      selector: selector ? condToSelector(selector) : undefined
    }) as ChainBuilder;
  }

  shadowRoot(): ChainBuilder {
    return this.withStep({ type: "shadow-root" }) as ChainBuilder;
  }

  shadowPath(...hosts: Cond[]): ChainBuilder {
    let next: ChainBuilder = this;
    for (const host of hosts) {
      next = (next as Builder).select(host).shadowRoot();
    }
    return next;
  }

  trace(label?: string): ChainBuilder {
    return this.withStep({ type: "trace", label }) as ChainBuilder;
  }

  traceShadow(label?: string): ChainBuilder {
    return this.withStep({ type: "trace-shadow", label }) as ChainBuilder;
  }

  assertNonEmpty(label?: string): ChainBuilder {
    return this.withStep({ type: "assert-non-empty", label }) as ChainBuilder;
  }

  nextSibling(): ChainBuilder {
    return this.withStep({ type: "next-sibling" }) as ChainBuilder;
  }

  prevSibling(): ChainBuilder {
    return this.withStep({ type: "prev-sibling" }) as ChainBuilder;
  }

  siblings(): ChainBuilder {
    return this.withStep({ type: "siblings" }) as ChainBuilder;
  }

  parent(levels = 1): ChainBuilder {
    return this.withStep({ type: "parent", levels }) as ChainBuilder;
  }

  closest(selector: Cond): ChainBuilder {
    if (isClassPrefix(selector)) {
      const next = this.withStep({ type: "closest", selector: condToSelector(cond.attr("class")) }) as Builder;
      return next.filterAttrRegex("class", classPrefixPattern(selector.value));
    }
    if (isClassSuffix(selector)) {
      const next = this.withStep({ type: "closest", selector: condToSelector(cond.attr("class")) }) as Builder;
      return next.filterAttrRegex("class", classSuffixPattern(selector.value));
    }
    return this.withStep({ type: "closest", selector: condToSelector(selector) }) as ChainBuilder;
  }

  filter(selector: Cond): ChainBuilder {
    if (isTextContains(selector)) {
      return this.filterTextRegex(textContainsPattern(selector.value));
    }
    if (isClassPrefix(selector)) {
      return this.filterAttrRegex("class", classPrefixPattern(selector.value));
    }
    if (isClassSuffix(selector)) {
      return this.filterAttrRegex("class", classSuffixPattern(selector.value));
    }
    return this.withStep({ type: "filter", selector: condToSelector(selector) }) as ChainBuilder;
  }

  filterAttrCount(count: number): ChainBuilder {
    return this.withStep({ type: "filter-attr-count", count }) as ChainBuilder;
  }

  filterChildCount(count: number): ChainBuilder {
    return this.withStep({ type: "filter-child-count", count }) as ChainBuilder;
  }

  where(spec: WhereSpec): ChainBuilder {
    let next: Builder = this;
    if (spec.cond) {
      if (Array.isArray(spec.cond) && spec.cond.length === 0) {
        return next as ChainBuilder;
      }
      const combined = Array.isArray(spec.cond) ? cond.and(...spec.cond) : spec.cond;
      next = next.withStep({ type: "filter", selector: condToSelector(combined) }) as Builder;
    }
    if (spec.attrRegex) {
      next = next.withStep({
        type: "filter-attr-regex",
        name: spec.attrRegex.name,
        pattern: spec.attrRegex.pattern,
        flags: spec.attrRegex.flags
      }) as Builder;
    }
    if (spec.textRegex) {
      next = next.withStep({
        type: "filter-text-regex",
        pattern: spec.textRegex.pattern,
        flags: spec.textRegex.flags
      }) as Builder;
    }
    if (spec.hasAttrRegex) {
      next = next.withStep({
        type: "filter-has-attr-regex",
        name: spec.hasAttrRegex.name,
        pattern: spec.hasAttrRegex.pattern,
        flags: spec.hasAttrRegex.flags
      }) as Builder;
    }
    return next as ChainBuilder;
  }

  whereAll(...conds: Cond[]): ChainBuilder {
    return this.where({ cond: cond.and(...conds) });
  }

  filterAttrRegex(name: string, pattern: string, flags?: string): ChainBuilder {
    return this.withStep({ type: "filter-attr-regex", name, pattern, flags }) as ChainBuilder;
  }

  filterTextRegex(pattern: string, flags?: string): ChainBuilder {
    return this.withStep({ type: "filter-text-regex", pattern, flags }) as ChainBuilder;
  }

  filterHasAttrRegex(name: string, pattern: string, flags?: string): ChainBuilder {
    return this.withStep({ type: "filter-has-attr-regex", name, pattern, flags }) as ChainBuilder;
  }

  childrenWhere(spec: WhereSpec): ChainBuilder {
    const next = this.children();
    return (next as Builder).where(spec);
  }

  childrenWhereAll(...conds: Cond[]): ChainBuilder {
    return this.childrenWhere({ cond: cond.and(...conds) });
  }

  first(): ChainBuilder {
    return this.withStep({ type: "first" }) as ChainBuilder;
  }

  last(): ChainBuilder {
    return this.withStep({ type: "last" }) as ChainBuilder;
  }

  nth(index: number): ChainBuilder {
    return this.withStep({ type: "nth", index }) as ChainBuilder;
  }

  hide(): ActionBuilder {
    return this.withAction(actions.hide()) as ActionBuilder;
  }

  remove(): TerminalBuilder {
    return this.withAction(actions.remove()) as TerminalBuilder;
  }

  stopMedia(): ActionBuilder {
    return this.withAction(actions.stopMedia()) as ActionBuilder;
  }

  branch(fn: (chain: ChainBuilder) => ActionChain): Builder {
    const branchBuilder = fn(new Builder([{ type: "root" }], [], false, "chain") as ChainBuilder) as Builder;
    if (this.mode === "action") {
      const action = actions.branch(branchBuilder.stepsList, branchBuilder.actionList);
      return this.withAction(action) as Builder;
    }
    return this.withStep({
      type: "branch",
      steps: branchBuilder.stepsList,
      actions: branchBuilder.actionList
    }) as Builder;
  }

  retainChildren(selector: Cond): ActionBuilder {
    return this.withAction(actions.retainChildren(selector)) as ActionBuilder;
  }

  retainChildrenUntil(selector: Cond): ActionBuilder {
    return this.withAction(actions.retainChildrenUntil(selector)) as ActionBuilder;
  }

  removeChildren(selector: Cond): ActionBuilder {
    return this.withAction(actions.removeChildren(selector)) as ActionBuilder;
  }

  removeChildrenUntil(selector: Cond): ActionBuilder {
    return this.withAction(actions.removeChildrenUntil(selector)) as ActionBuilder;
  }

  removeChildrenAfter(selector: Cond): ActionBuilder {
    return this.withAction(actions.removeChildrenAfter(selector)) as ActionBuilder;
  }

  setState(key: string, value: string): ActionBuilder {
    return this.withAction(actions.setState(key, value)) as ActionBuilder;
  }

  whenState(
    key: string,
    equals: string | null,
    fn: (chain: ActionBuilder) => ActionChain,
    set?: string
  ): ActionBuilder {
    const branchBuilder = fn(new Builder(this.stepsList, [], false, "action") as ActionBuilder) as Builder;
    const action = actions.whenState(key, equals, branchBuilder.actionList, set);
    return this.withAction(action) as ActionBuilder;
  }

  once(key: string, fn: (chain: ActionBuilder) => ActionChain, value = "done"): ActionBuilder {
    return this.whenState(key, null, fn, value);
  }

  build(name?: string): Rule[] {
    if (!this.actionList.length) {
      const hasBranchAction = this.stepsList.some(
        (step) => step.type === "branch" && step.actions && step.actions.length
      );
      if (!hasBranchAction) return [];
    }
    return [rule(this.stepsList, this.actionList, name)];
  }
}

export const monad = (): EntryBuilder => new Builder();
