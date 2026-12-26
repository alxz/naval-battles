import { describe, expect, it } from 'vitest';
import { WHOLE, keepIn, lookCloser } from './closeLook';

describe('MOB-3b: a closer look', () => {
  it('the point under the fingers stays', () => {
    const v = lookCloser(WHOLE, 2, 100, 50, 400, 200, 3);
    expect((100 - v.x) / v.zoom).toBeCloseTo(100);
    expect((50 - v.y) / v.zoom).toBeCloseTo(50);
  });
  it('never smaller than the frame, never past the limit, no empty edge', () => {
    expect(lookCloser(WHOLE, 0.3, 10, 10, 400, 200, 3)).toEqual(WHOLE);
    expect(lookCloser(WHOLE, 9, 10, 10, 400, 200, 3).zoom).toBe(3);
    expect(keepIn({ zoom: 2, x: 50, y: -900 }, 400, 200, 3)).toEqual({ zoom: 2, x: 0, y: -200 });
  });
  it('back to the whole picture puts it straight', () => {
    expect(lookCloser({ zoom: 2, x: -300, y: -100 }, 1, 200, 100, 400, 200, 3)).toEqual({ zoom: 1, x: 0, y: 0 });
  });
});
