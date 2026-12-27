import { describe, expect, it } from 'vitest';
import { TEXT_SIZE_LABELS, nextTextSize, stepTextSize } from './textSize';

describe('three sizes of letters', () => {
  it('the switch goes round: small, middle, large; the wheel stops at the ends', () => {
    expect([nextTextSize(0), nextTextSize(1), nextTextSize(2)]).toEqual([1, 2, 0]);
    expect([stepTextSize(0, -3), stepTextSize(1, 2), stepTextSize(2, 1)]).toEqual([0, 2, 2]);
    expect(new Set(TEXT_SIZE_LABELS).size).toBe(3);
  });
});
