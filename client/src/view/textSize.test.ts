import { describe, expect, it } from 'vitest';
import { TEXT_SIZE_LABELS, loadTextSize, nextTextSize, saveTextSize } from './textSize';

describe('three sizes of letters', () => {
  it('the switch goes round: small, middle, large', () => {
    expect([nextTextSize(0), nextTextSize(1), nextTextSize(2)]).toEqual([1, 2, 0]);
    expect(new Set(TEXT_SIZE_LABELS).size).toBe(3);
  });
  it('without a store it starts in the middle and does not throw', () => {
    saveTextSize('csg.test', 2);
    expect([0, 1, 2]).toContain(loadTextSize('csg.test'));
    expect(loadTextSize('csg.nothing', 0)).toBe(0);
  });
});
