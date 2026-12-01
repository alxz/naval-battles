// Christmas skin (3l, outside M3b, D37: a small first version). Pure rules: when the season is on,
// which ships carry snow and a wreath, and where the lights of a garland sit. Scenes/Christmas.ts draws them.
// Look only: nothing here touches the simulation, so no sim number or replay depends on the date.

/** Local date from 1 December to 7 January (both included) turns the skin on. `month` is 0-11, like Date.getMonth(). */
export function isChristmasSeason(month: number, day: number): boolean {
  return (month === 11 && day >= 1) || (month === 0 && day <= 7);
}

export function isChristmasNow(now: Date = new Date()): boolean {
  return isChristmasSeason(now.getMonth(), now.getDate());
}

/** Integer-only hash (no Math.sin): the same on every browser. */
export function xmasHash(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

export const XMAS_SHIP_SHARE = 0.1;

/** 10% of the ships (at least one when there are any), chosen by the seed: the ones with the smallest hash. */
export function xmasShipIds(seed: number, ids: readonly number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const count = Math.max(1, Math.round(ids.length * XMAS_SHIP_SHARE));
  const ranked = [...ids].sort((p, q) => xmasHash(seed, p) - xmasHash(seed, q) || p - q);
  return new Set(ranked.slice(0, count));
}

/** Colours of the baubles and lights, in turn. */
export const XMAS_COLOURS: readonly number[] = [0xff4d4d, 0xffd24d, 0x4dd2ff, 0x6bff6b, 0xff7ad9];

/** Lights along a rectangle's edge: `count` points spaced evenly round the perimeter, `phase` 0..1 slides them. */
export function perimeterPoints(w: number, h: number, count: number, phase = 0): { x: number; y: number }[] {
  const per = 2 * (w + h);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    let d = ((i + phase) / count) * per;
    d -= Math.floor(d / per) * per;
    if (d < w) out.push({ x: d, y: 0 });
    else if (d < w + h) out.push({ x: w, y: d - w });
    else if (d < 2 * w + h) out.push({ x: w - (d - w - h), y: h });
    else out.push({ x: 0, y: h - (d - 2 * w - h) });
  }
  return out;
}

/** Whether light `i` is bright at `seconds`: a twinkle, three beats a second, each light out of step. */
export function lightOn(i: number, seconds: number): boolean {
  return ((Math.floor(seconds * 3) + (xmasHash(i, 7) & 1) + i) & 1) === 0;
}

/** The island drawn under snow for the holidays (3m). Any name from data/map.json; Acklins is the big one in the north. */
export const SNOW_ISLAND = 'Acklins';
