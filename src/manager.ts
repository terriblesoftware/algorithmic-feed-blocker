// The manager page (options page): every site and rule, built-in or yours,
// viewable and editable as the same kind of data.
import { isRule, isSite, matchPatterns, siteFor } from "./core.ts";
import { allRules, allSites, load, save, watch } from "./settings.ts";
import { rules as builtinRules, sites as builtinSites } from "./sites.ts";
import { applyTheme, h, numberField, replace, ruleOn, ruleOptions, segmented, siteOn, switchRow, validSelector } from "./ui/dom.ts";
import type { Child } from "./ui/dom.ts";
import type { Rule, Settings, Site, Target } from "./types.ts";

type Route =
  | { page: "site"; id: string }
  | { page: "site-form"; id: string | undefined; host: string }
  | { page: "general" }
  | { page: "io" }
  | { page: "help"; anchor: string };

type Draft = { rule: Rule; isNew: boolean; error: string };
type State = { s: Settings; route: Route; draft: Draft | null; granted: Record<string, boolean>; notice: string };

let state: State;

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

const update = (patch: Partial<Settings>, ui: Partial<State> = {}) => {
  state = { ...state, ...ui, s: { ...state.s, ...patch } };
  render();
  if (Object.keys(patch).length) void save(patch);
};

const toggle = (id: string, on: boolean) => update({ toggles: { ...state.s.toggles, [id]: on } });

const refreshGranted = async () => {
  const granted: Record<string, boolean> = {};
  for (const site of state.s.sites) granted[site.id] = await browser.permissions.contains({ origins: matchPatterns(site.hosts) });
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
    h("div", { className: "brand" }, "Feed Blocker"),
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
    link("help", "Help", r.page === "help")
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
  h("a", { className: "help-link", href: `#help/${anchor}`, title: "Help", ariaLabel: `Help: ${anchor}` }, label);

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
      h("div", {}, h("h1", {}, site.name), h("p", { className: "hint" }, site.hosts.join(", "))),
      user &&
        h(
          "div",
          { className: "actions" },
          h("button", { className: "secondary", textContent: "Edit site", onclick: () => go(`edit-site/${site.id}`) }),
          h("button", { className: "secondary danger", textContent: "Delete site", onclick: () => deleteSite(site) })
        )
    ),
    site.note && h("p", { className: "note" }, site.note),
    user &&
      state.granted[site.id] === false &&
      h(
        "div",
        { className: "callout" },
        "Firefox hasn't allowed the extension to access these addresses, so nothing is blocked yet. ",
        h("button", {
          textContent: "Allow access",
          onclick: () => void browser.permissions.request({ origins: matchPatterns(site.hosts) }).then(refreshGranted)
        })
      ),
    h("div", { className: "master" }, switchRow(`site-${site.id}`, `Blocking on ${site.name}`, undefined, on, (v) => toggle(site.id, v))),
    h(
      "div",
      { className: on ? "rules" : "rules off" },
      rules.length === 0 && !draft && h("p", { className: "hint" }, "No rules yet. Add one, or use “Pick an element to block” from the toolbar button while on this site."),
      ...rules.map((r) =>
        h(
          "div",
          { className: "rule" },
          h(
            "div",
            { className: "rule-head" },
            switchRow(`rule-${r.id}`, r.label ?? r.id, r.hint, ruleOn(r, s), (v) => toggle(r.id, v), !on),
            badge(r),
            h("button", {
              id: `edit-${r.id}`,
              className: "secondary small",
              textContent: draft && !draft.isNew && draft.rule.id === r.id ? "Close" : "Edit",
              ariaExpanded: String(!!draft && !draft.isNew && draft.rule.id === r.id),
              onclick: () => update({}, { draft: draft && !draft.isNew && draft.rule.id === r.id ? null : { rule: clone(r), isNew: false, error: "" } })
            })
          ),
          ruleOn(r, s) && ruleOptions(r, s, update),
          draft && !draft.isNew && draft.rule.id === r.id && editor(site, draft)
        )
      ),
      draft?.isNew && draft.rule.site === site.id
        ? editor(site, draft)
        : h("button", {
            id: "add-rule",
            className: "link",
            textContent: "+ Add rule",
            onclick: () =>
              update({}, { draft: { rule: { id: newId(site.id), site: site.id, label: "", paths: ["*"], targets: [{ css: "" }] }, isNew: true, error: "" } })
          })
    )
  ];
};

