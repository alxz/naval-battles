// M4d-3 (your wish 4 Dec): on a phone the gun elevation is a narrow vertical strip with notches you drag. (HC-8: the sail strip went: the
// movement pad sets the sails.) Pure: places, values, notches.
import type { Rect } from './hudLayout';
import { touchButtonRects } from './hudLayout';

/** The ranges (m) the gun strip has notches at. */
export const GUN_NOTCH_RANGES: readonly number[] = [100, 200, 300, 400];
/** The strip's rectangle at the right edge, above the fire cross. */
export function stripRect(width: number, height: number): Rect {
  const b = touchButtonRects(width, height);
  return { x: b.gunsUp.x, y: b.gunsUp.y, w: b.gunsUp.w, h: b.gunsDown.y + b.gunsDown.h - b.gunsUp.y };
}

/** The drawn track: a third of the touch area, at the screen edge (the area stays wide so a thumb finds it). */
export function stripTrack(r: Rect): Rect {
  const w = Math.max(4, Math.round(r.w / 3));
  const gap = Math.max(2, Math.round((r.w / 2 - w) / 2)); // M4d-4: the track hugs the screen edge, the marker still fits
  return { x: r.x + r.w - w - gap, y: r.y, w, h: r.h };
}

/** The marker: half a touch area wide, 5 px thick, centred on the track. */
export function stripThumb(r: Rect, value: number): Rect {
  const t = stripTrack(r);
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
