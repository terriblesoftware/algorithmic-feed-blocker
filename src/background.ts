// Keeps content scripts registered for user-added sites. Built-in sites are in
// the manifest; user sites get scripts at runtime once Firefox grants access.
import { effectiveSites, matchPatterns } from "./core.ts";
import { load } from "./settings.ts";

const sync = async () => {
  const s = await load();
  const granted = [];
  for (const site of effectiveSites([], s)) {
    const matches = matchPatterns(site.hosts);
    if (await browser.permissions.contains({ origins: matches })) granted.push({ id: site.id, matches });
  }
  await browser.scripting.unregisterContentScripts();
  if (!granted.length) return;
  await browser.scripting.registerContentScripts(
    granted.flatMap(({ id, matches }) => [
      { id: `afb-${id}-page`, matches, js: ["page.js"], runAt: "document_start" as const, world: "MAIN" as const, allFrames: true },
      { id: `afb-${id}-content`, matches, js: ["content.js"], runAt: "document_start" as const }
    ])
  );
};

// Serialise syncs so overlapping events can't race each other.
let queue = Promise.resolve();
const schedule = () => {
  queue = queue.then(sync).catch((e) => console.error("[afb] registering user sites failed", e));
};

browser.runtime.onStartup.addListener(schedule);
browser.runtime.onInstalled.addListener(schedule);
browser.permissions.onAdded.addListener(schedule);
browser.permissions.onRemoved.addListener(schedule);
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "sites" in changes) schedule();
});
