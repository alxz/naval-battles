import { describe, expect, it } from 'vitest';
import { gunDotLayout } from './gunDots';

describe('GN-2: gun dots layout', () => {
  it('a sloop has one row of 4, a frigate two rows of 6', () => {
    const sloop = gunDotLayout(4, 1);
    expect(new Set(sloop.map((d) => d.dy)).size).toBe(1);
    const frigate = gunDotLayout(12, 1);
    expect(new Set(frigate.map((d) => d.dy)).size).toBe(2);
    expect(Math.max(...frigate.map((d) => d.dx))).toBeLessThanOrEqual(35);
  });
  it('no guns: nothing', () => expect(gunDotLayout(0, 1)).toEqual([]));
});
