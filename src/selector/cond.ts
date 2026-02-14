export type Cond =
  | { type: "tag"; name: string }
  | { type: "id"; value: string }
  | { type: "class"; name: string }
  | { type: "class-prefix"; value: string }
  | { type: "class-suffix"; value: string }
  | { type: "text-contains"; value: string }
  | { type: "attr"; name: string; value?: string }
  | { type: "attr-prefix"; name: string; value: string }
  | { type: "attr-suffix"; name: string; value: string }
  | { type: "attr-contains"; name: string; value: string }
  | { type: "empty" }
  | { type: "attr-word"; name: string; value: string }
  | { type: "attr-dash"; name: string; value: string }
  | { type: "attr-count"; count: number }
  | { type: "child-count"; count: number }
  | { type: "true" }
  | { type: "false" }
  | { type: "pseudo"; name: string; value?: string }
  | { type: "has"; cond: Cond }
  | { type: "child"; cond: Cond }
  | { type: "not"; cond: Cond }
  | { type: "and"; conds: Cond[] }
  | { type: "or"; conds: Cond[] }
  | { type: "is"; conds: Cond[] }
  | { type: "where"; conds: Cond[] };

const escapeAttrValue = (value: string) => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

const wrapIs = (selector: string) => `:is(${selector})`;

const flatten = (conds: Cond[], type: "and" | "or" | "is" | "where") =>
  conds.flatMap((cond) => (cond.type === type ? cond.conds : [cond]));

const requireConds = (conds: Cond[], name: string) => {
  if (!conds.length) {
    throw new Error(`cond.${name} requires at least one condition; use cond.true() or cond.false()`);
  }
};

export const condToSelector = (selector: Cond): string => {
  switch (selector.type) {
    case "tag":
      return selector.name;
    case "id":
      return `#${selector.value}`;
    case "class":
      return `.${selector.name}`;
    case "class-prefix":
    case "class-suffix":
      return "[class]";
    case "text-contains":
      return "*";
    case "attr":
      return typeof selector.value === "undefined"
        ? `[${selector.name}]`
        : `[${selector.name}="${escapeAttrValue(selector.value)}"]`;
    case "attr-prefix":
      return `[${selector.name}^="${escapeAttrValue(selector.value)}"]`;
    case "attr-suffix":
      return `[${selector.name}$="${escapeAttrValue(selector.value)}"]`;
    case "attr-contains":
      return `[${selector.name}*="${escapeAttrValue(selector.value)}"]`;
    case "empty":
      return ":empty";
    case "attr-word":
      return `[${selector.name}~="${escapeAttrValue(selector.value)}"]`;
    case "attr-dash":
      return `[${selector.name}|="${escapeAttrValue(selector.value)}"]`;
    case "attr-count":
    case "child-count":
      return "*";
    case "true":
      return "*";
    case "false":
      return ":not(*)";
    case "pseudo":
      return `:${selector.name}${selector.value ? `(${selector.value})` : ""}`;
    case "has":
      return `:has(${condToSelector(selector.cond)})`;
    case "child":
      return `:has(> ${condToSelector(selector.cond)})`;
    case "not":
      return `:not(${condToSelector(selector.cond)})`;
    case "and": {
      const conds = flatten(selector.conds, "and");
      if (!conds.length) return "*";
      if (conds.length === 1) return condToSelector(conds[0]);
      return conds.map((cond) => wrapIs(condToSelector(cond))).join("");
    }
    case "or": {
      const conds = flatten(selector.conds, "or");
      if (!conds.length) return "*";
      if (conds.length === 1) return condToSelector(conds[0]);
      return conds.map((cond) => wrapIs(condToSelector(cond))).join(", ");
    }
    case "is": {
      const conds = flatten(selector.conds, "is");
      if (!conds.length) return "*";
      if (conds.length === 1) return `:is(${condToSelector(conds[0])})`;
      return `:is(${conds.map((cond) => condToSelector(cond)).join(", ")})`;
    }
    case "where": {
      const conds = flatten(selector.conds, "where");
      if (!conds.length) return "*";
      if (conds.length === 1) return `:where(${condToSelector(conds[0])})`;
      return `:where(${conds.map((cond) => condToSelector(cond)).join(", ")})`;
    }
    default:
      return "*";
  }
};

