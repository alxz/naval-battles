import { describe, expect, it } from 'vitest';
import { GUN_DISC_INSET, GUN_RING_R, gunRing } from './gunDots';

describe('GN-2b: the ring of gun circles', () => {
  it('the first gun is at the top, all lie on the ring, none overlap even with 12 guns', () => {
    for (const n of [1, 4, 6, 12]) {
      const r = gunRing(n);
      expect(r.length).toBe(n);
      expect(r[0]!.dy).toBeCloseTo(-GUN_RING_R);
      for (const d of r) expect(Math.hypot(d.dx, d.dy)).toBeCloseTo(GUN_RING_R);
    }
    const r12 = gunRing(12);
    expect(Math.hypot(r12[0]!.dx - r12[1]!.dx, r12[0]!.dy - r12[1]!.dy)).toBeGreaterThan(7);
  });
  it('the ring fits inside the panel edge', () => expect(GUN_DISC_INSET - GUN_RING_R - 3.5).toBeGreaterThan(0));
  it('no guns: nothing', () => expect(gunRing(0)).toEqual([]));
});
