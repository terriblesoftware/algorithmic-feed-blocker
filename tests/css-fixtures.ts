// Browser check for the selector translations. Node can't evaluate CSS, so this
// writes dist/css-fixtures.html; open it in Firefox and it reports pass/fail.
// Inside each fixture, data-expect="hide" must end up hidden and "show" visible.
//   node tests/css-fixtures.ts && firefox dist/css-fixtures.html
import { mkdirSync, writeFileSync } from "node:fs";
import { plan } from "../src/core.ts";
import { defaults } from "../src/settings.ts";
import { rules, sites } from "../src/sites.ts";
import type { SiteId } from "../src/types.ts";

const fixtures: [SiteId, string, string, Record<string, boolean>?][] = [
  ["tiktok", "/", `
    <div id="app">
      <div class="css-1a-DivNavTab e1"><a data-expect="show">Following</a><a data-expect="hide">For You</a></div>
      <div class="css-DivNavTabX"><a data-expect="show">x</a><a data-expect="show">y</a></div>
      <div class="first css-9-DivLoadingContainer" data-expect="hide"></div>
      <div data-e2e="video-card"><video data-expect="hide"></video></div>
      <h2 data-expect="hide"><div><a data-e2e="nav-foryou">For You</a></div></h2>
      <h2 data-expect="hide"><div><a data-e2e="nav-explore">Explore</a></div></h2>
      <h2 data-expect="hide"><div><a data-e2e="nav-following">Following</a></div></h2>
      <h2 data-expect="hide"><div><div><a data-e2e="nav-live">LIVE</a></div></div></h2>
      <h2 data-expect="hide"><div><a data-e2e="nav-friends">Friends</a></div></h2>
      <h2 data-expect="hide"><div><a data-e2e="nav-short-drama">Short dramas</a></div></h2>
      <h2 data-expect="show"><div><a data-e2e="nav-profile">Profile</a></div></h2>
      <div data-e2e="short-drama-page" data-expect="hide"></div>
      <div data-expect="hide"><div><p data-e2e="following-accounts">Following accounts</p></div><div><ul></ul></div></div>
    </div>
    <div id="column-list-container" data-expect="hide"></div><div data-expect="hide">next</div><div data-expect="show">after</div>
    <div id="main-content-homepage_follow"><div class="css-z-DivOneColSkeletonCard" data-expect="hide"></div><div data-expect="show"></div></div>`],
  ["tiktok", "/discover", `
    <div id="app"><div class="css-q-DivNewDiscoverContainer">
      <div class="css-a-DivPlaceholder" data-expect="show"></div>
      <div class="css-a-DivContainer" data-expect="show"></div>
      <div class="css-a-DivVideoListContainer" data-expect="show"><p data-expect="hide">video</p></div>
      <div class="matrix-smart-wrapper" data-expect="show"><p data-expect="hide">m</p></div>
      <div data-e2e="load-more-bottom" data-expect="show"></div>
      <div class="css-a-DivRecommended" data-expect="hide"></div>
    </div></div>`],
  ["tiktok", "/live", `
    <div id="tiktok-live-main-container-id"><div class="bg-UIPageFlat1">
      <div data-expect="show">one</div>
      <div><div><button data-expect="show">b</button><span data-expect="hide">s</span></div><div data-expect="show">second</div></div>
    </div></div>
    <div data-expect="hide"><div><span data-e2e="live-side-nav-channel"></span></div></div>`],
  ["x", "/explore", `
    <div><div data-expect="hide"><a href="/explore/tabs/trending">Trending</a></div><section data-expect="show"><h2 class="sr-only">Explore</h2>(hidden by the JS pass, not CSS)</section></div>
    <div><div data-expect="show">For you / Following tabs</div><section data-expect="show"><h2 class="sr-only">Your Home Timeline</h2></section></div>
    <div><div data-expect="show">search</div><div data-expect="show">no heading</div></div>`],
  ["x", "/home", `
    <main data-expect="hide">feed</main><nav><a aria-label="Home" data-expect="hide">Home</a></nav>
    <a aria-label="Search and explore" data-expect="show">Explore</a>`, { "x.homepage": true }],
  ["reddit", "/", `
    <div data-expect="hide"><a id="popular-posts"></a></div>
    <div noun="games_drawer" data-expect="hide"></div><div data-expect="hide">after games</div><div data-expect="show">x</div>
    <a href="/best/" data-expect="hide"></a><a href="https://www.reddit.com/top/?t=day" data-expect="hide"></a>
    <a href="/r/rust" data-expect="show"></a><button aria-label="Sort by: Best" data-expect="hide"></button>`],
  ["youtube", "/results", `
    <grid-shelf-view-model data-expect="hide"><a href="/shorts/abc">short</a></grid-shelf-view-model>
    <ytd-video-renderer data-expect="hide"><a href="/shorts/abc">short</a></ytd-video-renderer>
    <ytd-video-renderer data-expect="show"><a href="/watch?v=abc">video</a></ytd-video-renderer>
    <yt-tab-shape tab-title="Shorts" data-expect="hide"></yt-tab-shape><yt-tab-shape tab-title="Videos" data-expect="show"></yt-tab-shape>`],
  ["youtube", "/@someone/shorts", `
    <ytd-mini-guide-entry-renderer><a title="Shorts" data-expect="hide"></a></ytd-mini-guide-entry-renderer>
    <ytd-browse page-subtype="channels"><yt-tab-shape tab-title="Shorts" data-expect="show"></yt-tab-shape>
      <ytd-rich-item-renderer data-expect="show"><a href="/shorts/abc">short</a></ytd-rich-item-renderer>
      <ytd-reel-shelf-renderer data-expect="show"></ytd-reel-shelf-renderer></ytd-browse>
    <ytm-browse><yt-page-header-portal id="page-header-portal-channels"></yt-page-header-portal>
      <ytm-rich-item-renderer data-expect="show"><a href="/shorts/abc">short</a></ytm-rich-item-renderer></ytm-browse>
    <ytm-browse><ytm-rich-item-renderer data-expect="hide"><a href="/shorts/abc">not a channel</a></ytm-rich-item-renderer></ytm-browse>`],
  ["youtube", "/@someone", `
    <ytd-browse page-subtype="channels"><yt-tab-shape tab-title="Shorts" data-expect="hide"></yt-tab-shape>
      <ytd-rich-item-renderer data-expect="hide"><a href="/shorts/abc">short</a></ytd-rich-item-renderer>
      <ytd-rich-item-renderer data-expect="show"><a href="/watch?v=abc">video</a></ytd-rich-item-renderer></ytd-browse>
    <ytm-browse><yt-page-header-portal id="page-header-portal-channels"></yt-page-header-portal>
      <yt-tab-shape tab-title="Shorts" data-expect="hide"></yt-tab-shape></ytm-browse>`, { "youtube.shorts.channels": true }],
  ["youtube", "/", `
    <div data-expect="hide"><a class="pivot-bar-item-tab pivot-shorts"></a></div>
    <ytd-two-column-browse-results-renderer page-subtype="home" data-expect="hide"></ytd-two-column-browse-results-renderer>
    <ytd-two-column-browse-results-renderer page-subtype="subscriptions" data-expect="show"></ytd-two-column-browse-results-renderer>
    <ytd-guide-entry-renderer data-expect="show"><a id="endpoint" href="/feed/subscriptions">Subscriptions (off by default)</a></ytd-guide-entry-renderer>`],
  ["youtube", "/watch", `
    <ytd-guide-entry-renderer data-expect="hide"><a id="endpoint" href="/feed/subscriptions" title="Subscriptions"></a></ytd-guide-entry-renderer>
    <ytd-mini-guide-entry-renderer data-expect="hide"><a href="/feed/subscriptions"></a></ytd-mini-guide-entry-renderer>
    <ytm-pivot-bar-item-renderer data-expect="hide"><div class="pivot-bar-item-tab pivot-subs"></div></ytm-pivot-bar-item-renderer>
    <ytd-guide-entry-renderer data-expect="show"><a id="endpoint" href="/feed/history">History</a></ytd-guide-entry-renderer>`, { "youtube.subscriptions": true }],
  ["instagram", "/", `
    <main><div data-expect="show"><div data-expect="hide">feed</div><div data-expect="show">x</div></div><div data-expect="show"></div></main>`]
];

