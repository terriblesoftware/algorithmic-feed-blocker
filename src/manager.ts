// The manager page (options page): every site and rule, built-in or yours,
// viewable and editable as the same kind of data.
import { isPattern, isRule, isSite, matchPath, matchPatterns, siteFor, uncovered } from "./core.ts";
import { MIN_PIN, UNLOCK_MIN, checkPin, isLocked, makeLock, refuses, relock, unlockFor, unlockedUntil, watchUnlock } from "./lock.ts";
import { allRules, allSites, load, manifestHosts, save, watch } from "./settings.ts";
import { rules as builtinRules, sites as builtinSites } from "./sites.ts";
import { applyTheme, h, lockTip, nestRules, numberField, replace, ruleOn, ruleOptions, segmented, setLockedTip, siteOn, switchRow, validSelector } from "./ui/dom.ts";
import type { Child } from "./ui/dom.ts";
import type { Lock, Rule, Settings, Site, Target } from "./types.ts";

type Route =
  | { page: "site"; id: string }
  | { page: "site-form"; id: string | undefined; host: string }
  | { page: "general" }
  | { page: "io" }
  | { page: "help"; anchor: string };

type Draft = { rule: Rule; isNew: boolean; error: string };
type State = { s: Settings; route: Route; draft: Draft | null; granted: Record<string, boolean>; notice: string };

let state: State;

const SOURCE = "https://github.com/terriblesoftware/algorithmic-feed-blocker";
const VERSION = browser.runtime.getManifest().version;

// ---------- routing ----------

