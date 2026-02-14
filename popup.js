const defaults = {
  showNotice: false,
  noticeDurationSec: 5,
  shortsRedirectMode: "prompt",
  shortsPromptDurationSec: 8,
  theme: "system",
  debugTrace: false
};

function showStatus(text) {
  const el = document.getElementById("status");
  el.textContent = text;
  setTimeout(() => {
    if (el.textContent === text) el.textContent = "";
  }, 1200);
}

async function loadSettings() {
  const stored = await browser.storage.local.get(Object.keys(defaults));
  return { ...defaults, ...stored };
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
  const themeRadios = Array.from(document.querySelectorAll('input[name="theme"]'));
  const debugToggle = document.getElementById("toggleDebugTrace");

  const settings = await loadSettings();
  toggle.checked = !!settings.showNotice;
  duration.value = Number.isFinite(settings.noticeDurationSec)
    ? settings.noticeDurationSec
    : defaults.noticeDurationSec;
  const mode = ["prompt", "home", "watch"].includes(settings.shortsRedirectMode)
    ? settings.shortsRedirectMode
    : defaults.shortsRedirectMode;
  shortsRadios.forEach((radio) => {
    radio.checked = radio.value === mode;
  });
  shortsPromptDuration.value = Number.isFinite(settings.shortsPromptDurationSec)
    ? settings.shortsPromptDurationSec
    : defaults.shortsPromptDurationSec;
  let currentTheme = ["system", "light", "dark"].includes(settings.theme) ? settings.theme : defaults.theme;
  themeRadios.forEach((radio) => {
    radio.checked = radio.value === currentTheme;
  });
  debugToggle.checked = !!settings.debugTrace;
  applyPopupTheme(currentTheme);
  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  if (mq) mq.addEventListener("change", () => applyPopupTheme(currentTheme));

  toggle.addEventListener("change", () => {
    saveSettings({ showNotice: toggle.checked });
  });

  duration.addEventListener("change", () => {
    const value = Math.max(0, Math.round(Number(duration.value) || 0));
    duration.value = value;
    saveSettings({ noticeDurationSec: value });
  });

  shortsRadios.forEach((radio) =>
    radio.addEventListener("change", () => {
      if (radio.checked) {
        saveSettings({ shortsRedirectMode: radio.value });
      }
    })
  );

  shortsPromptDuration.addEventListener("change", () => {
    const value = Math.max(1, Math.round(Number(shortsPromptDuration.value) || defaults.shortsPromptDurationSec));
    shortsPromptDuration.value = value;
    saveSettings({ shortsPromptDurationSec: value });
  });

  themeRadios.forEach((radio) =>
    radio.addEventListener("change", () => {
      if (radio.checked) {
        currentTheme = radio.value;
        applyPopupTheme(currentTheme);
        saveSettings({ theme: currentTheme });
      }
    })
  );

  debugToggle.addEventListener("change", () => {
    saveSettings({ debugTrace: debugToggle.checked });
  });
});
