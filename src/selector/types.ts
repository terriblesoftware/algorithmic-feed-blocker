export type RuleStep =
  | { type: "root" }
  | { type: "select"; selector: string }
  | { type: "children"; selector?: string }
  | { type: "shadow-root" }
  | { type: "next-sibling" }
  | { type: "prev-sibling" }
  | { type: "siblings" }
  | { type: "parent"; levels?: number }
  | { type: "closest"; selector: string }
  | { type: "filter"; selector: string }
  | { type: "filter-attr-count"; count: number }
  | { type: "filter-child-count"; count: number }
  | { type: "filter-attr-regex"; name: string; pattern: string; flags?: string }
  | { type: "filter-text-regex"; pattern: string; flags?: string }
  | { type: "filter-has-attr-regex"; name: string; pattern: string; flags?: string }
  | { type: "branch"; steps: RuleStep[]; actions: RuleAction[] }
  | { type: "trace"; label?: string }
  | { type: "trace-shadow"; label?: string }
  | { type: "assert-non-empty"; label?: string }
  | { type: "first" }
  | { type: "last" }
  | { type: "nth"; index: number };

import type { Cond } from "./cond";

export type RuleAction =
  | { type: "hide" }
  | { type: "remove" }
  | { type: "stop-media" }
  | { type: "retain-children"; cond: Cond }
  | { type: "retain-children-until"; cond: Cond }
  | { type: "remove-children"; cond: Cond }
  | { type: "remove-children-until"; cond: Cond }
  | { type: "remove-children-after"; cond: Cond }
  | { type: "branch"; steps: RuleStep[]; actions: RuleAction[] }
  | { type: "set-state"; key: string; value: string }
  | { type: "when-state"; key: string; equals: string | null; actions?: RuleAction[]; set?: string };

export interface Rule {
  steps: RuleStep[];
  actions: RuleAction[];
  name?: string;
}

export const rule = (steps: RuleStep[], actions: RuleAction | RuleAction[], name?: string): Rule => ({
  steps,
  actions: Array.isArray(actions) ? actions : [actions],
  name
});
