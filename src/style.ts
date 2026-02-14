export const css = `
:root {
  --algoblock-bg: #ffffff;          /* light base (Tailwind white) */
  --algoblock-text: #0f172a;        /* slate-900 */
  --algoblock-border: #e2e8f0;      /* slate-200 */
  --algoblock-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
  --algoblock-primary: #2563eb;     /* blue-600 */
  --algoblock-primary-contrast: #ffffff;
  --algoblock-muted: #475569;       /* slate-600 */
}
[data-algoblock-theme="light"] {
  --algoblock-bg: #ffffff;
  --algoblock-text: #0f172a;
  --algoblock-border: #e2e8f0;
  --algoblock-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
  --algoblock-primary: #2563eb;
  --algoblock-primary-contrast: #ffffff;
  --algoblock-muted: #475569;
}
[data-algoblock-theme="dark"] {
  --algoblock-bg: #0f172a;          /* slate-900 */
  --algoblock-text: #e2e8f0;        /* slate-200 */
  --algoblock-border: #334155;      /* slate-700 */
  --algoblock-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
  --algoblock-primary: #60a5fa;     /* blue-400 */
  --algoblock-primary-contrast: #0b1224;
  --algoblock-muted: #cbd5e1;       /* slate-300 */
}
#algoblock-notice {
  position: fixed;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--algoblock-bg);
  color: var(--algoblock-text);
  font: 600 11px/1.4 "Inter", system-ui, -apple-system, Segoe UI, sans-serif;
  letter-spacing: 0.01em;
  box-shadow: var(--algoblock-shadow);
  border: 1px solid var(--algoblock-border);
  opacity: 1;
  transition: opacity 500ms ease, transform 500ms ease, visibility 500ms ease;
}
#algoblock-notice.algoblock-hidden {
  opacity: 0;
  transform: translate(-50%, -6px);
  pointer-events: none;
}
[data-algoblock-short-prompt] {
  position: fixed;
  top: 12px;
  right: 12px;
  z-index: 2147483647;
  background: var(--algoblock-bg);
  color: var(--algoblock-text);
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--algoblock-border);
  box-shadow: var(--algoblock-shadow);
  min-width: 220px;
  font: 600 12px/1.4 "Inter", system-ui, -apple-system, Segoe UI, sans-serif;
  opacity: 1;
  transition: opacity 500ms ease, transform 500ms ease, visibility 500ms ease;
}
[data-algoblock-short-prompt].algoblock-hidden {
  opacity: 0;
  transform: translateY(-6px);
  pointer-events: none;
}
[data-algoblock-short-prompt] p { margin: 0 0 8px 0; color: var(--algoblock-text); }
[data-algoblock-short-prompt] .actions { display: flex; gap: 8px; }
[data-algoblock-short-prompt] .progress {
  position: relative;
  height: 4px;
  background: var(--algoblock-border);
  border-radius: 999px;
  margin-bottom: 8px;
  overflow: hidden;
}
[data-algoblock-short-prompt] .bar {
  height: 100%;
  width: 0%;
  background: var(--algoblock-primary);
  border-radius: inherit;
}
[data-algoblock-short-prompt] button {
  flex: 1;
  padding: 8px 10px;
  font: inherit;
  color: var(--algoblock-primary-contrast);
  background: var(--algoblock-primary);
  border: none;
  border-radius: 8px;
  cursor: pointer;
}
[data-algoblock-short-prompt] button.secondary {
  background: transparent;
  color: var(--algoblock-text);
  border: 1px solid var(--algoblock-border);
}
`;