const badge = (r: Rule): Child => {
  if (!builtin(r.id)) return h("span", { className: "badge yours" }, "Yours");
  if (state.s.overrides[r.id]) return h("span", { className: "badge modified" }, "Modified");
  return false;
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// ---------- rule editor ----------

// Editor inputs write straight into the draft (no re-render while typing);
// only structural changes (add/remove selector) re-render.
const editor = (site: Site, draft: Draft): HTMLElement => {
  const r = draft.rule;
  const base = builtin(r.id);
  const field = (label: Child, input: HTMLElement, hint?: string) =>
    h("label", { className: "field" }, h("span", { className: "field-label" }, label), input, hint && h("span", { className: "hint" }, hint));
  const input = (id: string, value: string, set: (v: string) => void, props: Partial<HTMLInputElement> = {}) =>
    h("input", { id, value, oninput: (e) => set((e.target as HTMLInputElement).value), ...props });

  const targetRow = (t: Target, i: number) => {
    const status = h("span", { id: `count-${i}`, className: "hint count" });
    const opt = (key: "text" | "notText" | "shadow", label: string, hint: string) =>
      field(label, input(`t${i}-${key}`, t[key] ?? "", (v) => (v ? (t[key] = v) : delete t[key])), hint);
    const check = (key: "andAfter", label: string) =>
      h(
        "label",
        { className: "check" },
        h("input", { id: `t${i}-${key}`, type: "checkbox", checked: !!t[key], onchange: (e) => ((e.target as HTMLInputElement).checked ? (t[key] = true) : delete t[key]) }),
        label
      );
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
        { open: !!(t.text || t.notText || t.shadow || t.andAfter || t.up || t.action || t.paths) },
        h("summary", {}, "More options ", helpLink("options")),
        opt("text", "Only if its text contains", "Plain text, case-sensitive"),
        opt("notText", "Skip if its text contains", "Plain text, case-sensitive"),
        opt("shadow", "Inside the shadow root of", "Selector of the element that hosts the shadow DOM"),
        field(
          "Pages for this selector",
          input(`t${i}-paths`, t.paths?.join(", ") ?? "", (v) => {
            const paths = v.split(/[\s,]+/).filter(Boolean);
            if (paths.length) t.paths = paths;
            else delete t.paths;
          }),
          "Leave empty to use the rule's pages"
        ),
        field(
          "Hide an element further up",
          input(`t${i}-up`, t.up ? String(t.up) : "", (v) => {
            const n = Number(v);
            if (Number.isInteger(n) && n >= 1 && n <= 10) t.up = n;
            else delete t.up;
          }, { type: "number", min: "0", max: "10", placeholder: "0" }),
          "Levels above the match, e.g. 2 hides the match's grandparent. The text options still check the match itself."
        ),
        check("andAfter", "Also hide everything after it"),
        h(
          "label",
          { className: "check" },
          h("input", {
            id: `t${i}-remove`,
            type: "checkbox",
            checked: t.action === "remove",
            onchange: (e) => ((e.target as HTMLInputElement).checked ? (t.action = "remove") : delete t.action)
          }),
          "Remove from the page instead of hiding"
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
        oninput: (e) => (r.paths = (e.target as HTMLTextAreaElement).value.split(/\s+/).filter(Boolean))
      }),
      "One per line: / is the start page, /watch/** a section, * every page"
    ),
    h("div", { className: "field-label" }, "Hide elements matching ", helpLink("selectors")),
    ...r.targets.map(targetRow),
    h("button", { type: "button", className: "link", textContent: "+ Add selector", onclick: () => { r.targets.push({ css: "" }); render(); } }),
    h(
      "label",
      { className: "check" },
      h("input", { id: "rule-mute", type: "checkbox", checked: !!r.mute, onchange: (e) => ((e.target as HTMLInputElement).checked ? (r.mute = true) : delete r.mute) }),
      "Mute videos and audio on these pages"
    ),
    field("Notice text", input("rule-message", r.message ?? "", (v) => (r.message = v), { placeholder: "Optional, e.g. Feed blocked." }), "Shown when the notice is turned on in General"),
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
  const targets = state.draft?.rule.targets ?? [];
  const label = (i: number, text: string, kind = "") => {
    const el = document.getElementById(`count-${i}`);
    if (el) {
      el.textContent = text;
      el.className = `hint count ${kind}`;
    }
  };
  const valid = targets.map((t) => !t.css.trim() || validSelector(t.css));
  valid.forEach((ok, i) => !ok && label(i, "Not a valid CSS selector", "bad"));
  let tabs: { id?: number }[] = [];
  try {
    tabs = await browser.tabs.query({ url: matchPatterns(site.hosts) });
  } catch {}
  const tab = tabs.find((t) => t.id !== undefined);
  if (!tab) {
    targets.forEach((t, i) => valid[i] && t.css.trim() && label(i, `Open ${site.name} in a tab to see what this matches`));
    return;
  }
  try {
    const selectors = targets.map((t, j) => (valid[j] ? t.css : ""));
    const counts = (await browser.tabs.sendMessage(tab.id!, { type: "count", selectors })) as number[];
    counts.forEach((n, j) => selectors[j]?.trim() && label(j, `Matches ${n} element${n === 1 ? "" : "s"} on your open ${site.name} tab`, n ? "ok" : ""));
  } catch {
    targets.forEach((t, j) => valid[j] && t.css.trim() && label(j, `Reload your ${site.name} tab to see what this matches`));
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

const siteForm = (editId: string | undefined, prefillHost: string): Child[] => {
  const existing = editId ? state.s.sites.find((s) => s.id === editId) : undefined;
  const name = h("input", { id: "site-name", value: existing?.name ?? (prefillHost ? hostOf(prefillHost).replace(/^www\./, "") : ""), placeholder: "e.g. Hacker News" });
  const hosts = h("textarea", {
    id: "site-hosts",
    className: "mono short",
    value: existing?.hosts.join("\n") ?? (prefillHost ? hostOf(prefillHost).replace(/^www\./, "*.") : ""),
    placeholder: "news.ycombinator.com"
  });
  const error = h("p", { className: "error", role: "alert" });

  const submit = (e: Event) => {
    e.preventDefault();
    // Everything up to permissions.request must be synchronous: Firefox only
    // shows the prompt while handling the click.
    const list = [...new Set(hosts.value.split(/[\s,]+/).map(hostOf).filter(Boolean))];
    const builtinClash = list.map((x) => siteFor(builtinSites, x.replace(/^\*\./, ""))).find(Boolean);
    const id = existing?.id ?? uniqueId(slug(list[0] ?? name.value));
    const site: Site = { id, name: name.value.trim() || list[0] || id, hosts: list };
    if (!list.length) return void (error.textContent = "Add at least one address.");
    if (builtinClash) return void (error.textContent = `${builtinClash.name} is built in. Add rules on its page instead.`);
    if (!isSite(site)) return void (error.textContent = "Addresses look like example.com or *.example.com (for all subdomains).");
    void browser.permissions.request({ origins: matchPatterns(list) }).then((granted) => {
      const sites = existing ? state.s.sites.map((s) => (s.id === id ? site : s)) : [...state.s.sites, site];
      if (existing) {
        const dropped = existing.hosts.filter((x) => !list.includes(x));
        if (dropped.length) void browser.permissions.remove({ origins: matchPatterns(dropped) });
      }
      update({ sites }, { granted: { ...state.granted, [id]: granted } });
      go(`site/${id}`);
    });
  };

  return [
    h("header", { className: "page-header" }, h("h1", {}, existing ? `Edit ${existing.name}` : "Add a site")),
    h(
      "form",
      { className: "editor", onsubmit: submit },
      h("label", { className: "field" }, h("span", { className: "field-label" }, "Name"), name),
      h(
        "label",
        { className: "field" },
        h("span", { className: "field-label" }, "Addresses ", helpLink("sites")),
        hosts,
        h("span", { className: "hint" }, "One per line. Use *.example.com to include example.com and all its subdomains.")
      ),
      error,
      h("p", { className: "hint" }, "Firefox will ask you to let the extension access these addresses. It only ever reads pages to hide things; nothing is sent anywhere."),
      h(
        "div",
        { className: "actions" },
        h("button", { type: "submit", textContent: existing ? "Save site" : "Add site" }),
        h("button", { type: "button", className: "secondary", textContent: "Cancel", onclick: () => go(`site/${existing?.id ?? builtinSites[0]!.id}`) })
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
  void browser.permissions.remove({ origins: matchPatterns(site.hosts) });
  update({ sites: state.s.sites.filter((s) => s.id !== site.id), custom: state.s.custom.filter((r) => r.site !== site.id), toggles }, { draft: null });
  go(`site/${builtinSites[0]!.id}`);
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
    h(
      "div",
      { className: "card" },
      h("p", { className: "label" }, "Reset"),
      h("p", { className: "hint" }, "Turn every built-in rule back on, undo edits, and delete your sites and rules."),
      h("div", { className: "actions" }, h("button", {
        className: "secondary danger",
        textContent: "Reset everything",
        onclick: () => {
          if (!confirm("Reset all settings and delete your sites and rules?")) return;
          void browser.permissions.remove({ origins: state.s.sites.flatMap((x) => matchPatterns(x.hosts)) });
          void browser.storage.local.clear().then(() => location.reload());
        }
      }))
    )
  ];
};

// ---------- import / export ----------

type Bundle = Pick<Settings, "sites" | "custom" | "overrides" | "toggles">;

const ioPage = (): Child[] => {
  const s = state.s;
  const bundle: Bundle = { sites: s.sites, custom: s.custom, overrides: s.overrides, toggles: s.toggles };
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
    const toggles = Object.fromEntries(Object.entries(data.toggles ?? {}).filter(([, v]) => typeof v === "boolean"));
    const merge = <T extends { id: string }>(old: T[], add: T[]) => [...old.filter((o) => !add.some((a) => a.id === o.id)), ...add];
    const apply = () =>
      update(
        { sites: merge(s.sites, sites), custom: merge(s.custom, custom), overrides: { ...s.overrides, ...overrides }, toggles: { ...s.toggles, ...toggles } },
        { notice: `Imported ${sites.length} site${sites.length === 1 ? "" : "s"}, ${custom.length} rule${custom.length === 1 ? "" : "s"} and ${Object.keys(overrides).length} edit${Object.keys(overrides).length === 1 ? "" : "s"}.` }
      );
    const origins = sites.flatMap((x) => matchPatterns(x.hosts));
    if (origins.length) void browser.permissions.request({ origins }).then(() => (apply(), void refreshGranted()));
    else apply();
  };

  return [
    h("header", { className: "page-header" }, h("h1", {}, "Import / Export")),
    h(
      "div",
      { className: "card" },
      h("p", { className: "label" }, "Export"),
      h("p", { className: "hint" }, "Your sites, rules, edits to built-in rules, and switches."),
      h("textarea", { id: "export", className: "mono", readOnly: true, value: json }),
      h(
        "div",
        { className: "actions" },
        h("button", {
          textContent: "Download",
          onclick: () => {
            const a = h("a", { href: URL.createObjectURL(new Blob([json], { type: "application/json" })), download: "feed-blocker-rules.json" });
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
      h("div", { className: "actions" }, h("button", { textContent: "Import", onclick: doImport }))
    )
  ];
};

// ---------- help ----------

const helpPage = (): Child[] => {
  const template = document.getElementById("help") as HTMLTemplateElement;
  return [template.content.cloneNode(true)];
};

// ---------- start ----------

void load().then((s) => {
  state = { s, route: parseRoute(location.hash), draft: null, granted: {}, notice: "" };
  render();
  void refreshGranted();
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
