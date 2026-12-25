// GH-1 (your design 25 Dec): the number of shots goes inside the frame of the shot kind: a number, 0 when none are left, the sign of
// infinity for round shot (it is not counted). The pixel fonts of the game have no infinity sign, so it is drawn from pixels. Pure.
import type { AmmoSlot } from './ammoIcons';

/** The infinity sign as pixel rows ('#' = lit): 9 wide, 5 high. */
export const INFINITY_ROWS: readonly string[] = ['.##...##.', '#..#.#..#', '#...#...#', '#..#.#..#', '.##...##.'];

export const INFINITY_SIZE = { w: 9, h: 5 };

/** The lit pixels of the infinity sign. */
export function infinityPixels(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  INFINITY_ROWS.forEach((row, y) => [...row].forEach((c, x) => c === '#' && out.push({ x, y })));
  return out;
}

/** The biggest number the frame shows (two digits fit). */
export const BADGE_MAX = 99;

export interface AmmoBadge {
  /** Round shot: draw the infinity sign. */
  infinite: boolean;
  /** The number to write ('' when infinite). */
  text: string;
  /** None left. */
  empty: boolean;
}

/** What goes into the frame of a slot. An uncounted kind (count '') is infinite. */
export function ammoBadge(slot: Pick<AmmoSlot, 'count' | 'empty'>): AmmoBadge {
  if (slot.count === '') return { infinite: true, text: '', empty: false };
  const n = Math.min(BADGE_MAX, Math.max(0, Number(slot.count) || 0));
  return { infinite: false, text: String(n), empty: slot.empty || n === 0 };
}
