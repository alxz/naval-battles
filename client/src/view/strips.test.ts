import { describe, expect, it } from 'vitest';
import { overlaps, touchButtonRects } from './hudLayout';
import { elevationForRange, gunNotches, SAIL_NOTCHES, snapToNotch, stripRect, stripValue, stripY } from './strips';

describe('strips', () => {
  for (const [w, h] of [[520, 240], [633, 292], [590, 410]] as const) {
    it(`${w}x${h}: both strips are tall, on the screen and clear of the fire buttons`, () => {
      const b = touchButtonRects(w, h);
      for (const name of ['sails', 'guns'] as const) {
        const r = stripRect(w, h, name);
        expect(r.h).toBeGreaterThan(r.w * 1.8);
        expect(r.x + r.w).toBeLessThanOrEqual(w);
        expect(r.y).toBeGreaterThanOrEqual(0);
        for (const k of ['rudderLeft', 'rudderRight', 'firePort', 'fireStarboard'] as const) expect(overlaps(r, b[k])).toBe(false);
      }
    });
  }

  it('value and place agree, and the ends are reachable', () => {
    const r = stripRect(520, 240, 'sails');
    expect(stripValue(r, r.y - 20)).toBe(1);
    expect(stripValue(r, r.y + r.h + 20)).toBe(0);
    for (const v of [0, 0.3, 0.5, 1]) expect(stripValue(r, stripY(r, v))).toBeCloseTo(v, 5);
  });

  it('snaps to a notch only when close', () => {
    expect(snapToNotch(0.27, SAIL_NOTCHES)).toBe(0.25);
    expect(snapToNotch(0.33, SAIL_NOTCHES)).toBeCloseTo(0.33);
    expect(snapToNotch(0.98, SAIL_NOTCHES)).toBe(1);
  });

  it('finds the elevation for a range and the notches of a gun that reaches 450 m', () => {
    const rangeAt = (deg: number): number => 45 * deg; // 10 degrees: 450 m
    expect(elevationForRange(rangeAt, 225, 10)).toBeCloseTo(5, 2);
    expect(elevationForRange(rangeAt, 900, 10)).toBe(10);
    const n = gunNotches(rangeAt, 10);
    expect(n.map((x) => x.range)).toEqual([100, 200, 300, 400]);
    expect(n[0]!.value).toBeCloseTo(100 / 450, 2);
    expect(gunNotches((d) => 20 * d, 10).map((x) => x.range)).toEqual([100]); // a short gun: 200 m at most
  });
});

import { stripTrack, stripThumb } from './strips';
describe('strip drawing', () => {
  it('track is a third of the area, thumb half, both centred', () => {
    const r = { x: 10, y: 20, w: 36, h: 100 };
    const t = stripTrack(r, 'sails');
    expect(t.w).toBe(12);
    expect(t.x - r.x).toBeLessThan(5);
    const g = stripTrack(r, 'guns');
    expect(r.x + r.w - (g.x + g.w)).toBeLessThan(5);
    const th = stripThumb(r, 0.5, 'sails');
    expect(th.w).toBe(18);
    expect(th.x + th.w / 2).toBe(t.x + t.w / 2);
    expect(th.w).toBeGreaterThan(t.w);
  });
});
