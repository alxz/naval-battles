import { describe, expect, it } from 'vitest';
import { coinsFor, rewardPicture } from './rewardPicture';

const opaque = (p: { rgba: Uint8ClampedArray }): number => {
  let n = 0;
  for (let i = 3; i < p.rgba.length; i += 4) if (p.rgba[i]! > 0) n++;
  return n;
};

describe('GN-2d: the reward picture', () => {
  it('more gold makes more coins, within 3 .. 45', () => {
    expect(coinsFor(0)).toBe(3);
    expect(coinsFor(500)).toBe(20);
    expect(coinsFor(99999)).toBe(45);
    expect(coinsFor(Number.NaN)).toBe(3);
  });
  it('a bigger pay paints a bigger pile', () => {
    expect(opaque(rewardPicture(900, 0, false))).toBeGreaterThan(opaque(rewardPicture(100, 0, false)));
  });
  it('night and day lay a different table', () => {
    const day = rewardPicture(300, 0);
    const night = rewardPicture(300, 1);
    expect(day.width).toBe(72);
    expect(Array.from(day.rgba).join(',')).not.toBe(Array.from(night.rgba).join(','));
  });
});
