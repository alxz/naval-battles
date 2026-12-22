// M4d-6 (your idea 4 Dec): a double tap (a phone) or a double click (a computer) on an enemy ship fires the gun side that
// points at it, with the elevation that reaches it. Pure: finding the double tap, the ship under it, and the side.
import { normalizeAngle } from '../sim/angles';
import { sideAngleRad } from '../sim/guns';
import type { Side } from '../sim/types';

/** Two taps this close in time (seconds) and place (px) make a double tap. */
export const DOUBLE_TAP_SECONDS = 0.4;
export const DOUBLE_TAP_PX = 36;
/** A ship counts as "under the finger" when its centre is this close (px). */
export const TAP_SHIP_PX = 34;

/** M4d-7: the elevation aims at this many times the distance (your tip 4 Dec: a shot a little far is more accurate). */
export const AIM_OVERSHOOT = 1.08;
/** M4d-7: on a phone the fire buttons show while a visible enemy is this close (m). */
export const FIRE_BUTTONS_RANGE_M = 700;
/** Audit 5 Dec (your rule): a double tap on the open sea shows the phone's fire buttons this long (s); while they show, the next one fires. */
export const SEA_TAP_SHOW_SECONDS = 10;

/** Audit 5 Dec: what a double tap on the open sea (no enemy under the finger) does on a touch screen. */
export function seaTapAction(fireButtonsShown: boolean): 'reveal' | 'fire' {
  return fireButtonsShown ? 'fire' : 'reveal';
}

export class DoubleTap {
  private last: { t: number; x: number; y: number } | null = null;

  /** A tap at time `t` (seconds), place (x, y): true when it is the second of a double tap (then the pair is used up). */
  tap(t: number, x: number, y: number): boolean {
    const l = this.last;
    if (l && t - l.t <= DOUBLE_TAP_SECONDS && Math.hypot(x - l.x, y - l.y) <= DOUBLE_TAP_PX) {
      this.last = null;
      return true;
    }
    this.last = { t, x, y };
    return false;
  }

  /** M4e-5c: forget the last tap (a pinch started). */
  reset(): void {
    this.last = null;
  }
}

/** The id of the nearest ship centre within `radiusPx` of the tap, or null. */
export function shipUnder(tapX: number, tapY: number, ships: readonly { id: number; x: number; y: number }[], radiusPx = TAP_SHIP_PX): number | null {
  let best: number | null = null;
  let bestD = radiusPx;
  for (const s of ships) {
    const d = Math.hypot(s.x - tapX, s.y - tapY);
    if (d <= bestD) {
      best = s.id;
      bestD = d;
    }
  }
  return best;
}

/** Of the `sides` available, the one whose line of fire is nearest to the bearing of the target. */
export function sideToward(headingRad: number, bearingRad: number, sides: readonly Side[]): Side | null {
  let best: Side | null = null;
  let bestD = Infinity;
  for (const side of sides) {
    const d = Math.abs(normalizeAngle(bearingRad - sideAngleRad(headingRad, side)));
    if (d < bestD) {
      best = side;
      bestD = d;
    }
  }
  return best;
}

/** HC-6 (your wish 21 Dec): on a phone a course needs a long press on the sea (a plain tap aims). Seconds held and the finger slop in pixels. */
export const COURSE_PRESS_SECONDS = 0.6;
export const COURSE_PRESS_SLOP_PX = 10;
