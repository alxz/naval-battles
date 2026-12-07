// M4f-1: which way the view turns. true = the world turns around your ship, which stays in the middle with its
// bow to the north-east; false (the default since M4f-2, your test 6 Dec: it made you dizzy) = the world stands still and the ship turns (the old look). Kept in the browser
// (localStorage can throw in private windows: then it just stays in memory).

const KEY = 'naval.worldTurns';

let current: boolean | null = null;

export function worldTurns(): boolean {
  if (current !== null) return current;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  current = saved === 'yes';
  return current;
}

export function setWorldTurns(on: boolean): void {
  current = on;
  try {
    localStorage.setItem(KEY, on ? 'yes' : 'no');
  } catch {
    // Not saved; the choice lasts until the page closes.
  }
}

/** For tests: forget what was read. */
export function forgetWorldTurns(): void {
  current = null;
}
