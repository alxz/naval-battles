// M4d-3 (your wish 4 Dec): on a phone the sails and the gun elevation are narrow vertical strips with notches you drag
// (instead of "+" and "-" buttons). Pure: places, values, notches.
import type { Rect } from './hudLayout';
import { touchButtonRects } from './hudLayout';

export type StripName = 'sails' | 'guns';

/** The notches of the sail strip: share of full sail. */
export const SAIL_NOTCHES: readonly number[] = [0, 0.25, 0.5, 0.75, 1];
/** The ranges (m) the gun strip has notches at. */
export const GUN_NOTCH_RANGES: readonly number[] = [100, 200, 300, 400];
/** A value this close to a notch (share of the strip) snaps to it. */
export const SNAP = 0.045;

/** The strip's rectangle: the two button places of that side joined (sails: the left column, guns: the right column). */
export function stripRect(width: number, height: number, name: StripName): Rect {
  const b = touchButtonRects(width, height);
  const top = name === 'sails' ? b.sailsMore : b.gunsUp;
  const bottom = name === 'sails' ? b.sailsLess : b.gunsDown;
  return { x: top.x, y: top.y, w: top.w, h: bottom.y + bottom.h - top.y };
}

/** The drawn track: a third of a button wide, centred in the touch area (the area stays wide so a thumb finds it). */
export function stripTrack(r: Rect, name: StripName = 'sails'): Rect {
  const w = Math.max(4, Math.round(r.w / 3));
  const gap = Math.max(2, Math.round((r.w / 2 - w) / 2)); // M4d-4: the track hugs the screen edge, the marker still fits
  return { x: name === 'sails' ? r.x + gap : r.x + r.w - w - gap, y: r.y, w, h: r.h };
}

/** The marker: half a button wide, 5 px thick, centred on the track. */
export function stripThumb(r: Rect, value: number, name: StripName = 'sails'): Rect {
  const t = stripTrack(r, name);
  const w = Math.max(6, Math.round(r.w / 2));
  return { x: t.x + Math.round((t.w - w) / 2), y: Math.round(stripY(r, value)) - 2, w, h: 5 };
}

/** The value 0 (bottom) .. 1 (top) for a finger at screen height `y`; the ends have a little room so they are easy to reach. */
export function stripValue(r: Rect, y: number): number {
  const pad = Math.min(8, r.h * 0.08);
  return Math.max(0, Math.min(1, 1 - (y - (r.y + pad)) / (r.h - 2 * pad)));
}

/** Screen height of a value on the strip (the inverse of stripValue). */
export function stripY(r: Rect, value: number): number {
  const pad = Math.min(8, r.h * 0.08);
  return r.y + pad + (1 - Math.max(0, Math.min(1, value))) * (r.h - 2 * pad);
}

/** The nearest notch when the value is within `tol` of one, else the value itself. */
export function snapToNotch(value: number, notches: readonly number[], tol = SNAP): number {
  let best = value;
  let bestD = tol;
  for (const n of notches) {
    const d = Math.abs(n - value);
    if (d <= bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

/** The elevation (degrees) that lands the shot `target` metres away; `rangeAt(deg)` is how far a shot goes at that elevation (grows with it). */
export function elevationForRange(rangeAt: (deg: number) => number, target: number, maxDeg: number): number {
  if (target >= rangeAt(maxDeg)) return maxDeg;
  if (target <= rangeAt(0)) return 0;
  let lo = 0;
  let hi = maxDeg;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (rangeAt(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The gun strip's notches: for every range the guns can reach, where it sits on the strip (0..1 of the maximum elevation). */
export function gunNotches(rangeAt: (deg: number) => number, maxDeg: number, ranges: readonly number[] = GUN_NOTCH_RANGES): { range: number; value: number }[] {
  const longest = rangeAt(maxDeg);
  return ranges.filter((r) => r < longest && r > rangeAt(0)).map((r) => ({ range: r, value: elevationForRange(rangeAt, r, maxDeg) / maxDeg }));
}
