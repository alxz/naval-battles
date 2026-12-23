// M4f-2 (your note 6 Dec): a phone locks its screen, turns, or sends the browser to the background, and the page may be
// thrown out of memory; when you come back it loads again and the battle was gone. Now the Solo battle is kept in the
// browser's session storage (it lives as long as the tab; it is gone when the tab is closed) every few seconds and when the
// page is hidden, and the page picks it up again at its start. Pure helpers: the storage is passed in, so the tests need no browser.
import { migrateLegacyPlayer } from '../sim/captains';
import type { World } from '../sim/types';

export const SESSION_KEY = 'naval.session';
export const SESSION_VERSION = 2; // LIFE-1: a battle kept before the fleet (9 bots, no names) is not resumed
/** Seconds (real time) between two saves while the battle runs. */
export const SAVE_EVERY_SECONDS = 4;
/** A save larger than this many characters is not written (the browser's limit is about 5 million). */
export const MAX_SAVE_CHARS = 3_500_000;
/** A save older than this is thrown away at the start (a forgotten tab). */
export const MAX_AGE_MS = 12 * 3600 * 1000;

/** What of the scene (not the world) a battle needs to go on. */
export interface SessionScene {
  seed: number;
  side?: string; // M4c-1: Side of the battle (older saves have none)
  navyNation?: string;
  goal: unknown; // GoalState or null (the scene gives it back as it is)
  battleStartedAt: string;
  charted?: string[]; // AUD-1a: the islands you found (older saves have none: only the big ones are on the chart then)
  log: string[]; // the battle log's lines (its summary counters start again)
  counts: { ballsFired: number; hullHits: number; enemyBalls: number; enemyHullHits: number; myDuelHullHits: number; sunkBy: number; capturedBy: number };
}

export interface SessionSnapshot {
  v: number;
  savedAt: number; // Date.now()
  world: World;
  scene: SessionScene;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The browser's session storage, or null where it is not there (it can throw in private windows). */
export function browserStorage(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** Write the battle. The version is written HERE and nowhere else (AUD-1a: the scene wrote 1, the reader wanted 2, and no battle ever came back). Returns false when it could not be kept (no storage, too big, the browser said no). */
export function saveSession(battle: Omit<SessionSnapshot, 'v'>, store: StorageLike | null = browserStorage()): boolean {
  if (!store) return false;
  try {
    const snapshot: SessionSnapshot = { ...battle, v: SESSION_VERSION };
    const text = JSON.stringify(snapshot);
    if (text.length > MAX_SAVE_CHARS) return false;
    store.setItem(SESSION_KEY, text);
    return true;
  } catch {
    return false;
  }
}

/** Is this parsed thing a battle we can go on with? */
export function validSnapshot(x: unknown, now: number): x is SessionSnapshot {
  if (typeof x !== 'object' || x === null) return false;
  const s = x as Partial<SessionSnapshot>;
  if (s.v !== SESSION_VERSION || typeof s.savedAt !== 'number' || now - s.savedAt > MAX_AGE_MS || now < s.savedAt - 60_000) return false;
  const w = s.world as Partial<World> | undefined;
  if (!w || !Array.isArray(w.ships) || w.ships.length === 0 || typeof w.tick !== 'number' || typeof w.rngState !== 'number') return false;
  if (w.arena !== undefined) return false; // the arena is not kept (it needs its code and runs for hours)
  const sc = s.scene as Partial<SessionScene> | undefined;
  return !!sc && typeof sc.seed === 'number' && Array.isArray(sc.log) && typeof sc.counts === 'object' && sc.counts !== null;
}

/** The kept battle, or null (nothing kept, damaged, old, or an arena). A bad one is removed. */
export function loadSession(store: StorageLike | null = browserStorage(), now: number = Date.now()): SessionSnapshot | null {
  if (!store) return null;
  try {
    const text = store.getItem(SESSION_KEY);
    if (text === null) return null;
    const parsed: unknown = JSON.parse(text);
    if (validSnapshot(parsed, now)) {
      migrateLegacyPlayer(parsed.world); // MP-1: a battle saved before MP-1 has one player; now it is a list of one captain
      return parsed;
    }
    store.removeItem(SESSION_KEY);
  } catch {
    try {
      store.removeItem(SESSION_KEY);
    } catch {
      // nothing more to do
    }
  }
  return null;
}

/** The battle is over (or a new one starts): forget the kept one. */
export function clearSession(store: StorageLike | null = browserStorage()): void {
  try {
    store?.removeItem(SESSION_KEY);
  } catch {
    // nothing more to do
  }
}

/** Is there a battle to go on with? (The start page skips the splash then.) */
export function hasSession(store: StorageLike | null = browserStorage(), now: number = Date.now()): boolean {
  return loadSession(store, now) !== null;
}
