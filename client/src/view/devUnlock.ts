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
