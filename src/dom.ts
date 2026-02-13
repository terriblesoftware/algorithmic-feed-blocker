const getRoot = () => document.documentElement || document.body || document.head || null;

export const setAttr = (name: string, active: boolean) => {
  const root = getRoot();
  if (!root) return;
  active ? root.setAttribute(name, "") : root.removeAttribute(name);
};

export const appendToRoot = (node: HTMLElement) => {
  const attach = () => {
    const target = getRoot();
    if (target) {
      try {
        if (!node.isConnected) target.appendChild(node);
        return true;
      } catch (_) {
        return false;
      }
    }
    return false;
  };

  if (attach()) return;

  const handler = () => {
    attach();
  };

  document.addEventListener("readystatechange", handler, { once: true });
  document.addEventListener("DOMContentLoaded", handler, { once: true });
  setTimeout(handler, 0);
};

export const injectStyle = (id: string, css: string) => {
  let style = document.getElementById(id) as HTMLStyleElement | null;
  if (style && style.tagName !== "STYLE") style = null;
  if (!style) {
    style = document.createElement("style");
    style.id = id;
  }
  appendToRoot(style);
  style.textContent = css;
};