export const cond = {
  tag: (name: string): Cond => ({ type: "tag", name }),
  id: (value: string): Cond => ({ type: "id", value }),
  className: (name: string): Cond => ({ type: "class", name }),
  classPrefix: (value: string): Cond => ({ type: "class-prefix", value }),
  classSuffix: (value: string): Cond => ({ type: "class-suffix", value }),
  textContains: (value: string): Cond => ({ type: "text-contains", value }),
  attr: (name: string, value?: string): Cond => ({ type: "attr", name, value }),
  attrPrefix: (name: string, value: string): Cond => ({ type: "attr-prefix", name, value }),
  attrSuffix: (name: string, value: string): Cond => ({ type: "attr-suffix", name, value }),
  attrContains: (name: string, value: string): Cond => ({ type: "attr-contains", name, value }),
  empty: (): Cond => ({ type: "empty" }),
  attrWord: (name: string, value: string): Cond => ({ type: "attr-word", name, value }),
  attrDash: (name: string, value: string): Cond => ({ type: "attr-dash", name, value }),
  attrCount: (count: number): Cond => ({ type: "attr-count", count }),
  childCount: (count: number): Cond => ({ type: "child-count", count }),
  true: (): Cond => ({ type: "true" }),
  false: (): Cond => ({ type: "false" }),
  pseudo: (name: string, value?: string): Cond => ({ type: "pseudo", name, value }),
  root: (): Cond => ({ type: "pseudo", name: "root" }),
  scope: (): Cond => ({ type: "pseudo", name: "scope" }),
  firstChild: (): Cond => ({ type: "pseudo", name: "first-child" }),
  lastChild: (): Cond => ({ type: "pseudo", name: "last-child" }),
  onlyChild: (): Cond => ({ type: "pseudo", name: "only-child" }),
  nthChild: (value: string): Cond => ({ type: "pseudo", name: "nth-child", value }),
  nthLastChild: (value: string): Cond => ({ type: "pseudo", name: "nth-last-child", value }),
  firstOfType: (): Cond => ({ type: "pseudo", name: "first-of-type" }),
  lastOfType: (): Cond => ({ type: "pseudo", name: "last-of-type" }),
  onlyOfType: (): Cond => ({ type: "pseudo", name: "only-of-type" }),
  nthOfType: (value: string): Cond => ({ type: "pseudo", name: "nth-of-type", value }),
  nthLastOfType: (value: string): Cond => ({ type: "pseudo", name: "nth-last-of-type", value }),
  checked: (): Cond => ({ type: "pseudo", name: "checked" }),
  disabled: (): Cond => ({ type: "pseudo", name: "disabled" }),
  enabled: (): Cond => ({ type: "pseudo", name: "enabled" }),
  required: (): Cond => ({ type: "pseudo", name: "required" }),
  optional: (): Cond => ({ type: "pseudo", name: "optional" }),
  readOnly: (): Cond => ({ type: "pseudo", name: "read-only" }),
  readWrite: (): Cond => ({ type: "pseudo", name: "read-write" }),
  placeholderShown: (): Cond => ({ type: "pseudo", name: "placeholder-shown" }),
  focus: (): Cond => ({ type: "pseudo", name: "focus" }),
  focusVisible: (): Cond => ({ type: "pseudo", name: "focus-visible" }),
  focusWithin: (): Cond => ({ type: "pseudo", name: "focus-within" }),
  hover: (): Cond => ({ type: "pseudo", name: "hover" }),
  active: (): Cond => ({ type: "pseudo", name: "active" }),
  target: (): Cond => ({ type: "pseudo", name: "target" }),
  link: (): Cond => ({ type: "pseudo", name: "link" }),
  visited: (): Cond => ({ type: "pseudo", name: "visited" }),
  lang: (value: string): Cond => ({ type: "pseudo", name: "lang", value }),
  has: (inner: Cond): Cond => ({ type: "has", cond: inner }),
  child: (inner: Cond): Cond => ({ type: "child", cond: inner }),
  not: (inner: Cond): Cond => ({ type: "not", cond: inner }),
  and: (...conds: Cond[]): Cond => {
    requireConds(conds, "and");
    return { type: "and", conds };
  },
  or: (...conds: Cond[]): Cond => {
    requireConds(conds, "or");
    return { type: "or", conds };
  },
  is: (...conds: Cond[]): Cond => {
    requireConds(conds, "is");
    return { type: "is", conds };
  },
  where: (...conds: Cond[]): Cond => {
    requireConds(conds, "where");
    return { type: "where", conds };
  }
};
