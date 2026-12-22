import { describe, expect, it } from 'vitest';
import howto from '../data/howto.json';
import { ABOUT } from './about';
import sidesJson from '../data/sides.json';
import { buttonWidth, howLayout, inside, sideLayout, titleLayout, wrapText } from './titleLayout';
import type { Rect } from './titleLayout';

const SIZES: [number, number][] = [[520, 240], [568, 240], [640, 400], [711, 400], [1000, 500], [400, 240]];

function within(r: Rect, w: number, h: number): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
}
function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('M4e-1 text wrapping', () => {
  it('breaks at spaces, never longer than the line, a long word is cut', () => {
    expect(wrapText('one two three', 7)).toEqual(['one two', 'three']);
    expect(wrapText('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrapText('', 5)).toEqual([]);
    for (const l of wrapText(ABOUT.tagline, 30)) expect(l.length).toBeLessThanOrEqual(30);
  });
});

describe('M4e-1 the splash layout fits every screen', () => {
  for (const [w, h] of SIZES) {
    it(`${w} x ${h}: plate, buttons and footer inside the screen, buttons clear of the plate and of each other`, () => {
      const l = titleLayout(w, h, ABOUT.title, ABOUT.tagline, ABOUT.goal, true);
      expect(within(l.plate, w, h)).toBe(true);
      for (const k of ['battle', 'how', 'arena', 'lan'] as const) {
        expect(within(l.buttons[k], w, h)).toBe(true);
        expect(overlap(l.buttons[k], l.plate)).toBe(false);
      }
      expect(overlap(l.buttons.battle, l.buttons.how)).toBe(false);
      expect(overlap(l.buttons.how, l.buttons.arena)).toBe(false);
      expect(overlap(l.buttons.arena, l.buttons.lan)).toBe(false);
      expect(l.footerY).toBeGreaterThan(l.buttons.lan.y + l.buttons.lan.h - 1);
    });
  }
  it('the title is one big line on a wide screen and two lines on a narrow one', () => {
    expect(titleLayout(711, 400, ABOUT.title, '', '', false).titleLines).toHaveLength(1);
    expect(titleLayout(711, 400, ABOUT.title, '', '', false).titleSize).toBe(24);
    const narrow = titleLayout(300, 240, ABOUT.title, '', '', false);
    expect(narrow.titleLines).toHaveLength(2);
    expect(narrow.titleLines.join(' ')).toContain('GUNPOWDER');
  });
  it('without the arena there are two buttons and the third is off screen', () => {
    const l = titleLayout(640, 400, ABOUT.title, ABOUT.tagline, ABOUT.goal, false);
    expect(l.buttons.arena.w).toBe(0);
    expect(l.buttons.lan.w).toBe(0);
    expect(l.buttons.battle.w).toBe(buttonWidth('TO BATTLE!'));
  });
  it('a tap inside a button is found by inside()', () => {
    const l = titleLayout(640, 400, ABOUT.title, ABOUT.tagline, ABOUT.goal, true);
    const b = l.buttons.how;
    expect(inside(b, b.x + 1, b.y + 1)).toBe(true);
    expect(inside(b, b.x - 1, b.y)).toBe(false);
  });
});

describe('M4e-1 the HOW screen', () => {
  it('the panel, BACK and the switch fit and do not overlap; the lines fit the width', () => {
    for (const [w, h] of SIZES) {
      const l = howLayout(w, h);
      for (const r of [l.panel, l.back, l.next, l.toggle]) expect(within(r, w, h)).toBe(true);
      expect(overlap(l.panel, l.back)).toBe(false);
      expect(overlap(l.back, l.toggle)).toBe(false);
      expect(overlap(l.back, l.next)).toBe(false);
      expect(overlap(l.next, l.toggle)).toBe(false);
      const longest = Math.max(...howto.pc.flat().map((s) => s.length), ...howto.touch.flat().map((s) => s.length), howto.goal.length / 2);
      if (w >= 520) expect(l.maxChars).toBeGreaterThanOrEqual(longest);
    }
  });
  it('the help lines fit a phone panel (24 lines of 11 px in 240 - 2 margins - a button row)', () => {
    const l = howLayout(520, 240);
    const lines = Math.max(...howto.touch.map((pg) => pg.length)) + wrapText(howto.goal, l.maxChars).length + 1;
    expect(lines * 11 + 16).toBeLessThanOrEqual(l.panel.h);
    const big = howLayout(640, 400); // a computer (logical height 400): the longest page of the key list
    const bigLines = Math.max(...howto.pc.map((pg) => pg.length)) + wrapText(howto.goal, big.maxChars).length + 1;
    expect(bigLines * 11 + 16).toBeLessThanOrEqual(big.panel.h);
  });
});

describe('sideLayout (M4c-1)', () => {
  const items = sidesJson.sides;
  it.each(SIZES)('at %i x %i every row, text and BACK lie inside the screen and do not overlap', (w, h) => {
    const l = sideLayout(w, h, items);
    expect(l.rows).toHaveLength(items.length);
    let prevBottom = 0;
    for (const r of l.rows) {
      expect(r.button.x).toBeGreaterThanOrEqual(0);
      expect(r.button.x + r.button.w).toBeLessThanOrEqual(w);
      expect(r.button.y).toBeGreaterThanOrEqual(prevBottom);
      expect(r.textX + Math.max(...r.lines.map((x) => x.length)) * 8).toBeLessThanOrEqual(w);
      prevBottom = Math.max(r.button.y + r.button.h, r.textY + r.lines.length * 11);
    }
    if (h < 300) expect(l.back.y + l.back.h).toBeLessThanOrEqual(l.rows[0]!.button.y); // a phone: BACK in the header row
    else expect(l.back.y).toBeGreaterThanOrEqual(prevBottom);
    expect(l.back.y + l.back.h).toBeLessThanOrEqual(h);
    expect(prevBottom).toBeLessThanOrEqual(h);
  });
});
