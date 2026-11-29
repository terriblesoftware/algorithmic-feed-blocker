// Registers content scripts for every address the manifest doesn't cover: user
// sites, and addresses added to built-in sites. Firefox must have granted access.
import { matchPatterns, uncovered } from "./core.ts";
import { allSites, load, manifestHosts } from "./settings.ts";

const sync = async () => {
  const s = await load();
  const covered = manifestHosts();
  const granted = [];
  for (const site of allSites(s)) {
    const hosts = uncovered(site.hosts, covered);
    const matches = matchPatterns(hosts);
    if (hosts.length && (await browser.permissions.contains({ origins: matches }))) granted.push({ id: site.id, matches });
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
  queue = queue.then(sync).catch((e) => console.error("[afb] registering content scripts failed", e));
};

browser.runtime.onStartup.addListener(schedule);
browser.runtime.onInstalled.addListener(schedule);
browser.permissions.onAdded.addListener(schedule);
browser.permissions.onRemoved.addListener(schedule);
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && ("sites" in changes || "siteOverrides" in changes)) schedule();
});
