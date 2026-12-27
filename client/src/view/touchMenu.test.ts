import { describe, expect, it } from 'vitest';
import { actionButton, cornerTools, crossRects, hudLayout, menuButton, messageStrip, overlaps } from './hudLayout';
import type { Rect } from './hudLayout';
import { menuBadge, menuLayout, menuTiles } from './touchMenu';

const SCREENS = [[507, 234], [520, 240], [633, 292], [480, 222], [590, 410]] as const;
const inside = (r: Rect, w: number, h: number): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
const facts = { career: true, lan: false, unread: 0, goalNews: false, points: 0, lamps: true, lampsLit: true, soundOn: true, text: 'A+' };

describe('MOB-1: the menu of a touch screen', () => {
  for (const [w, h] of SCREENS)
    for (const lan of [false, true])
      it(`${w} x ${h}${lan ? ' LAN' : ''}: everything on the screen, nothing on top of anything, big enough for a finger`, () => {
        const l = menuLayout(w, h, lan, true, 'A-');
        const all = [...l.tiles, ...l.foot.map((b) => b.r)];
        for (const r of all) {
          expect(inside(r, w, h)).toBe(true);
          expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(27); // 44 CSS px at 1.67 a logical px
        }
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
      });
  it('the tiles: eight, the captain in every mode (REP-1)', () => {
    expect(menuTiles(facts)).toHaveLength(8);
    expect(menuTiles({ ...facts, career: false }).find((t) => t.id === 'captain')?.on).toBe(true);
    expect(menuTiles({ ...facts, points: 2 }).find((t) => t.id === 'captain')?.badge).toBe('2');
  });
  it('the number on the button', () => {
    expect(menuBadge(facts)).toBe('');
    expect(menuBadge({ unread: 2, goalNews: true })).toBe('3');
    expect(menuBadge({ unread: 40, goalNews: false })).toBe('9+');
  });
});

describe('MOB-1: the places on a touch screen', () => {
  for (const [w, h] of SCREENS)
    it(`${w} x ${h}: the menu, the message, the tools and the round button are clear of the rest`, () => {
      const l = hudLayout(w, h, true);
      const menu = menuButton(w, h);
      const strip = messageStrip(w, h, l.ship.x + l.ship.w);
      const tools = cornerTools(w, h);
      const { move, fire } = crossRects(w, h);
      for (const r of [menu, strip, tools.clock, tools.spyglass, actionButton(w, h, false), actionButton(w, h, true)]) expect(inside(r, w, h)).toBe(true);
      expect(overlaps(menu, l.minimap)).toBe(false);
      expect(overlaps(menu, l.ship)).toBe(false);
      expect(overlaps(strip, menu)).toBe(false);
      expect(strip.w).toBeGreaterThan(190);
      expect(overlaps(tools.clock, tools.spyglass)).toBe(false);
      expect(overlaps(tools.spyglass, l.minimap)).toBe(false);
      expect(overlaps(tools.clock, l.target)).toBe(false);
      for (const fight of [false, true]) {
        expect(overlaps(actionButton(w, h, fight), l.target)).toBe(false);
        expect(overlaps(actionButton(w, h, fight), move)).toBe(false);
        expect(actionButton(w, h, fight).w).toBeGreaterThanOrEqual(44);
      }
      expect(overlaps(actionButton(w, h, true), fire)).toBe(false);
    });
});

describe('MOB-1 the words of the menu', () => {
  const facts = { career: true, lan: false, unread: 0, goalNews: false, points: 0, lamps: true, lampsLit: false, soundOn: false, text: '' };
  it('are at most 8 letters, so they fit a square of a small phone', () => {
    for (const lit of [true, false]) for (const t of menuTiles({ ...facts, lampsLit: lit, soundOn: lit })) expect(t.word.length).toBeLessThanOrEqual(8);
  });
  it('a career has QUIT (it is saved), a voyage has END', () => {
    expect(menuLayout(507, 234, false, true).foot.at(-1)?.word).toBe('QUIT');
    expect(menuLayout(507, 234, false).foot.at(-1)?.word).toBe('END');
  });
});