const parseRoute = (hash: string): Route => {
  const [path = "", query = ""] = hash.replace(/^#/, "").split("?");
  const [page, arg = ""] = path.split("/");
  const params = new URLSearchParams(query);
  if (page === "site" && arg) return { page: "site", id: arg };
  if (page === "add-site") return { page: "site-form", id: undefined, host: params.get("host") ?? "" };
  if (page === "edit-site" && arg) return { page: "site-form", id: arg, host: "" };
  if (page === "general") return { page: "general" };
  if (page === "io") return { page: "io" };
  if (page === "help") return { page: "help", anchor: arg };
  return { page: "site", id: builtinSites[0]!.id };
};

const go = (hash: string) => {
  location.hash = hash;
};

// ---------- state changes ----------

const render = () => {
  applyTheme(state.s);
  replace(document.getElementById("app")!, nav(), h("main", { className: "content", id: "content" }, ...page()));
};

const commit = (patch: Partial<Settings>, ui: Partial<State>) => {
  state = { ...state, ...ui, s: { ...state.s, ...patch } };
  render();
  if (Object.keys(patch).length) void save(patch);
};

// Runs `act` unless the lock refuses `patch`. The controls for such changes are disabled while
// locked, so this is a backstop (for flows with side effects, check before acting).
const guarded = (patch: Partial<Settings>, act: () => void) => {
  if (refuses(state.s, { ...state.s, ...patch })) return render();
  act();
};

// Whether the lock keeps switch `id` from going from `on` to the other way.
const lockedSwitch = (id: string, on: boolean) => refuses(state.s, { ...state.s, toggles: { ...state.s.toggles, [id]: !on } });

// A button that's disabled, with the lock tip, while the settings are locked.
const lockable = (button: HTMLButtonElement, place: "above" | "above-start" = "above", tip?: string) => {
  const locked = isLocked(state.s);
  button.disabled ||= locked;
  return lockTip(button, locked, place, tip);
};
setLockedTip("Settings are locked. Unlock them in General.");

const update = (patch: Partial<Settings>, ui: Partial<State> = {}) => guarded(patch, () => commit(patch, ui));

const toggle = (id: string, on: boolean) => update({ toggles: { ...state.s.toggles, [id]: on } });

const refreshGranted = async () => {
  const granted: Record<string, boolean> = {};
  for (const site of allSites(state.s)) {
    const origins = needsAccess(site.hosts);
    if (origins.length) granted[site.id] = await browser.permissions.contains({ origins });
  }
  state = { ...state, granted };
  render();
};

const siteIds = () => allSites(state.s).map((s) => s.id);
const builtin = (id: string) => builtinRules.find((r) => r.id === id);
const newId = (siteId: string) => `${siteId}.${Date.now().toString(36)}`;

// ---------- nav ----------

const nav = () => {
  const r = state.route;
  const link = (hash: string, label: Child, current: boolean, extra = "") =>
    h("a", { href: `#${hash}`, className: `nav-link ${extra}`, ariaCurrent: current ? "page" : null }, label);
  return h(
    "nav",
    { className: "side", ariaLabel: "Settings sections" },
    h("div", { className: "brand" }, "Algorithmic Feed Blocker"),
    h("h2", {}, "Sites"),
    ...allSites(state.s).map((site) =>
      link(
        `site/${site.id}`,
        h("span", {}, site.name, !siteOn(site.id, state.s) && h("span", { className: "muted" }, " · off")),
        r.page === "site" && r.id === site.id
      )
    ),
    link("add-site", "+ Add site", r.page === "site-form" && !r.id, "add"),
    h("h2", {}, "Settings"),
    link("general", "General", r.page === "general"),
    link("io", "Import / Export", r.page === "io"),
    link("help", "Help", r.page === "help"),
    h("a", { className: "nav-link source", href: SOURCE, target: "_blank", rel: "noopener" }, "Source code ↗"),
    h("a", { className: "nav-link version", href: "#help/about" }, `Version ${VERSION}`)
  );
};

const page = (): Child[] => {
  const r = state.route;
  if (r.page === "site") {
    const site = allSites(state.s).find((s) => s.id === r.id);
    return site ? sitePage(site) : [h("p", {}, "This site no longer exists.")];
  }
  if (r.page === "site-form") return siteForm(r.id, r.host);
  if (r.page === "general") return generalPage();
  if (r.page === "io") return ioPage();
  return helpPage();
};

const helpLink = (anchor: string, label = "?") =>
  h("a", { className: label === "?" ? "help-link" : "", href: `#help/${anchor}`, title: "Help", ariaLabel: `Help: ${anchor}` }, label);

// ---------- site page ----------

const isUserSite = (id: string) => !builtinSites.some((s) => s.id === id);

const sitePage = (site: Site): Child[] => {
  const s = state.s;
  const on = siteOn(site.id, s);
  const user = isUserSite(site.id);
  const rules = allRules(s).filter((r) => r.site === site.id);
  const draft = state.draft;
  return [
    h(
      "header",
      { className: "page-header" },
      h(
        "div",
        {},
        h("h1", {}, site.name, " ", !user && state.s.siteOverrides[site.id] && h("span", { className: "badge modified" }, "Modified")),
        h("p", { className: "hint" }, site.hosts.join(", "), !!site.exclude?.length && ` · except ${site.exclude.join(", ")}`)
      ),
      h(
        "div",
        { className: "actions" },
        lockable(h("button", { className: "secondary", textContent: "Edit site", onclick: () => go(`edit-site/${site.id}`) })),
        user && lockable(h("button", { className: "secondary danger", textContent: "Delete site", onclick: () => deleteSite(site) }))
      )
    ),
    site.note && h("p", { className: "note" }, site.note),
    state.s.lock &&
      !unlockedUntil() &&
      h("p", { className: "note" }, "Settings are locked, so anything that would unblock something is disabled. You can still switch things on and add rules. ", h("a", { href: "#general" }, "Unlock")),
    state.granted[site.id] === false &&
      h(
        "div",
        { className: "callout" },
        "Firefox hasn't allowed the extension to access some of these addresses, so nothing is blocked there yet. ",
        h("button", {
          textContent: "Allow access",
          onclick: () => void browser.permissions.request({ origins: needsAccess(site.hosts) }).then(refreshGranted)
        })
      ),
    h("div", { className: "master" }, switchRow(`site-${site.id}`, `Blocking on ${site.name}`, undefined, on, (v) => toggle(site.id, v), false, lockedSwitch(site.id, on))),
    h(
      "div",
      { className: on ? "rules" : "rules off" },
      rules.length === 0 &&
        !draft &&
        h(
          "p",
          { className: "hint empty-rules" },
          "No rules yet. Open this site in a tab (reload tabs that were already open), then press ",
          h("strong", {}, "Pick on page"),
          " and click what you want to hide, or add a rule by hand."
        ),
      ...nestRules(rules, (r, children) =>
        h(
          "div",
          { className: "rule" },
          h(
            "div",
            { className: "rule-head" },
            switchRow(`rule-${r.id}`, r.label ?? r.id, r.hint, ruleOn(r, s), (v) => toggle(r.id, v), !on, lockedSwitch(r.id, ruleOn(r, s))),
            badge(r),
            (draft && !draft.isNew && draft.rule.id === r.id ? (b: HTMLButtonElement) => b : lockable)(
              h("button", {
                id: `edit-${r.id}`,
                className: "secondary small",
                textContent: draft && !draft.isNew && draft.rule.id === r.id ? "Close" : "Edit",
                ariaExpanded: String(!!draft && !draft.isNew && draft.rule.id === r.id),
                onclick: () => update({}, { draft: draft && !draft.isNew && draft.rule.id === r.id ? null : { rule: clone(r), isNew: false, error: "" } })
              })
            )
          ),
          ruleOn(r, s) && ruleOptions(r, s, update, isLocked(s)),
          draft && !draft.isNew && draft.rule.id === r.id && editor(site, draft),
          ruleOn(r, s) && children.length > 0 && h("div", { className: "nested" }, ...children)
        )
      ),
      draft?.isNew && draft.rule.site === site.id
        ? editor(site, draft)
        : h(
            "div",
            { className: "actions add-row" },
            h("button", {
              id: "add-rule",
              className: "secondary",
              textContent: "+ Add rule",
              onclick: () =>
                update({}, { draft: { rule: { id: newId(site.id), site: site.id, label: "", paths: ["*"], targets: [{ css: "" }] }, isNew: true, error: "" } })
            }),
            h("button", { id: "pick", className: "secondary", textContent: "Pick on page", title: "Click an element on your open tab to make a rule for it", onclick: () => void pickOnPage(site) }),
            state.notice && h("span", { className: "hint", role: "status" }, state.notice)
          )
    )
  ];
};

// Switches to an open tab of the site and starts the element picker there.
const pickOnPage = async (site: Site) => {
  const tab = (await openTabs(site))[0];
  if (!tab) return update({}, { notice: `Open ${site.name} in a tab first.` });
  try {
    await browser.tabs.sendMessage(tab.id!, { type: "pick" });
    await browser.tabs.update(tab.id!, { active: true });
    if (tab.windowId !== undefined) await browser.windows.update(tab.windowId, { focused: true });
  } catch {
    update({}, { notice: `Reload your ${site.name} tab first.` });
  }
};

const openTabs = async (site: Site): Promise<{ id?: number; windowId?: number }[]> => {
  try {
    return (await browser.tabs.query({ url: matchPatterns(site.hosts) })).filter((t) => t.id !== undefined);
  } catch {
    return [];
  }
};

// Page patterns are separated by spaces, commas or new lines.
const parsePaths = (v: string): string[] => v.split(/[\s,]+/).filter(Boolean);

const badge = (r: Rule): Child => {
  if (!builtin(r.id)) return h("span", { className: "badge yours" }, "Yours");
  if (state.s.overrides[r.id]) return h("span", { className: "badge modified" }, "Modified");
  return false;
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// ---------- rule editor ----------

// Editor inputs write straight into the draft (no re-render while typing);
// only structural changes (add/remove selector) re-render.
// Whether each target's "More options" is open, so a re-render doesn't fold or unfold it.
const optionsOpen = new WeakMap<Target, boolean>();

const editor = (site: Site, draft: Draft): HTMLElement => {
  const r = draft.rule;
  const base = builtin(r.id);
  const field = (label: Child, input: HTMLElement, hint?: string) =>
    h("label", { className: "field" }, h("span", { className: "field-label" }, label), input, hint && h("span", { className: "hint" }, hint));
  const input = (id: string, value: string, set: (v: string) => void, props: Partial<HTMLInputElement> = {}) =>
    h("input", { id, value, oninput: (e) => set((e.target as HTMLInputElement).value), ...props });

  const targetRow = (t: Target, i: number) => {
    const status = h("span", { id: `count-${i}`, className: "hint count" });
    // Optional fields write into the target, or delete themselves when cleared.
    const set = <K extends keyof Target>(key: K, value: Target[K] | undefined) => {
      if (value === undefined) delete t[key];
      else t[key] = value;
      scheduleCount(site);
    };
    const text = (key: "text" | "notText" | "shadow", label: string, hint: string) =>
      field(label, input(`t${i}-${key}`, t[key] ?? "", (v) => set(key, v || undefined)), hint);
    const check = (id: string, label: string, checked: boolean, onChange: (on: boolean) => void) =>
      h("label", { className: "check" }, h("input", { id: `t${i}-${id}`, type: "checkbox", checked, onchange: (e) => onChange((e.target as HTMLInputElement).checked) }), label);
    const up = (v: string) => {
      const n = Number(v);
      set("up", Number.isInteger(n) && n >= 1 && n <= 10 ? n : undefined);
    };
    const pages = (v: string) => {
      const paths = parsePaths(v);
      set("paths", paths.length ? paths : undefined);
    };

    return h(
      "div",
      { className: "target" },
      h(
        "div",
        { className: "target-main" },
        input(`t${i}-css`, t.css, (v) => {
          t.css = v;
          scheduleCount(site);
        }, { className: "mono", placeholder: "CSS selector, e.g. #related or [aria-label=\"Shorts\"]", ariaLabel: `Selector ${i + 1}` }),
        r.targets.length > 1 &&
          h("button", { className: "secondary small", textContent: "Remove", ariaLabel: `Remove selector ${i + 1}`, onclick: () => { r.targets.splice(i, 1); render(); } })
      ),
      status,
      h(
        "details",
        {
          open: optionsOpen.get(t) ?? !!(t.text || t.notText || t.shadow || t.andAfter || t.up || t.action || t.paths),
          ontoggle: (e) => void optionsOpen.set(t, (e.target as HTMLDetailsElement).open)
        },
        h("summary", {}, "More options ", helpLink("options")),
        // In the order they apply: where to look, which matches to keep, what to hide, and how.
        h(
          "div",
          { className: "options" },
          text("shadow", "Inside the shadow root of", "Selector of the element hosting it"),
          field("Pages for this selector", input(`t${i}-paths`, t.paths?.join(" ") ?? "", pages, { className: "mono", placeholder: "Same as the rule" }), "* keeps it hidden while the site switches pages"),
          text("text", "Only if its text contains", "Case-sensitive"),
          text("notText", "Skip if its text contains", "Case-sensitive"),
          field("Go up to a parent", input(`t${i}-up`, t.up ? String(t.up) : "", up, { type: "number", min: "0", max: "10", placeholder: "0" }), "1 hides its parent, 2 its grandparent"),
          h(
            "div",
            { className: "field" },
            check("andAfter", "Also hide everything after it", !!t.andAfter, (on) => set("andAfter", on || undefined)),
            check("remove", "Remove from the page instead of hiding", t.action === "remove", (on) => set("action", on ? "remove" : undefined))
          )
        )
      )
    );
  };

  const form = h(
    "form",
    {
      className: "editor",
      onsubmit: (e) => {
        e.preventDefault();
        saveDraft(site);
      }
    },
    field("Name", input("rule-label", r.label ?? "", (v) => (r.label = v), { placeholder: "e.g. Trending sidebar" })),
    field("Description", input("rule-hint", r.hint ?? "", (v) => (r.hint = v), { placeholder: "Optional, shown under the name" })),
    field(
      h("span", {}, "Pages ", helpLink("pages")),
      h("textarea", {
        id: "rule-paths",
        className: "mono short",
        value: r.paths.join("\n"),
        oninput: (e) => {
          r.paths = parsePaths((e.target as HTMLTextAreaElement).value);
          scheduleCount(site);
        }
      }),
      "One per line: / is the start page, /watch/** a section, * every page"
    ),
    h("div", { className: "field-label" }, "Hide elements matching ", helpLink("selectors")),
    h("p", { className: "hint" }, "One CSS selector per row. The count under each one is live from your open tab."),
    ...r.targets.map(targetRow),
    h("button", { type: "button", className: "link", textContent: "+ Add selector", onclick: () => { r.targets.push({ css: "" }); render(); } }),
    h(
      "label",
      { className: "check" },
      h("input", { id: "rule-mute", type: "checkbox", checked: !!r.mute, onchange: (e) => ((e.target as HTMLInputElement).checked ? (r.mute = true) : delete r.mute) }),
      "Mute videos and audio on these pages"
    ),
    field("Notice text", input("rule-message", r.message ?? "", (v) => (r.message = v), { placeholder: "Optional, e.g. Feed blocked." }), "Shown at the top of these pages when “Show a notice” is on in General"),
    draft.error && h("p", { className: "error", role: "alert" }, draft.error),
    h(
      "div",
      { className: "actions" },
      h("button", { type: "submit", textContent: "Save" }),
      h("button", { type: "button", className: "secondary", textContent: "Cancel", onclick: () => update({}, { draft: null }) }),
      h("span", { className: "spacer" }),
      !draft.isNew && h("button", { type: "button", className: "secondary", textContent: "Duplicate", onclick: () => duplicate(r) }),
      !draft.isNew && base && state.s.overrides[r.id] && h("button", { type: "button", className: "secondary", textContent: "Reset to default", onclick: () => resetRule(r.id) }),
      !draft.isNew && !base && h("button", { type: "button", className: "secondary danger", textContent: "Delete", onclick: () => deleteRule(r) })
    )
  );
  scheduleCount(site);
  return form;
};

// Strip empty optional fields so stored rules stay minimal and valid.
const cleanRule = (r: Rule): Rule => {
  const out: Rule = { id: r.id, site: r.site, paths: r.paths, targets: [] };
  if (r.label?.trim()) out.label = r.label.trim();
  if (r.hint?.trim()) out.hint = r.hint.trim();
  if (r.mute) out.mute = true;
  if (r.message?.trim()) out.message = r.message.trim();
  if (r.defaultOff) out.defaultOff = true;
  out.targets = r.targets
    .filter((t) => t.css.trim())
    .map((t) => {
      const c: Target = { css: t.css.trim() };
      if (t.text) c.text = t.text;
      if (t.notText) c.notText = t.notText;
      if (t.shadow?.trim()) c.shadow = t.shadow.trim();
      if (t.andAfter) c.andAfter = true;
      if (t.up) c.up = t.up;
      if (t.action === "remove") c.action = "remove";
      if (t.paths?.length) c.paths = t.paths;
      return c;
    });
  return out;
};

const withoutSpecial = (r: Rule): Rule => {
  const { special: _, ...rest } = r;
  return rest;
};

const saveDraft = (site: Site) => {
  const draft = state.draft!;
  const rule = cleanRule(draft.rule);
  const fail = (error: string) => update({}, { draft: { ...draft, error } });
  if (!rule.paths.length) return fail("Add at least one page pattern, or * for every page.");
  const badPath = [...rule.paths, ...rule.targets.flatMap((t) => t.paths ?? [])].find((x) => !isPattern(x));
  if (badPath !== undefined) return fail(`“${badPath}” isn't a page pattern. Use * or start with /, like /watch/**.`);
  if (!rule.targets.length && !builtin(rule.id)?.special) return fail("Add at least one selector.");
  const bad = rule.targets.flatMap((t) => [t.css, ...(t.shadow ? [t.shadow] : [])]).find((sel) => !validSelector(sel));
  if (bad !== undefined) return fail(`“${bad}” isn't a valid CSS selector.`);
  if (!isRule(rule, siteIds())) return fail("This rule isn't valid.");
  if (!rule.label) rule.label = rule.targets[0]?.css ?? site.name;

  const base = builtin(rule.id);
  if (base) {
    const original = cleanRule(withoutSpecial(base));
    const overrides = { ...state.s.overrides };
    if (JSON.stringify(original) === JSON.stringify(rule)) delete overrides[rule.id];
    else overrides[rule.id] = rule;
    update({ overrides }, { draft: null });
  } else {
    const custom = state.s.custom.some((r) => r.id === rule.id)
      ? state.s.custom.map((r) => (r.id === rule.id ? rule : r))
      : [...state.s.custom, rule];
    update({ custom }, { draft: null });
  }
};

const duplicate = (r: Rule) => {
  const copy = clone(withoutSpecial(r));
  delete copy.defaultOff;
  update({}, { draft: { rule: { ...copy, id: newId(r.site), label: `Copy of ${r.label ?? r.id}` }, isNew: true, error: "" } });
};

const resetRule = (id: string) => {
  const overrides = { ...state.s.overrides };
  delete overrides[id];
  update({ overrides }, { draft: null });
};

const deleteRule = (r: Rule) => {
  if (!confirm(`Delete the rule “${r.label ?? r.id}”?`)) return;
  update({ custom: state.s.custom.filter((x) => x.id !== r.id) }, { draft: null });
};

// ---------- live match counts ----------

let countTimer = 0;
const scheduleCount = (site: Site) => {
  clearTimeout(countTimer);
  countTimer = window.setTimeout(() => void countMatches(site), 250);
};

const countMatches = async (site: Site) => {
  const rule = state.draft?.rule;
  const targets = rule?.targets ?? [];
  const label = (i: number, text: string, kind = "") => {
    const el = document.getElementById(`count-${i}`);
    if (el) {
      el.textContent = text;
      el.className = `hint count ${kind}`;
    }
  };
  const valid = targets.map((t) => !!t.css.trim() && validSelector(t.css) && (!t.shadow || validSelector(t.shadow)));
  targets.forEach((t, i) => t.css.trim() && !valid[i] && label(i, "Not a valid CSS selector", "bad"));
  const each = (text: string) => targets.forEach((_, i) => valid[i] && label(i, text));
  const tab = (await openTabs(site))[0];
  if (!tab) return each(`Open ${site.name} in a tab to see what this matches`);
  try {
    const sent = targets.map((t, i) => (valid[i] ? t : { css: ":not(*)" }));
    const { path, counts } = (await browser.tabs.sendMessage(tab.id!, { type: "count", targets: sent })) as { path: string; counts: number[] };
    const offPage = (t: Target) => !(t.paths ?? rule?.paths ?? []).some((g) => matchPath(g, path));
    counts.forEach((n, i) => {
      const t = targets[i]!;
      if (!valid[i]) return;
      const where = `on your open tab (${path})`;
      label(i, `Matches ${n} element${n === 1 ? "" : "s"} ${where}${offPage(t) ? " · not one of this rule's pages" : ""}`, n ? "ok" : "");
    });
  } catch {
    each(`Reload your ${site.name} tab to see what this matches`);
  }
};

// ---------- sites ----------

const hostOf = (input: string): string => {
  const v = input.trim().toLowerCase();
  if (!v) return "";
  try {
    return v.includes("://") ? new URL(v).hostname : v.replace(/\/.*$/, "");
  } catch {
    return v;
  }
};

const slug = (v: string) => v.replace(/^\*\./, "").replace(/^www\./, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";

const lines = (v: string) => [...new Set(v.split(/[\s,]+/).map(hostOf).filter(Boolean))];

// Addresses outside the manifest's need Firefox's permission (built-in ones don't).
const needsAccess = (hosts: string[]) => matchPatterns(uncovered(hosts, manifestHosts()));

// One form for adding a site and editing any site, built-in or yours.
const siteForm = (editId: string | undefined, prefillHost: string): Child[] => {
  const existing = editId ? allSites(state.s).find((s) => s.id === editId) : undefined;
  const base = editId ? builtinSites.find((s) => s.id === editId) : undefined;
  const prefill = hostOf(prefillHost);
  const name = h("input", { id: "site-name", value: existing?.name ?? prefill.replace(/^www\./, ""), placeholder: "e.g. Hacker News" });
  const hosts = h("textarea", {
    id: "site-hosts",
    className: "mono short",
    value: existing?.hosts.join("\n") ?? (prefill ? prefill.replace(/^www\./, "*.") : ""),
    placeholder: "news.ycombinator.com"
  });
  const exclude = h("textarea", { id: "site-exclude", className: "mono short", value: existing?.exclude?.join("\n") ?? "", placeholder: "Optional, e.g. old.reddit.com" });
  const error = h("p", { className: "error", role: "alert" });

  const submit = (e: Event) => {
    e.preventDefault();
    // Everything up to permissions.request must be synchronous: Firefox only
    // shows the prompt while handling the click.
    const list = lines(hosts.value);
    const except = lines(exclude.value);
    const id = existing?.id ?? uniqueId(slug(list[0] ?? name.value));
    const site: Site = { id, name: name.value.trim() || list[0] || id, hosts: list, ...(except.length ? { exclude: except } : {}) };
    const others = allSites(state.s).filter((x) => x.id !== id);
    const clash = list.map((x) => [x, siteFor(others, x.replace(/^\*\./, ""))] as const).find(([, other]) => other);
    if (!list.length) return void (error.textContent = "Add at least one address.");
    if (clash) return void (error.textContent = `${clash[1]!.name} already covers ${clash[0]}. Add rules on its page instead, or remove the address there.`);
    if (!isSite(site)) return void (error.textContent = "Addresses look like example.com or *.example.com (for all subdomains).");
    const origins = needsAccess(list);
    void (origins.length ? browser.permissions.request({ origins }) : Promise.resolve(true)).then((granted) => {
      const dropped = existing ? needsAccess(existing.hosts).filter((o) => !origins.includes(o)) : [];
      let patch: Partial<Settings>;
      if (base) {
        const siteOverrides = { ...state.s.siteOverrides };
        const { note: _, ...plain } = base;
        if (JSON.stringify(plain) === JSON.stringify(site)) delete siteOverrides[id];
        else siteOverrides[id] = site;
        patch = { siteOverrides };
      } else {
        patch = { sites: existing ? state.s.sites.map((s) => (s.id === id ? site : s)) : [...state.s.sites, site] };
      }
      guarded(patch, () => {
        if (dropped.length) void browser.permissions.remove({ origins: dropped });
        update(patch, { granted: { ...state.granted, [id]: granted } });
        go(`site/${id}`);
      });
    });
  };

  const resetSite = () => {
    if (!base || !existing) return;
    const dropped = needsAccess(existing.hosts);
    const siteOverrides = { ...state.s.siteOverrides };
    delete siteOverrides[base.id];
    guarded({ siteOverrides }, () => {
      if (dropped.length) void browser.permissions.remove({ origins: dropped });
      update({ siteOverrides });
      go(`site/${base.id}`);
    });
  };

  const field = (label: Child, input: HTMLElement, hint: string) =>
    h("label", { className: "field" }, h("span", { className: "field-label" }, label), input, h("span", { className: "hint" }, hint));

  return [
    h("header", { className: "page-header" }, h("h1", {}, existing ? `Edit ${existing.name}` : "Add a site")),
    h(
      "form",
      { className: "editor", onsubmit: submit },
      h("label", { className: "field" }, h("span", { className: "field-label" }, "Name"), name),
      field(h("span", {}, "Addresses ", helpLink("sites")), hosts, "One per line. *.example.com includes example.com and all its subdomains."),
      field("Except these addresses", exclude, "Optional. Addresses above that the site shouldn't apply to, e.g. old.reddit.com when the site has *.reddit.com."),
      error,
      h("p", { className: "hint" }, "For addresses the extension can't access yet, Firefox asks for your permission. It only reads pages to hide things."),
      h(
        "div",
        { className: "actions" },
        h("button", { type: "submit", textContent: existing ? "Save site" : "Add site" }),
        h("button", { type: "button", className: "secondary", textContent: "Cancel", onclick: () => go(`site/${existing?.id ?? builtinSites[0]!.id}`) }),
        h("span", { className: "spacer" }),
        base && state.s.siteOverrides[base.id] && h("button", { type: "button", className: "secondary", textContent: "Reset to default", onclick: resetSite })
      )
    )
  ];
};

const uniqueId = (base: string) => {
  const taken = new Set(siteIds());
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
};

const deleteSite = (site: Site) => {
  if (!confirm(`Delete ${site.name} and all its rules?`)) return;
  const toggles = Object.fromEntries(Object.entries(state.s.toggles).filter(([k]) => k !== site.id && !k.startsWith(`${site.id}.`)));
  const patch = { sites: state.s.sites.filter((s) => s.id !== site.id), custom: state.s.custom.filter((r) => r.site !== site.id), toggles };
  guarded(patch, () => {
    void browser.permissions.remove({ origins: needsAccess(site.hosts) });
    update(patch, { draft: null });
    go(`site/${builtinSites[0]!.id}`);
  });
};

// ---------- general ----------

const generalPage = (): Child[] => {
  const s = state.s;
  return [
    h("header", { className: "page-header" }, h("h1", {}, "General")),
    h(
      "div",
      { className: "card" },
      switchRow("showNotice", "Show a notice when blocking", "A small message at the top of the page", s.showNotice, (showNotice) => update({ showNotice })),
      s.showNotice && h("div", { className: "nested" }, numberField("noticeSec", "Hide after (seconds, 0 = never)", s.noticeSec, 0, (noticeSec) => update({ noticeSec }))),
      segmented("theme", "Theme", [["system", "System"], ["light", "Light"], ["dark", "Dark"]], s.theme, (theme) => update({ theme })),
      switchRow("debug", "Debug logging", "Log active rules to the page's browser console", s.debug, (debug) => update({ debug }))
    ),
    lockCard(),
    h(
      "div",
      { className: "card" },
      h("p", { className: "label" }, "Reset"),
      h("p", { className: "hint" }, "Turn every built-in rule back on, undo edits, delete your sites and rules, and remove the lock."),
      h("div", { className: "actions" }, lockable(h("button", {
        className: "secondary danger",
        textContent: "Reset everything",
        onclick: () => {
          if (!confirm("Reset all settings and delete your sites and rules?")) return;
          guarded({ lock: null }, () => {
            void browser.permissions.remove({ origins: allSites(state.s).flatMap((x) => needsAccess(x.hosts)) });
            void browser.storage.local.clear().then(() => location.reload());
          });
        }
      }), "above-start", "Settings are locked. Unlock them above first."))
    )
  ];
};

// ---------- lock ----------

// What's typed into the PIN form, kept across re-renders (which happen when the lock state changes).
const typed = { pin: "", again: "" };

// A new PIN, typed twice. `onLock` gets its hash.
const pinForm = (button: string, onLock: (lock: Lock) => void) => {
  const input = (id: string, key: keyof typeof typed) =>
    h("input", { id, type: "password", autocomplete: "new-password", value: typed[key], oninput: (e) => (typed[key] = (e.target as HTMLInputElement).value) });
  const pin = input("new-pin", "pin");
  const again = input("new-pin-again", "again");
  const error = h("p", { className: "error", role: "alert" });
  const submit = h("button", { type: "submit", textContent: button });
  const field = (label: string, input: HTMLElement) => h("label", { className: "field" }, h("span", { className: "field-label" }, label), input);
  return h(
    "form",
    {
      className: "pin-form",
      onsubmit: (e) => {
        e.preventDefault();
        if (pin.value.length < MIN_PIN) return void (error.textContent = `Use at least ${MIN_PIN} characters.`);
        if (pin.value !== again.value) return void (error.textContent = "The two entries don't match.");
        submit.disabled = true;
        typed.pin = typed.again = "";
        void makeLock(pin.value).then(onLock);
      }
    },
    field("PIN or password", pin),
    field("Type it again", again),
    error,
    h("div", { className: "actions" }, submit)
  );
};

// What's typed into the unlock form, kept across re-renders like `typed`.
const unlocking = { pin: "", minutes: UNLOCK_MIN };

// The PIN, then one of two ways out: unlock for a while, or remove the lock.
const unlockForm = (lock: Lock) => {
  const pin = h("input", { id: "unlock-pin", type: "password", autocomplete: "current-password", value: unlocking.pin, oninput: () => (unlocking.pin = pin.value) });
  const minutes = h("input", {
    id: "unlock-minutes",
    type: "number",
    ariaLabel: "Minutes",
    min: "1",
    value: String(unlocking.minutes),
    oninput: () => (unlocking.minutes = Math.max(1, Math.round(Number(minutes.value)) || UNLOCK_MIN))
  });
  const error = h("p", { className: "error", role: "alert" });
  const unlock = h("button", { id: "unlock", type: "submit", textContent: "Unlock for" });
  const remove = h("button", { id: "remove-lock", type: "button", className: "secondary danger", textContent: "Remove lock" });
  // Both buttons need the PIN; a wrong one pauses them for a second, which slows down guessing.
  const withPin = (act: () => void) => {
    unlock.disabled = remove.disabled = true;
    void checkPin(lock, pin.value).then((right) => {
      if (right) {
        unlocking.pin = "";
        return act();
      }
      error.textContent = pin.value ? "That's not the PIN." : "Enter your PIN first.";
      pin.select();
      setTimeout(() => (unlock.disabled = remove.disabled = false), 1000);
    });
  };
  remove.onclick = () =>
    withPin(() => {
      void relock();
      commit({ lock: null }, {}); // the PIN was just checked, so this skips the lock's own check
    });
  return h(
    "form",
    { className: "pin-form", onsubmit: (e) => (e.preventDefault(), withPin(() => void unlockFor(unlocking.minutes))) },
    h("label", { className: "field" }, h("span", { className: "field-label" }, "PIN"), pin),
    error,
    h("div", { className: "actions" }, unlock, minutes, h("span", { className: "unit" }, "minutes"), remove)
  );
};

const lockCard = (): Child => {
  const lock = state.s.lock;
  const until = unlockedUntil();
  const title = (text: string) => h("p", { className: "label" }, text, " ", helpLink("lock"));
  if (!lock)
    return h(
      "div",
      { className: "card" },
      title("Lock settings"),
      h(
        "p",
        { className: "hint" },
        "Make it harder to switch blocking off on impulse. While locked, every switch and button that would unblock something ",
        "is disabled, here and in the toolbar popup. Switching things on and adding sites and rules still works."
      ),
      h("p", { className: "callout" }, "A forgotten PIN can't be recovered. The only way out is removing the extension, which deletes all its settings."),
      pinForm("Lock", (lock) => {
        void relock();
        update({ lock });
      })
    );
  if (!until)
    return h(
      "div",
      { className: "card" },
      title("Settings are locked"),
      h("p", { className: "hint" }, "Anything that would unblock something is disabled. Enter your PIN to unlock for a while, or to remove the lock."),
      unlockForm(lock)
    );
  const time = new Date(until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return h(
    "div",
    { className: "card" },
    title("Settings are unlocked"),
    h("p", { className: "hint" }, `Everything can be changed until ${time}, then the lock is back.`),
    h(
      "div",
      { className: "actions" },
      h("button", { id: "lock-now", textContent: "Lock now", onclick: () => void relock() }),
      h("button", {
        id: "remove-lock",
        className: "secondary danger",
        textContent: "Remove lock",
        onclick: () => confirm("Remove the lock? Every setting can then be changed again.") && update({ lock: null })
      })
    ),
    h("details", {}, h("summary", {}, "Change PIN"), pinForm("Change PIN", (lock) => update({ lock })))
  );
};

// ---------- import / export ----------

type Bundle = Pick<Settings, "sites" | "siteOverrides" | "custom" | "overrides" | "toggles">;

const ioPage = (): Child[] => {
  const s = state.s;
  const bundle: Bundle = { sites: s.sites, siteOverrides: s.siteOverrides, custom: s.custom, overrides: s.overrides, toggles: s.toggles };
  const json = JSON.stringify(bundle, null, 2);
  const input = h("textarea", { id: "import", className: "mono", placeholder: "Paste exported JSON here" });
  const result = h("p", { className: "hint", role: "status" }, state.notice);

  const doImport = () => {
    let data: Partial<Bundle>;
    try {
      data = JSON.parse(input.value) as Partial<Bundle>;
    } catch (e) {
      result.textContent = `Not valid JSON: ${(e as Error).message}`;
      return;
    }
    const sites = (Array.isArray(data.sites) ? data.sites : []).filter(isSite).filter((x) => !builtinSites.some((b) => b.id === x.id));
    const ids = [...new Set([...siteIds(), ...sites.map((x) => x.id)])];
    const custom = (Array.isArray(data.custom) ? data.custom : []).filter((r) => isRule(r, ids) && !builtin(r.id));
    const overrides = Object.fromEntries(Object.entries(data.overrides ?? {}).filter(([id, r]) => builtin(id) && isRule(r, ids)));
    const siteOverrides = Object.fromEntries(Object.entries(data.siteOverrides ?? {}).filter(([id, x]) => isSite(x) && x.id === id && builtinSites.some((b) => b.id === id)));
    const edits = Object.keys(overrides).length + Object.keys(siteOverrides).length;
    const toggles = Object.fromEntries(Object.entries(data.toggles ?? {}).filter(([, v]) => typeof v === "boolean"));
    const merge = <T extends { id: string }>(old: T[], add: T[]) => [...old.filter((o) => !add.some((a) => a.id === o.id)), ...add];
    const apply = () =>
      update(
        {
          sites: merge(s.sites, sites),
          siteOverrides: { ...s.siteOverrides, ...siteOverrides },
          custom: merge(s.custom, custom),
          overrides: { ...s.overrides, ...overrides },
          toggles: { ...s.toggles, ...toggles }
        },
        { notice: `Imported ${sites.length} site${sites.length === 1 ? "" : "s"}, ${custom.length} rule${custom.length === 1 ? "" : "s"} and ${edits} edit${edits === 1 ? "" : "s"}.` }
      );
    const origins = [...sites, ...Object.values(siteOverrides)].flatMap((x) => needsAccess(x.hosts));
    if (origins.length) void browser.permissions.request({ origins }).then(() => (apply(), void refreshGranted()));
    else apply();
  };

  return [
    h("header", { className: "page-header" }, h("h1", {}, "Import / Export")),
    h(
      "div",
      { className: "card" },
      h("p", { className: "label" }, "Export"),
      h("p", { className: "hint" }, "Your sites, rules, edits to built-in sites and rules, and switches. ", helpLink("json", "Format")),
      h("textarea", { id: "export", className: "mono", readOnly: true, value: json }),
      h(
        "div",
        { className: "actions" },
        h("button", {
          textContent: "Download",
          onclick: () => {
            const a = h("a", { href: URL.createObjectURL(new Blob([json], { type: "application/json" })), download: "algorithmic-feed-blocker.json" });
            a.click();
            URL.revokeObjectURL(a.href);
          }
        }),
        h("button", { className: "secondary", textContent: "Copy", onclick: () => void navigator.clipboard.writeText(json) })
      )
    ),
    h(
      "div",
      { className: "card" },
      h("p", { className: "label" }, "Import"),
      h("p", { className: "hint" }, "Adds to what you have; entries with the same id are replaced. Invalid entries are skipped."),
      input,
      result,
      h(
        "div",
        { className: "actions" },
        lockable(h("button", { textContent: "Import", onclick: doImport }), "above-start"),
        h(
          "label",
          { className: "secondary file-button" },
          "Open file…",
          h("input", {
            type: "file",
            accept: "application/json,.json",
            onchange: (e) => {
              const file = (e.target as HTMLInputElement).files?.[0];
              if (file) void file.text().then((text) => (input.value = text));
            }
          })
        )
      )
    )
  ];
};

// ---------- help ----------

const helpPage = (): Child[] => {
  const help = (document.getElementById("help") as HTMLTemplateElement).content.cloneNode(true) as DocumentFragment;
  for (const el of help.querySelectorAll(".version")) el.textContent = VERSION;
  return [help];
};

// ---------- start ----------

void load().then((s) => {
  state = { s, route: parseRoute(location.hash), draft: null, granted: {}, notice: "" };
  render();
  void refreshGranted();
  void watchUnlock(() => {
    if (!state.draft) render();
  });
  const scroll = () => {
    const r = state.route;
    if (r.page === "help" && r.anchor) document.getElementById(`help-${r.anchor}`)?.scrollIntoView();
    else window.scrollTo(0, 0);
  };
  scroll();
  window.addEventListener("hashchange", () => {
    state = { ...state, route: parseRoute(location.hash), draft: null, notice: "" };
    render();
    scroll();
  });
  watch((s) => {
    state = { ...state, s };
    // Don't wipe an open editor's unsaved typing because of an unrelated change.
    if (!state.draft) render();
  });
  browser.permissions.onAdded.addListener(() => void refreshGranted());
  browser.permissions.onRemoved.addListener(() => void refreshGranted());
});
