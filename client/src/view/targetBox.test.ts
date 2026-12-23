import { describe, expect, it } from 'vitest';
import { targetBox } from './targetBox';

const rows: [string, string][] = Array.from({ length: 9 }, () => ['SPEED', '6 M/S NOW, UP TO ABOUT 9']);

describe('the window of a target', () => {
  it('large letters are twice the small ones and the window grows', () => {
    const small = targetBox(640, 400, rows, true, false, 'BRIGANTINE');
    const large = targetBox(640, 400, rows, true, true, 'BRIGANTINE');
    expect([small.textPx, large.textPx]).toEqual([8, 16]);
    expect(large.w).toBeGreaterThan(small.w);
    expect(large.h).toBeGreaterThan(small.h);
  });
  it('the large window fits a phone (240 high) with every row', () => {
    const box = targetBox(519, 240, rows, true, true, 'BRIGANTINE');
    expect(box.textPx).toBe(16);
    expect(box.h).toBeLessThanOrEqual(236);
  });
  it('a screen too small for them keeps the small letters', () => {
    expect(targetBox(300, 180, rows, true, true, 'SLOOP').textPx).toBe(8);
  });
});
