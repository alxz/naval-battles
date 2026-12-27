// VB-2e: the words about help and hunger, and the room for them on every screen.
import { describe, expect, it } from 'vitest';
import { siegeCardRect } from '../scenes/SiegeCard';
import { assaultLayout } from './assaultView';
import { assaultResult } from './assaultView';
import type { Rect } from './boardingLayout';
import { foodWords, reliefNews, reliefWords, siegeNews } from './siegeView';
import { wallsLayout } from './wallsView';
import { vi } from 'vitest';

vi.mock('../scenes/BoardPainter', () => ({ BoardPainter: class {}, INK: {} })); // (a rectangle needs no Phaser)

const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const screens = [[640, 360], [422, 195], [590, 410]] as const;

describe('VB-2e: the screens', () => {
  it('nothing lies on anything else, on PC, phone and iPad', () => {
    for (const [w, h] of screens) {
      const l = assaultLayout(w, h);
      const s = l.siege;
      const panel = [s.food, s.spirit, s.block, s.sea, l.ready];
      panel.forEach((a, i) => panel.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
      for (const r of panel) expect(r.x >= 0 && r.x + r.w <= w && r.y + r.h <= h).toBe(true);
      for (const o of [l.salvo, l.leave, l.cry, l.line, l.tricks[0]!]) expect(apart(l.relief, o)).toBe(true);
      const k = wallsLayout(w, h);
      for (const o of [k.leave, k.help, k.tricksPlate, k.armsPlate]) expect(apart(k.sortie, o)).toBe(true);
      const c = siegeCardRect(w, h);
      expect(c.x >= 0 && c.x + c.w <= w && c.y + c.h <= h).toBe(true);
    }
  });

  it('says who comes, when, and what can be done', () => {
    const r = { men: 8, rounds: 2, ship: false, block: 0, may: 6 };
    expect(reliefWords(r, true, false)).toEqual(['RELIEF: 8 IN 2 ROUNDS', 'TAP: 6 MEN BLOCK THE ROAD']);
    expect(reliefWords(r, true, false, true)[1]).toBe('6 MEN GO TO BLOCK IT');
    expect(reliefWords({ ...r, rounds: 1, block: 6 }, true, true)).toEqual(['RELIEF: 8 IN 1 WATCH', '6 OF YOURS BLOCK THE ROAD']);
    expect(reliefWords({ ...r, ship: true }, false, true)).toEqual(['HELP: 8 IN 2 WATCHES', 'FROM A SHIP']);
    expect(foodWords({ food: 1, hungry: false })).toBe('FOOD: 1 WATCH');
    expect(foodWords({ food: 0, hungry: true })).toBe('NO FOOD LEFT');
  });

  it('news is good for one side and bad for the other', () => {
    expect(reliefNews({ what: 'beaten', men: 2, fell: 5, lostA: 1 }, true)).toContain('RAN HOME');
    const n = { what: 'sortie' as const, men: 20, food: 3, good: true, lostA: 4, lostD: 2 };
    expect(siegeNews(n, true)).toEqual({ text: 'SORTIE! THEY TOOK FOOD IN. YOU LOST 4, THEY 2', good: false });
    expect(siegeNews(n, false)!.good).toBe(true);
    expect(siegeNews({ what: 'watch', men: 20, food: 3 }, true)).toBeNull();
    expect(assaultResult('X', { siege: true, won: true, lostAttackers: 0, lostDefenders: 0, gold: 90, men: 0 }, false).title).toBe('THE WHITE FLAG');
  });
});
