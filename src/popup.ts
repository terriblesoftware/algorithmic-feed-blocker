import { applyTheme, bindForm, toggle } from "./form.ts";
import { load } from "./settings.ts";
import { sites } from "./sites.ts";

void load().then((s) => {
  document.getElementById("sites")?.append(...sites.map((site) => toggle(site.name, { "data-rule": site.id })));
  bindForm(document, s);
  applyTheme(s);
  document.getElementById("openOptions")?.addEventListener("click", () => void browser.runtime.openOptionsPage());
});
