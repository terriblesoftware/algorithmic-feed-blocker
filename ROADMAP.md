# Algorithmic Feed Blocker – Roadmap

## Principles
- Firefox-only, MV3. No network calls.
- Rules are data (CSS-first); built-in and user rules share one format.
- Minimal overhead: one stylesheet, no polling, JS only where CSS can't express a rule.

## Near-term
- Keep built-in selectors current (X/Reddit/YouTube/TikTok/Instagram); add fixtures when they change.
- Optional: block media downloads on muted routes to save bandwidth. Firefox MV3 still supports blocking
  `webRequest`: a background script would cancel `media`/video-CDN requests for tabs whose active route has
  `mute`. Needs the per-site CDN URL patterns verified on live, logged-in sessions first.

## Medium-term
- Friendlier custom-rule editor (form instead of raw JSON).
- Import/export of custom rules.
