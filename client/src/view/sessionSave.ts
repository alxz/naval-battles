// M4f-2 (your note 6 Dec): a phone locks its screen, turns, or sends the browser to the background, and the page may be
// thrown out of memory; when you come back it loads again and the battle was gone. Now the Solo battle is kept in the
// browser's session storage (it lives as long as the tab; it is gone when the tab is closed) every few seconds and when the
// page is hidden, and the page picks it up again at its start. Pure helpers: the storage is passed in, so the tests need no browser.
import { migrateLegacyPlayer } from '../sim/captains';
import { addNewVillages } from '../sim/villages';
import type { World } from '../sim/types';

export const SESSION_KEY = 'naval.session';
/** VB-1f: the last Solo battle, in the memory that lives on when the browser itself is closed (an iPad does that in its sleep). */
export const LAST_KEY = 'naval.lastBattle';
export const LAST_MAX_AGE_MS = 14 * 24 * 3600 * 1000;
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
  fights?: string[]; // LOG-1: the reports of the fights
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

/** VB-1f: the browser's lasting storage, or null. */
export function lastingStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** VB-1f: a store that keeps the last battle under its own key (the same helpers read and write it). */
export function lastBattleStore(store: StorageLike | null = lastingStorage()): StorageLike | null {
  return store && { getItem: () => store.getItem(LAST_KEY), setItem: (_k, v) => store.setItem(LAST_KEY, v), removeItem: () => store.removeItem(LAST_KEY) };
}

/** The last battle to go on with from the title screen, or null. */
export function loadLast(store: StorageLike | null = lastingStorage(), now: number = Date.now()): SessionSnapshot | null {
  return loadSession(lastBattleStore(store), now, LAST_MAX_AGE_MS);
}

/** The words under the button CONTINUE: how long the battle has run, and when it was left. */
export function lastBattleWords(s: SessionSnapshot, now: number = Date.now()): string {
  const min = Math.floor(s.world.tick / 1800);
  const ago = Math.max(0, Math.round((now - s.savedAt) / 60000));
  const when = ago < 2 ? 'JUST NOW' : ago < 90 ? `${ago} MIN AGO` : ago < 48 * 60 ? `${Math.round(ago / 60)} H AGO` : `${Math.round(ago / 1440)} DAYS AGO`;
  return `${min} MIN AT SEA, LEFT ${when}`;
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
export function validSnapshot(x: unknown, now: number, maxAge: number = MAX_AGE_MS): x is SessionSnapshot {
  if (typeof x !== 'object' || x === null) return false;
  const s = x as Partial<SessionSnapshot>;
  if (s.v !== SESSION_VERSION || typeof s.savedAt !== 'number' || now - s.savedAt > maxAge || now < s.savedAt - 60_000) return false;
  const w = s.world as Partial<World> | undefined;
  if (!w || !Array.isArray(w.ships) || w.ships.length === 0 || typeof w.tick !== 'number' || typeof w.rngState !== 'number') return false;
  if (w.arena !== undefined) return false; // the arena is not kept (it needs its code and runs for hours)
  const sc = s.scene as Partial<SessionScene> | undefined;
  return !!sc && typeof sc.seed === 'number' && Array.isArray(sc.log) && typeof sc.counts === 'object' && sc.counts !== null;
}

/** The kept battle, or null (nothing kept, damaged, old, or an arena). A bad one is removed. */
export function loadSession(store: StorageLike | null = browserStorage(), now: number = Date.now(), maxAge: number = MAX_AGE_MS): SessionSnapshot | null {
  if (!store) return null;
  try {
    const text = store.getItem(SESSION_KEY);
    if (text === null) return null;
    const parsed: unknown = JSON.parse(text);
    if (validSnapshot(parsed, now, maxAge)) {
      migrateLegacyPlayer(parsed.world); // MP-1: a battle saved before MP-1 has one player; now it is a list of one captain
      addNewVillages(parsed.world, parsed.scene.seed); // LOG-1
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
