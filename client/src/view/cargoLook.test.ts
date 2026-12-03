import { describe, expect, it } from 'vitest';
import { crateCount, flotsamCount } from './cargoLook';

describe('cargo you can see (M4-3)', () => {
  it('crates beside the flag: none for an empty hold, 1-3 as it fills', () => {
    expect(crateCount(undefined)).toBe(0);
    expect(crateCount(0.02)).toBe(0);
    expect(crateCount(0.2)).toBe(1);
    expect(crateCount(0.5)).toBe(2);
    expect(crateCount(0.9)).toBe(3);
  });
  it('flotsam: 3 to 10 pieces by how much went over', () => {
    expect(flotsamCount(0.05)).toBe(3);
    expect(flotsamCount(0.5)).toBe(6);
    expect(flotsamCount(1)).toBe(10);
  });
});
