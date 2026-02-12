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
[data-algoblock-x-for-you] main[role="main"] article,
[data-algoblock-x-for-you] main[role="main"] div[data-testid="cellInnerDiv"],
[data-algoblock-x-for-you] [aria-label="Timeline: Explore"],
[data-algoblock-x-for-you] [aria-label="Timeline: Trending now"] { display: none !important; }
[data-algoblock-reddit-home] shreddit-feed,
[data-algoblock-reddit-home] faceplate-batch,
[data-algoblock-reddit-home] div[data-testid="post-container"],
[data-algoblock-reddit-home] nav[aria-label*="Sort"],
[data-algoblock-reddit-home] button[aria-label*="Sort"],
[data-algoblock-reddit-home] a[href^="/best"],
[data-algoblock-reddit-home] a[href^="/hot"],
[data-algoblock-reddit-home] a[href^="/new"],
[data-algoblock-reddit-home] a[href^="/top"],
[data-algoblock-reddit-home] a[href^="/rising"],
[data-algoblock-reddit-home] a[href*="reddit.com/best"],
[data-algoblock-reddit-home] a[href*="reddit.com/hot"],
[data-algoblock-reddit-home] a[href*="reddit.com/new"],
[data-algoblock-reddit-home] a[href*="reddit.com/top"],
[data-algoblock-reddit-home] a[href*="reddit.com/rising"],
[data-algoblock-reddit-home] shreddit-sort-dropdown,
[data-algoblock-reddit-home] faceplate-sort-dropdown,
[data-algoblock-reddit-home] search-dynamic-id-cache-controller[search-telemetry-source="popular_carousel"],
[data-algoblock-reddit-home] shreddit-gallery-carousel,
[data-algoblock-reddit-home] #main-content { display: none !important; }
[data-algoblock-youtube-home] ytd-rich-grid-renderer,
[data-algoblock-youtube-home] ytd-two-column-browse-results-renderer,
[data-algoblock-youtube-home] #home-page-skeleton,
[data-algoblock-youtube-home] #header,
[data-algoblock-youtube-home] #contents,
[data-algoblock-youtube-home] [aria-label="Shorts"],
[data-algoblock-youtube-home] [title="Shorts"],
[data-algoblock-youtube-home] ytm-rich-grid-renderer,
[data-algoblock-youtube-home] ytm-browse[page-subtype="home"],
[data-algoblock-youtube-home] ytm-section-list-renderer,
[data-algoblock-youtube-home] ytm-item-section-renderer,
[data-algoblock-youtube-home] .pivot-shorts,
[data-algoblock-youtube-home] .pivot-bar-item-tab.pivot-shorts { display: none !important; }
[data-algoblock-navhold] #contents,
[data-algoblock-navhold] #home-page-skeleton,
[data-algoblock-navhold] #header { display: none !important; }
[data-algoblock-youtube-watch] #related,
[data-algoblock-youtube-watch] .related-items-container { display: none !important; }
[data-algoblock-youtube-shorts] ytd-shorts,
[data-algoblock-youtube-shorts] ytd-reel-video-renderer,
[data-algoblock-youtube-shorts] ytd-rich-grid-row[renderer-style="reel-shelf"],
[data-algoblock-youtube-shorts] div#shorts-container,
[data-algoblock-youtube-shorts] #player-shorts-container,
[data-algoblock-youtube-shorts] #player,
[data-algoblock-youtube-shorts] #player-wrap,
[data-algoblock-youtube-shorts] #player-api,
[data-algoblock-youtube-shorts] .ytp-cued-thumbnail-overlay,
[data-algoblock-youtube-shorts] ytm-shorts,
[data-algoblock-youtube-shorts] ytm-reel-video-renderer { display: none !important; }
[data-algoblock-instagram-feed] main[role="main"],
[data-algoblock-instagram-feed] div[role="feed"],
[data-algoblock-instagram-feed] article,
[data-algoblock-instagram-feed] section > main { display: none !important; }
[data-algoblock-tiktok-recs] div[data-e2e*="recommend"],
[data-algoblock-tiktok-recs] div[data-e2e*="Recommend"],
[data-algoblock-tiktok-recs] div[data-e2e*="ForYou"],
[data-algoblock-tiktok-recs] div[data-e2e*="for-you"],
[data-algoblock-tiktok-recs] div[data-e2e*="feed"],
[data-algoblock-tiktok-recs] div[data-e2e*="scroll-list"],
[data-algoblock-tiktok-recs] div[data-e2e*="browse-feed"],
[data-algoblock-tiktok-recs] div[data-e2e*="video-feed"],
[data-algoblock-tiktok-recs] #column-list-container,
[data-algoblock-tiktok-recs] div[id*="column-list"],
[data-algoblock-tiktok-recs] li[data-e2e*="feed-item"],
[data-algoblock-tiktok-recs] li[data-e2e*="search-video-item"],
[data-algoblock-tiktok-recs] div[class*="FeedNavigationContainer"],
[data-algoblock-tiktok-recs] div[class*="SectionActionBarContainer"],
[data-algoblock-tiktok-recs] div[class*="DivOneColSkeletonContainer"],
[data-algoblock-tiktok-recs] div[class*="DivOneColSkeletonCard"],
[data-algoblock-tiktok-recs] aside[class*="AsideOneColumnSidebar"],
[data-algoblock-tiktok-recs] div[class*="AsideOneColumnSidebar"],
[data-algoblock-tiktok-recs] video,
[data-algoblock-tiktok-recs] canvas { display: none !important; }
`;
