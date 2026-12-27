import { describe, expect, it } from 'vitest';
import { forgetLetters } from './letters';
import { messageSize, setMessageSize, toastBox } from './messageSize';

const LINE = 'A WHIRLPOOL OPENS IN 20 SECONDS, ABOUT 1500 M AHEAD, 1.5 K NORTH OF PORT ROYAL: KEEP AWAY!';

describe('LS-5b message scrolls', () => {
  it('large letters on a computer screen fit into 70% x 60%', () => {
    const b = toastBox('large', 550, 320, 'WHIRLPOOL', LINE);
    expect(b.linePx).toBe(16);
    expect(b.w).toBeLessThanOrEqual(Math.floor(550 * 0.7));
    expect(b.h).toBeLessThanOrEqual(Math.floor(320 * 0.6));
  });
  it('on a small phone screen the letters step down to 8 px rather than overflow', () => {
    const b = toastBox('large', 420, 240, 'WHIRLPOOL', LINE);
    expect(b.h).toBeLessThanOrEqual(Math.floor(240 * 0.6));
  });
  it('normal letters are 8 px and the scroll is smaller', () => {
    const n = toastBox('normal', 550, 320, 'SNOW', LINE);
    const l = toastBox('large', 550, 320, 'SNOW', LINE);
    expect(n.linePx).toBe(8);
    expect(n.h).toBeLessThan(l.h);
  });
  it('the choice is kept (large by default)', () => {
    forgetLetters();
    expect(messageSize()).toBe('large');
    setMessageSize('normal');
    expect(messageSize()).toBe('normal');
    setMessageSize('large');
  });
});
