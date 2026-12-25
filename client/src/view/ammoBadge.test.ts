import { describe, expect, it } from 'vitest';
import { ammoBadge, infinityPixels, INFINITY_ROWS, INFINITY_SIZE } from './ammoBadge';

describe('ammoBadge (GH-1)', () => {
  it('round shot (no count) is infinite', () => {
    expect(ammoBadge({ count: '', empty: false })).toEqual({ infinite: true, text: '', empty: false });
  });
  it('a number goes into the frame, 0 is empty, a big one is cut at 99', () => {
    expect(ammoBadge({ count: '5', empty: false })).toEqual({ infinite: false, text: '5', empty: false });
    expect(ammoBadge({ count: '0', empty: true })).toEqual({ infinite: false, text: '0', empty: true });
    expect(ammoBadge({ count: '250', empty: false }).text).toBe('99');
  });
  it('the infinity sign is a clean pixel picture', () => {
    expect(INFINITY_ROWS.length).toBe(INFINITY_SIZE.h);
    for (const row of INFINITY_ROWS) expect(row.length).toBe(INFINITY_SIZE.w);
    expect(infinityPixels().length).toBeGreaterThan(10);
  });
});
