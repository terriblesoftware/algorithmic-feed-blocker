import { setAttr, removeNodes } from "../dom";

export function handleReddit(): string {
  const path = (location.pathname || "/").replace(/\/+$/, "") || "/";
  const frontRoots = ["/", "/best", "/hot", "/new", "/top", "/rising"];
  const isFront = frontRoots.includes(path) || path.startsWith("/r/all") || path.startsWith("/r/popular");
  setAttr("data-algoblock-reddit-home", isFront);
  if (isFront) removeNodes("#main-content");
  return isFront ? "Front page blocked." : "";
}
