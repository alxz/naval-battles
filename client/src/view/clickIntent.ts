// HC-1 (your idea 20 Dec): what a single click (or tap) on the sea means when the click steers. Pure.
//
//   a target (an enemy ship, a shore or village gun, a legend) that the guns can reach -> FIRE at it
//   a target out of the arc or out of range                                            -> COURSE towards it (close in)
//   a friend                                                                           -> COURSE towards her (never fire)
//   open sea                                                                           -> COURSE that way
//
// A double click fires at the point; SHIFT + click is the settled shot; the right button fires one gun (as before).

export type ClickTarget = { kind: 'foe'; id: number; x: number; y: number } | { kind: 'thing'; x: number; y: number } | { kind: 'ally'; id: number; x: number; y: number } | null;

/** planAimedFire's reason for the target ('ok', 'arc', 'range', 'reload', 'crew'), or null when there is no target. */
export type AimReason = 'ok' | 'arc' | 'range' | 'reload' | 'crew' | string | null;

export type ClickIntent = 'fire' | 'courseToTarget' | 'course';

export function clickIntent(target: ClickTarget, reason: AimReason): ClickIntent {
  if (!target) return 'course';
  if (target.kind === 'ally') return 'courseToTarget';
  // Out of the arc or out of range: close in. Reloading or short of gunners: still a shot (the note says why it does not go off), so
  // the ship never swings her broadside away from an enemy she is fighting.
  return reason === 'arc' || reason === 'range' ? 'courseToTarget' : 'fire';
}

export type ClickMode = 'course' | 'fire';
const KEY = 'csg.clickMode';

/** The player's choice (pause window): a click steers (HC-1, default) or fires (GN). Kept in the browser. */
export function loadClickMode(): ClickMode {
  try {
    return window.localStorage.getItem(KEY) === 'fire' ? 'fire' : 'course';
  } catch {
    return 'course';
  }
}

export function saveClickMode(mode: ClickMode): void {
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    // private mode: the choice lasts until the page reloads
  }
}
