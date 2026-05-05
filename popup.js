const defaults = {
  "ui.showNotice": false,
  "ui.noticeDurationSec": 5,
  "youtube.shortsRedirectMode": "prompt",
  "youtube.shortsPromptDurationSec": 8,
  "features.blockFollowingFeed": true,
  "ui.theme": "system",
  "ui.debugTrace": false
};

const legacyMap = {
  showNotice: "ui.showNotice",
  noticeDurationSec: "ui.noticeDurationSec",
  theme: "ui.theme",
  debugTrace: "ui.debugTrace",
  shortsRedirectMode: "youtube.shortsRedirectMode",
  shortsPromptDurationSec: "youtube.shortsPromptDurationSec"
};

function showStatus(text) {
  const el = document.getElementById("status");
  el.textContent = text;
  setTimeout(() => {
    if (el.textContent === text) el.textContent = "";
  }, 1200);
}

async function loadSettings() {
  const legacyKeys = Object.keys(legacyMap);
  const stored = await browser.storage.local.get([...Object.keys(defaults), ...legacyKeys]);
  const merged = { ...defaults, ...stored };
  const toSet = {};
  const toRemove = [];
  legacyKeys.forEach((legacy) => {
    if (typeof stored[legacy] === "undefined") return;
    const nextKey = legacyMap[legacy];
    if (typeof stored[nextKey] !== "undefined") return;
    merged[nextKey] = stored[legacy];
    toSet[nextKey] = stored[legacy];
    toRemove.push(legacy);
  });
  if (toRemove.length) {
    try {
      await browser.storage.local.set(toSet);
      await browser.storage.local.remove(toRemove);
    } catch (_) {}
  }
  return merged;
}

const applyPopupTheme = (value) => {
  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const resolved = value === "system" ? (mq && mq.matches ? "dark" : "light") : value;
  document.body.dataset.theme = resolved;
};

async function saveSettings(settings) {
  await browser.storage.local.set(settings);
  showStatus("Saved");
}

document.addEventListener("DOMContentLoaded", async () => {
  const toggle = document.getElementById("toggleNotice");
  const duration = document.getElementById("duration");
  const shortsRadios = Array.from(document.querySelectorAll('input[name="shortsMode"]'));
  const shortsPromptDuration = document.getElementById("shortsPromptDuration");
  const followingToggle = document.getElementById("toggleFollowingFeed");
  const themeRadios = Array.from(document.querySelectorAll('input[name="theme"]'));
  const debugToggle = document.getElementById("toggleDebugTrace");

  const settings = await loadSettings();
  toggle.checked = !!settings["ui.showNotice"];
  duration.value = Number.isFinite(settings["ui.noticeDurationSec"])
    ? settings["ui.noticeDurationSec"]
    : defaults["ui.noticeDurationSec"];
  const mode = ["prompt", "home", "watch"].includes(settings["youtube.shortsRedirectMode"])
    ? settings["youtube.shortsRedirectMode"]
    : defaults["youtube.shortsRedirectMode"];
  shortsRadios.forEach((radio) => {
    radio.checked = radio.value === mode;
  });
  shortsPromptDuration.value = Number.isFinite(settings["youtube.shortsPromptDurationSec"])
    ? settings["youtube.shortsPromptDurationSec"]
    : defaults["youtube.shortsPromptDurationSec"];
  followingToggle.checked = settings["features.blockFollowingFeed"] !== false;
  let currentTheme = ["system", "light", "dark"].includes(settings["ui.theme"])
    ? settings["ui.theme"]
    : defaults["ui.theme"];
  themeRadios.forEach((radio) => {
    radio.checked = radio.value === currentTheme;
  });
  debugToggle.checked = !!settings["ui.debugTrace"];
  applyPopupTheme(currentTheme);
  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  if (mq) mq.addEventListener("change", () => applyPopupTheme(currentTheme));

  toggle.addEventListener("change", () => {
    saveSettings({ "ui.showNotice": toggle.checked });
  });

  duration.addEventListener("change", () => {
    const value = Math.max(0, Math.round(Number(duration.value) || 0));
    duration.value = value;
    saveSettings({ "ui.noticeDurationSec": value });
  });

  shortsRadios.forEach((radio) =>
    radio.addEventListener("change", () => {
      if (radio.checked) {
        saveSettings({ "youtube.shortsRedirectMode": radio.value });
      }
    })
  );

  shortsPromptDuration.addEventListener("change", () => {
    const value = Math.max(
      1,
      Math.round(Number(shortsPromptDuration.value) || defaults["youtube.shortsPromptDurationSec"])
    );
    shortsPromptDuration.value = value;
    saveSettings({ "youtube.shortsPromptDurationSec": value });
  });

  followingToggle.addEventListener("change", () => {
    saveSettings({ "features.blockFollowingFeed": !!followingToggle.checked });
  });

  themeRadios.forEach((radio) =>
    radio.addEventListener("change", () => {
      if (radio.checked) {
        currentTheme = radio.value;
        applyPopupTheme(currentTheme);
        saveSettings({ "ui.theme": currentTheme });
      }
    })
  );

  debugToggle.addEventListener("change", () => {
    saveSettings({ "ui.debugTrace": debugToggle.checked });
  });
});
