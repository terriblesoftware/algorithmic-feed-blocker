import test from "node:test";
import assert from "node:assert/strict";
import { getPathname } from "../src/location";

test("getPathname normalizes trailing slashes", () => {
  (globalThis as any).location = { pathname: "/feed/explore/" };
  assert.equal(getPathname(), "/feed/explore");
});

test("getPathname returns root for empty path", () => {
  (globalThis as any).location = { pathname: "" };
  assert.equal(getPathname(), "/");
});
