import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetLetters, letters, onLetters, scaleStep, setLetters, setSmallLetters } from './letters';
import { messageSize, setMessageSize } from './messageSize';
import { pixelLayout } from './pixelLayout';
import { uiSize } from './uiSize';

describe('UI-11: one size of letters', () => {
  afterEach(() => forgetLetters());

  it('is NORMAL at first; every window and the phone read the same one', () => {
    expect([letters(), messageSize(), uiSize()]).toEqual([1, 'large', 'big']);
    setLetters(0);
    expect([letters(), messageSize(), uiSize()]).toEqual([0, 'normal', 'standard']);
  });

  it('a switch with two places goes back to the size you had', () => {
    setLetters(2);
    setMessageSize('normal');
    expect(letters()).toBe(0);
    setMessageSize('large');
    expect(letters()).toBe(2);
    setSmallLetters(false);
    expect(letters()).toBe(2);
  });

  it('tells the windows, once for a change', () => {
    const f = vi.fn();
    const stop = onLetters(f);
    setLetters(2);
    setLetters(2);
    expect(f).toHaveBeenCalledTimes(1);
    stop();
    setLetters(1);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('LARGE makes a fight screen bigger on every device; SMALL makes the picture smaller on a phone', () => {
    expect([0, 1, 2].map((s) => scaleStep(s as 0 | 1 | 2, true, false))).toEqual([0, 0, -1]);
    expect([0, 1, 2].map((s) => scaleStep(s as 0 | 1 | 2, true, true))).toEqual([1, 0, -1]);
    expect([0, 1, 2].map((s) => scaleStep(s as 0 | 1 | 2, false, false))).toEqual([0, 0, 0]);
    expect([0, 1, 2].map((s) => scaleStep(s as 0 | 1 | 2, false, true))).toEqual([1, 0, 0]);
    const pc = (step: number): number => pixelLayout(1920, 1080, 1, 400, 300, step).pixelScale;
    expect([pc(0), pc(-1)]).toEqual([3, 4]);
    const phone = pixelLayout(844, 390, 2, 240, 0, -1);
    expect([phone.pixelScale, phone.width, phone.height]).toEqual([4, 422, 195]);
    expect(pixelLayout(568, 320, 2, 240, 0, -1).pixelScale).toBe(3); // no room for larger ones: as usual
  });
});
