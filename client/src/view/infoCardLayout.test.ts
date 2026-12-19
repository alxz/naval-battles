import { describe, expect, it } from 'vitest';
import { infoCardBox, scrolled } from './infoCardLayout';

const LONG = 'THE OLD HANDS SAY: SINK HER IN THREE MINUTES AND THE CURSE IS BROKEN; MISS THAT, AND TEN MINUTES OF HUNTING FOLLOW. '.repeat(6);

describe('the card of the legends (LS-7)', () => {
  it('large letters are bigger and show fewer lines than small ones', () => {
    const big = infoCardBox('large', 550, 320, 'THE FLYING DUTCHMAN!', LONG, 68, true);
    const small = infoCardBox('normal', 550, 320, 'THE FLYING DUTCHMAN!', LONG, 68, true);
    expect(big.px).toBe(16);
    expect(small.px).toBe(8);
    expect(big.fit).toBeLessThan(small.fit);
  });
  it('a long text scrolls: fewer lines fit than there are, and the card stays inside 60% of the height', () => {
    const b = infoCardBox('large', 550, 320, 'THE FLYING DUTCHMAN!', LONG, 0, true);
    expect(b.lines.length).toBeGreaterThan(b.fit);
    expect(b.h).toBeLessThanOrEqual(Math.floor(320 * 0.6) + 20);
    expect(b.w).toBeLessThanOrEqual(495);
  });
  it('a short text needs no scroll', () => {
    const b = infoCardBox('normal', 550, 320, 'JOB', 'ONE SHORT LINE', 0, false);
    expect(b.fit).toBe(b.lines.length === 1 ? 2 : b.lines.length);
    expect(b.lines).toHaveLength(1);
  });
  it('scrolling stays inside the text', () => {
    expect(scrolled(0, -3, 10, 4)).toBe(0);
    expect(scrolled(0, 3, 10, 4)).toBe(3);
    expect(scrolled(5, 9, 10, 4)).toBe(6);
    expect(scrolled(0, 2, 3, 4)).toBe(0);
  });
});
