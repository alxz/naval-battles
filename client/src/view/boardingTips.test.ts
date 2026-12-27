import { describe, expect, it } from 'vitest';
import { tipBox, tipText, wrapWords } from './boardingTips';
import type { TipKey } from './boardingTips';

const ALL: TipKey[] = [
  'ropes', 'boarders', 'snipers', 'holders', 'line1', 'line2', 'defSnipers', 'cutters', 'grape', 'grenades', 'armour', 'rum', 'nets',
  'cardRush', 'cardVolley', 'cardHold', 'pikes', 'cut', 'mastsD', 'board', 'guard', 'mastsA', 'men', 'aim',
  'auto', 'ransom', 'offer', 'leave', 'strike', 'ready', 'details', 'back', 'menu', 'sum', 'pay', 'fight', 'labels', 'letters', 'log', 'sound',
];

describe('M4e-5b boarding tips', () => {
  it('every control has a tip in capitals, with the numbers of the rules', () => {
    for (const k of ALL) {
      const t = tipText(k);
      expect(t.length).toBeGreaterThan(20);
      expect(t).toBe(t.toUpperCase());
    }
    expect(tipText('grenades')).toContain('+25%');
    expect(tipText('armour')).toContain('30%');
    expect(tipText('labels')).toContain('I+A = ICONS AND WORDS');
  });
  it('wraps by whole words within the width (8 px a letter here)', () => {
    const lines = wrapWords('ONE TWO THREE FOUR FIVE', 9 * 8, (s) => s.length * 8);
    expect(lines).toEqual(['ONE TWO', 'THREE', 'FOUR FIVE']);
    expect(wrapWords('A VERYLONGWORD B', 40, (s) => s.length * 8)).toEqual(['A', 'VERYLONGWORD', 'B']);
  });
  it('puts the box above the control, else below, inside the screen', () => {
    const screen = { w: 400, h: 240 };
    expect(tipBox({ x: 10, y: 200, w: 40, h: 20 }, 100, 30, screen)).toEqual({ x: 4, y: 166, w: 100, h: 30 });
    expect(tipBox({ x: 380, y: 10, w: 20, h: 10 }, 100, 30, screen)).toEqual({ x: 296, y: 24, w: 100, h: 30 });
  });
});