const site = (id: SiteId) => sites.find((s) => s.id === id)!;
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const frames = fixtures
  .map(([id, path, html, toggles = {}]) => {
    const css = plan(rules, { ...defaults, toggles }, site(id), path).css;
    return `<iframe title="${id} ${path}" srcdoc="${escape(`<style>${css}</style>${html}`)}"></iframe>`;
  })
  .join("\n");

const page = `<!doctype html><meta charset="utf-8"><title>CSS fixtures</title>
<body style="font: 15px monospace">${frames}<div id="out"></div>
<script>
onload = () => {
  let pass = 0;
  const failures = [];
  for (const frame of document.querySelectorAll("iframe")) {
    for (const el of frame.contentDocument.querySelectorAll("[data-expect]")) {
      const hidden = el.getClientRects().length === 0;
      if ((el.dataset.expect === "hide") === hidden) pass++;
      else failures.push(frame.title + ": expected " + el.dataset.expect + ": " + el.outerHTML.slice(0, 100));
    }
    frame.hidden = true;
  }
  const out = document.getElementById("out");
  out.innerHTML = "<h2>" + pass + " pass, " + failures.length + " fail</h2>";
  for (const f of failures) out.append(Object.assign(document.createElement("p"), { textContent: f, style: "color: red" }));
};
</script>`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/css-fixtures.html", page);
console.log("wrote dist/css-fixtures.html");
