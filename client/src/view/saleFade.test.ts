import { describe, expect, it } from 'vitest';
import { appearAt, arenaSaleAlpha, saleAlpha, saleDone } from './saleFade';

const f = { meltSeconds: 2, hiddenSeconds: 1, appearSeconds: 1.5 };

describe('auction 2: the sold ship melts and comes back', () => {
  it('melts, hides, appears', () => {
    expect(saleAlpha(0, f)).toBe(1);
    expect(saleAlpha(1, f)).toBeCloseTo(0.5);
    expect(saleAlpha(2.5, f)).toBe(0);
    expect(appearAt(f)).toBe(3);
    expect(saleAlpha(3.75, f)).toBeCloseTo(0.5);
    expect(saleAlpha(10, f)).toBe(1);
    expect(saleDone(4.4, f)).toBe(false);
    expect(saleDone(4.5, f)).toBe(true);
  });
  it('the arena: melts and stays hidden until the ship is given back elsewhere', () => {
    expect(arenaSaleAlpha(1, 0, f, 200, 60)).toBeCloseTo(0.5);
    expect(arenaSaleAlpha(10, 0, f, 200, 60)).toBe(0);
    expect(arenaSaleAlpha(10, 900, f, 200, 60)).toBe(1);
    expect(arenaSaleAlpha(61, 0, f, 200, 60)).toBe(1);
  });
});
