import { handleYouTube } from "./hosts/youtube";
import { handleX } from "./hosts/x";
import { handleReddit } from "./hosts/reddit";
import { handleTikTok } from "./hosts/tiktok";
import { handleInstagram } from "./hosts/instagram";

export type HostHandler = {
  id: string;
  match: (hostname: string) => boolean;
  primeFlags: string[];
  handle: () => string;
};

const hostMatchers: HostHandler[] = [
  {
    id: "x",
    match: (host) => /(^|\.)x\.com$/i.test(host) || /(^|\.)twitter\.com$/i.test(host),
    primeFlags: ["data-algoblock-x-for-you"],
    handle: handleX
  },
  {
    id: "reddit",
    match: (host) => /(^|\.)reddit\.com$/i.test(host),
    primeFlags: ["data-algoblock-reddit-home"],
    handle: handleReddit
  },
  {
    id: "youtube",
    match: (host) => /(^|\.)youtube\.com$/i.test(host),
    primeFlags: [
      "data-algoblock-youtube-home",
      "data-algoblock-youtube-watch",
      "data-algoblock-youtube-shorts"
    ],
    handle: handleYouTube
  },
  {
    id: "tiktok",
    match: (host) => /(^|\.)tiktok\.com$/i.test(host),
    primeFlags: ["data-algoblock-tiktok-recs"],
    handle: handleTikTok
  },
  {
    id: "instagram",
    match: (host) => /(^|\.)instagram\.com$/i.test(host),
    primeFlags: ["data-algoblock-instagram-feed"],
    handle: handleInstagram
  }
];

export const detectHost = (hostname: string): HostHandler | null =>
  hostMatchers.find((entry) => entry.match(hostname)) ?? null;

export const allHostFlags = Array.from(
  new Set(hostMatchers.flatMap((entry) => entry.primeFlags))
);
