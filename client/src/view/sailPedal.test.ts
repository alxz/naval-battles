import { describe, expect, it } from 'vitest';
import { sailPedal } from './sailPedal';

describe('sailPedal', () => {
  it('nothing held: the timer is reset', () => {
    expect(sailPedal(1, 0, 0.5, 0.016, 0.25, 0.5)).toEqual({ held: 0, level: null });
  });
  it('a short hold changes nothing (the tap step is made on the press)', () => {
    expect(sailPedal(0.1, 1, 0.5, 0.05, 0.25, 0.5).level).toBeNull();
  });
  it('held longer than the delay: the sails climb at perSecond', () => {
    const r = sailPedal(0.3, 1, 0.5, 0.2, 0.25, 0.5);
    expect(r.level).toBeCloseTo(0.6, 9);
  });
  it('held down it lowers, and stops at 0 and at 1', () => {
    expect(sailPedal(1, -1, 0.05, 0.2, 0.25, 0.5).level).toBe(0);
    expect(sailPedal(1, -1, 0, 0.2, 0.25, 0.5).level).toBeNull();
    expect(sailPedal(1, 1, 0.98, 0.2, 0.25, 0.5).level).toBe(1);
    expect(sailPedal(1, 1, 1, 0.2, 0.25, 0.5).level).toBeNull();
  });
});
