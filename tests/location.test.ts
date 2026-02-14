import test from "node:test";
import assert from "node:assert/strict";
import { getPathname } from "../src/location";
import { debugMatchPath } from "../src/siteRuntime";

test("getPathname normalizes trailing slashes", () => {
  (globalThis as any).location = { pathname: "/feed/explore/" };
  assert.equal(getPathname(), "/feed/explore");
});

test("getPathname returns root for empty path", () => {
  (globalThis as any).location = { pathname: "" };
  assert.equal(getPathname(), "/");
});

test("matchPath distinguishes exact and subpath globs", () => {
  assert.equal(debugMatchPath("/shorts", "/shorts"), true);
  assert.equal(debugMatchPath("/shorts", "/shorts/*"), false);
  assert.equal(debugMatchPath("/shorts/abc", "/shorts/*"), true);
  assert.equal(debugMatchPath("/shorts/abc/def", "/shorts/*"), false);
});

test("matchPath supports /** for base + subpaths", () => {
  assert.equal(debugMatchPath("/shorts", "/shorts/**"), true);
  assert.equal(debugMatchPath("/shorts/abc", "/shorts/**"), true);
});

test("matchPath supports single-segment wildcards", () => {
  assert.equal(debugMatchPath("/u/status/123", "/*/status/*"), true);
  assert.equal(debugMatchPath("/u/status/123/more", "/*/status/*"), false);
});
