import { condToSelector, Cond } from "./cond";
import type { RuleAction, RuleStep } from "./types";

export const steps = {
  root: (): RuleStep => ({ type: "root" }),
  select: (selector: Cond): RuleStep => ({ type: "select", selector: condToSelector(selector) }),
  children: (selector?: Cond): RuleStep => ({
    type: "children",
    selector: selector ? condToSelector(selector) : undefined
  }),
  shadowRoot: (): RuleStep => ({ type: "shadow-root" }),
  nextSibling: (): RuleStep => ({ type: "next-sibling" }),
  prevSibling: (): RuleStep => ({ type: "prev-sibling" }),
  siblings: (): RuleStep => ({ type: "siblings" }),
  parent: (levels = 1): RuleStep => ({ type: "parent", levels }),
  closest: (selector: Cond): RuleStep => ({ type: "closest", selector: condToSelector(selector) }),
  filter: (selector: Cond): RuleStep => ({ type: "filter", selector: condToSelector(selector) }),
  filterAttrCount: (count: number): RuleStep => ({ type: "filter-attr-count", count }),
  filterChildCount: (count: number): RuleStep => ({ type: "filter-child-count", count }),
  filterAttrRegex: (name: string, pattern: string, flags?: string): RuleStep => ({
    type: "filter-attr-regex",
    name,
    pattern,
    flags
  }),
  filterTextRegex: (pattern: string, flags?: string): RuleStep => ({
    type: "filter-text-regex",
    pattern,
    flags
  }),
  filterHasAttrRegex: (name: string, pattern: string, flags?: string): RuleStep => ({
    type: "filter-has-attr-regex",
    name,
    pattern,
    flags
  }),
  trace: (label?: string): RuleStep => ({ type: "trace", label }),
  traceShadow: (label?: string): RuleStep => ({ type: "trace-shadow", label }),
  assertNonEmpty: (label?: string): RuleStep => ({ type: "assert-non-empty", label }),
  first: (): RuleStep => ({ type: "first" }),
  last: (): RuleStep => ({ type: "last" }),
  nth: (index: number): RuleStep => ({ type: "nth", index })
};

export const actions = {
  hide: (): RuleAction => ({ type: "hide" }),
  remove: (): RuleAction => ({ type: "remove" }),
  stopMedia: (): RuleAction => ({ type: "stop-media" }),
  branch: (steps: RuleStep[], actionsList: RuleAction[]): RuleAction => ({
    type: "branch",
    steps,
    actions: actionsList
  }),
  retainChildren: (selector: Cond): RuleAction => ({
    type: "retain-children",
    cond: selector
  }),
  retainChildrenUntil: (selector: Cond): RuleAction => ({
    type: "retain-children-until",
    cond: selector
  }),
  removeChildren: (selector: Cond): RuleAction => ({
    type: "remove-children",
    cond: selector
  }),
  removeChildrenUntil: (selector: Cond): RuleAction => ({
    type: "remove-children-until",
    cond: selector
  }),
  removeChildrenAfter: (selector: Cond): RuleAction => ({
    type: "remove-children-after",
    cond: selector
  }),
  setState: (key: string, value: string): RuleAction => ({ type: "set-state", key, value }),
  whenState: (key: string, equals: string | null, actionsList?: RuleAction[], set?: string): RuleAction => ({
    type: "when-state",
    key,
    equals,
    actions: actionsList,
    set
  }),
  once: (key: string, action: RuleAction | RuleAction[], value = "done"): RuleAction => ({
    type: "when-state",
    key,
    equals: null,
    actions: Array.isArray(action) ? action : [action],
    set: value
  })
};
