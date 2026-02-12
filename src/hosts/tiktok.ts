import { setAttr, stopMedia } from "../dom";

export function handleTikTok(): string {
  const path = (location.pathname || "/").replace(/\/+$/, "");
  const isForYou = path === "" || path === "/" || path.startsWith("/foryou");
  setAttr("data-algoblock-tiktok-recs", isForYou);
  if (isForYou) stopMedia("video, audio, canvas");
  return isForYou ? "For You blocked." : "";
}
