# Algorithmic Feed Blocker (Firefox)

Minimal blocker that hides algorithmic feeds so you can stay intentional on X (Twitter), Reddit, YouTube, TikTok, and Instagram. Popup lets you toggle the in-page notice and how long it stays visible.

## How it works
- Lightweight content script: adds a few `data-` attributes and CSS to hide feeds; removes stubborn feed containers (e.g., YouTube home/shorts grids, Reddit main content, TikTok feed/sidebars).
- Idle-friendly: small mutation observer (rAF throttled) plus a light heartbeat (1.2s, with a short 200ms burst for the first 5s) to catch SPA changes; no network calls.
- Media safety: on blocked feeds, videos are paused/muted so audio can’t leak through; elements are removed when needed to prevent flashes.
- Notice: optional in-page toast with configurable auto-hide timeout stored in `browser.storage.local`.

## What it hides
- X/Twitter: blank For You timeline while leaving Following and lists usable.
- Reddit: home/best/popular/all feeds.
- YouTube: home recommendations and the “Up next” sidebar on watch pages.
- TikTok: For You feed (desktop web).
- Instagram: home feed, Explore, Reels, and video feed pages.
- Shorts: redirects `/shorts/{id}` to the regular watch page (or home) based on your setting; optional prompt in the popup.

## Install (temporary load)
1) Run `npm install` and `npm run build` to generate `content.js`.  
2) Open Firefox and go to `about:debugging#/runtime/this-firefox`.  
3) Click **Load Temporary Add-on…** and pick `manifest.json` from this folder.  
4) Keep the tab open while testing; Firefox unloads temporary add-ons after restart.

## Settings
- Open the Algorithmic Feed Blocker toolbar popup to:
  - Toggle showing the in-page notice.
  - Set notice timeout in seconds (0 keeps it on-screen).

Remove the add-on to return things to normal.
