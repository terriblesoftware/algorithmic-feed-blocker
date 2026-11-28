// Suggests a stable CSS selector for a picked element. Pure (works on a plain
// description of the element and its ancestors) so it can be unit-tested.

export type ElementInfo = {
  tag: string; // lowercase
  id: string;
  classes: string[];
  attrs: Record<string, string>;
  parent: ElementInfo | null;
};

// Attributes sites use for testing/accessibility: they change far less than layout.
const STRONG_ATTRS = ["data-testid", "data-e2e", "data-test", "data-test-id"];
const WEAK_ATTRS = ["aria-label", "role", "name", "itemprop"];

const quote = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

// Ids and classes with digits are usually generated or list positions.
const stableName = (v: string) => /^[A-Za-z_][\w-]*$/.test(v) && !/\d/.test(v);

// Classes that describe styling, not identity: framework scoping and utility classes.
const UTILITY =
  /^(style-scope|flex|grid|hidden|block|inline|contents|items-|justify-|self-|content-|place-|gap-|space-|[pm][xytrbl]?-|[wh]-|min-|max-|size-|text-|font-|leading-|tracking-|bg-|border|rounded|shadow|ring|outline|overflow|relative|absolute|fixed|sticky|static|inset-|z-|top-|left-|right-|bottom-|opacity-|cursor-|select-|pointer-|truncate|shrink|grow|basis-|order-|col-|row-|transition|duration-|ease-|transform|translate-|scale-|rotate-|visible|invisible|sr-only|whitespace-|break-|align-|underline|italic|uppercase|lowercase|capitalize)/;

// Generated class names often end in a readable component name: css-1x2y-DivNavTab.
const classSuffix = (c: string) => c.match(/-([A-Z][A-Za-z]{3,})$/)?.[1];

type Segment = { css: string; strong: boolean; plain: boolean };

export const segment = (el: ElementInfo): Segment => {
  if (el.id && stableName(el.id)) return { css: `#${el.id}`, strong: true, plain: false };
  const strongAttr = STRONG_ATTRS.find((a) => el.attrs[a]);
  if (strongAttr) return { css: `${el.tag}[${strongAttr}=${quote(el.attrs[strongAttr]!)}]`, strong: true, plain: false };
  // Custom elements (<ytd-rich-item-renderer>) are named components: stable on their own.
  if (el.tag.includes("-")) return { css: el.tag, strong: true, plain: false };
  const weakAttr = WEAK_ATTRS.find((a) => el.attrs[a] && el.attrs[a]!.length <= 60);
  if (weakAttr) return { css: `${el.tag}[${weakAttr}=${quote(el.attrs[weakAttr]!)}]`, strong: false, plain: false };
  const ancestorTags = new Set<string>();
  for (let a = el.parent; a; a = a.parent) ancestorTags.add(a.tag);
  const meaningful = el.classes.filter((c) => stableName(c) && !UTILITY.test(c) && !ancestorTags.has(c));
  const classes = [
    ...meaningful.map((c) => `.${c}`),
    ...el.classes.flatMap((c) => {
      const s = stableName(c) ? undefined : classSuffix(c);
      return s ? [`[class*=${quote(`-${s}`)}]`] : [];
    })
  ].slice(0, 2);
  return { css: el.tag + classes.join(""), strong: false, plain: classes.length === 0 };
};

// Walk up from the element, keeping meaningful ancestors, until a strong anchor.
export const suggest = (el: ElementInfo, maxAncestors = 3): string => {
  const own = segment(el);
  const parts = [own.css];
  if (own.strong) return own.css;
  let kept = 0;
  for (let a = el.parent; a && kept < maxAncestors; a = a.parent) {
    if (a.tag === "html" || a.tag === "body") break;
    const seg = segment(a);
    if (seg.plain) continue;
    parts.unshift(seg.css);
    kept += 1;
    if (seg.strong) break;
  }
  return parts.join(" ");
};
