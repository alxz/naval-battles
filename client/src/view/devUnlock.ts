// Audit of 5 Dec (D105): the developer's lock. The arena and the tuning panel (the gear) open only after the code of the day
// (view/arenaCode.ts). One right answer opens both, until the page is loaded again: the unlock lives in memory only, so a
// reload (or a new window) asks again. Every build asks, the dev build too; only the headless arena never comes here.

let unlocked = false;

/** Has the code of the day been given in this page? */
export function devUnlocked(): boolean {
  return unlocked;
}

/** The right code was given: the arena and the gear stay open until the page is reloaded. */
export function unlockDev(): void {
  unlocked = true;
}

/** For tests only: lock again. */
export function lockDevForTest(): void {
  unlocked = false;
}

/** MP-12b: the key under which a LAN page hands its unlock to the new tab it opens (one use, 30 s, the same day). */
export const HANDOFF_KEY = 'naval.devHandoff';
const HANDOFF_SECONDS = 30;

/** A storage like localStorage (tests pass a plain object). */
export interface SmallStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** MP-12b: an unlocked LAN page opens a new tab (arena, Solo): leave a short-lived note so that tab does not ask for the code again. */
export function handOffUnlock(store: SmallStore, day: string, nowMs: number): void {
  if (!unlocked) return;
  try {
    store.setItem(HANDOFF_KEY, JSON.stringify({ day, untilMs: nowMs + HANDOFF_SECONDS * 1000 }));
  } catch {
    // no storage: the new tab asks for the code
  }
}

/** MP-12b: the new tab takes the note (once): today's and fresh = unlocked. Returns whether it unlocked. */
export function takeHandOff(store: SmallStore, day: string, nowMs: number): boolean {
  try {
    const raw = store.getItem(HANDOFF_KEY);
    if (raw === null) return false;
    store.removeItem(HANDOFF_KEY);
    const note = JSON.parse(raw) as { day?: unknown; untilMs?: unknown };
    if (note.day !== day || typeof note.untilMs !== 'number' || nowMs > note.untilMs) return false;
    unlocked = true;
    return true;
  } catch {
    return false;
  }
}

/** MP-12b: the address of a new tab of the same game without the LAN join (`arena`: straight into the arena). */
export function soloAddress(href: string, arena: boolean): string {
  const url = new URL(href);
  url.search = arena ? '?arena' : '';
  url.hash = '';
  return url.toString();
}
