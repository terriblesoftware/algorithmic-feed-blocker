// The settings lock, for the popup and the manager page. Which changes it refuses is decided
// by `loosens` in core; the pages disable those controls. This module hashes and checks PINs
// and keeps the shared "unlocked for a few minutes" state.
import { loosens } from "./core.ts";
import { rules, sites } from "./sites.ts";
import type { Lock, Settings } from "./types.ts";

const ITERATIONS = 600_000; // PBKDF2-SHA-256; about a quarter of a second per guess
export const UNLOCK_MIN = 5; // default length of a temporary unlock
export const MIN_PIN = 4;

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const derive = async (pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<string> => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return toB64(new Uint8Array(bits));
};

export const makeLock = async (pin: string): Promise<Lock> => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: toB64(salt), hash: await derive(pin, salt, ITERATIONS), iterations: ITERATIONS };
};

export const checkPin = async (lock: Lock, pin: string): Promise<boolean> => {
  try {
    return (await derive(pin, fromB64(lock.salt), lock.iterations)) === lock.hash;
  } catch {
    return false;
  }
};

// A temporary unlock is shared by every extension page through storage.session, which
// Firefox clears when it quits.
let until = 0;
export const unlockedUntil = (): number => (Date.now() < until ? until : 0);
// Both also update `until` right away: the change event arrives later, and the caller may save next.
export const relock = (): Promise<void> => browser.storage.session.set({ unlockedUntil: (until = 0) });
export const unlockFor = (minutes: number) => browser.storage.session.set({ unlockedUntil: (until = Date.now() + minutes * 60_000) });

// Calls `onChange` whenever the page is unlocked or locks again (including when time runs out).
export const watchUnlock = async (onChange: () => void): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const set = (value: unknown) => {
    until = typeof value === "number" ? value : 0;
    clearTimeout(timer);
    if (unlockedUntil()) timer = setTimeout(onChange, until - Date.now() + 50);
    onChange();
  };
  browser.storage.onChanged.addListener((changes, area) => {
    const change = changes.unlockedUntil as { newValue?: unknown } | undefined;
    if (area === "session" && change) set(change.newValue);
  });
  try {
    set((await browser.storage.session.get({ unlockedUntil: 0 })).unlockedUntil);
  } catch {
    set(0);
  }
};

// Whether the settings are locked right now.
export const isLocked = (s: Settings): boolean => !!s.lock && !unlockedUntil();

// Whether the lock refuses saving `next` over `prev`: it's locked and `next` could block less.
export const refuses = (prev: Settings, next: Settings): boolean => isLocked(prev) && loosens(prev, next, rules, sites);
