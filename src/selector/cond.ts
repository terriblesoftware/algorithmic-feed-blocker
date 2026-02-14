export type Cond =
  | { type: "tag"; name: string }
  | { type: "id"; value: string }
  | { type: "class"; name: string }
  | { type: "attr"; name: string; value?: string }
  | { type: "attr-prefix"; name: string; value: string }
  | { type: "attr-suffix"; name: string; value: string }
  | { type: "attr-contains"; name: string; value: string }
  | { type: "has"; cond: Cond }
  | { type: "child"; cond: Cond }
  | { type: "not"; cond: Cond }
  | { type: "and"; conds: Cond[] }
  | { type: "or"; conds: Cond[] };

const escapeAttrValue = (value: string) => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

const wrapIs = (selector: string) => `:is(${selector})`;

const flatten = (conds: Cond[], type: "and" | "or") =>
  conds.flatMap((cond) => (cond.type === type ? cond.conds : [cond]));

export const condToSelector = (selector: Cond): string => {
  switch (selector.type) {
    case "tag":
      return selector.name;
    case "id":
      return `#${selector.value}`;
    case "class":
      return `.${selector.name}`;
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
    default:
      return "*";
  }
};

export const cond = {
  tag: (name: string): Cond => ({ type: "tag", name }),
  id: (value: string): Cond => ({ type: "id", value }),
  className: (name: string): Cond => ({ type: "class", name }),
  attr: (name: string, value?: string): Cond => ({ type: "attr", name, value }),
  attrPrefix: (name: string, value: string): Cond => ({ type: "attr-prefix", name, value }),
  attrSuffix: (name: string, value: string): Cond => ({ type: "attr-suffix", name, value }),
  attrContains: (name: string, value: string): Cond => ({ type: "attr-contains", name, value }),
  has: (inner: Cond): Cond => ({ type: "has", cond: inner }),
  child: (inner: Cond): Cond => ({ type: "child", cond: inner }),
  not: (inner: Cond): Cond => ({ type: "not", cond: inner }),
  and: (...conds: Cond[]): Cond => ({ type: "and", conds }),
  or: (...conds: Cond[]): Cond => ({ type: "or", conds })
};
