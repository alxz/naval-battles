// HC-8 (your wish 22 Dec): the movement pad of a touch screen: a round cross with four positions. Left and right hold the rudder, up sets more
// sail, down takes some in. One position at a time: a thumb that turns must not change the sails. Pure: no Phaser (scenes/MovePad.ts draws it).
import type { Rect } from './hudLayout';

export type PadDirection = 'left' | 'right' | 'up' | 'down';

/** The middle of the pad does nothing (a share of the radius). */
export const PAD_DEAD = 0.2;
/** A finger must be this much nearer to a neighbour's axis before the pad changes its mind (no flicker on the diagonal). */
export const PAD_STICKY = 1.25;

/** The position under a finger at (x, y); it may slide off the pad and still counts. `held`: the position it had a moment ago. */
export function padDirection(pad: Rect, x: number, y: number, held: PadDirection | null = null): PadDirection | null {
  const dx = x - (pad.x + pad.w / 2);
  const dy = y - (pad.y + pad.h / 2);
  if (Math.hypot(dx, dy) < (pad.w / 2) * PAD_DEAD) return null;
  const heldAcross = held === 'left' || held === 'right';
  const kx = held !== null && heldAcross ? PAD_STICKY : 1;
  const ky = held !== null && !heldAcross ? PAD_STICKY : 1;
  return Math.abs(dx) * kx >= Math.abs(dy) * ky ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}
