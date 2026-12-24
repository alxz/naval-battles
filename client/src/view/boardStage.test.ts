// BS-1b: the scene of the boarding screen as numbers.
import { describe, expect, it } from 'vitest';
import art from '../data/boardingArt.json';
import { SHIP_CLASSES } from '../sim/data';
import { WHOLE_VIEW, clampView, deckAt, figuresFor, hurtPlaces, lineRange, menPerMan, officerPlaces, onDeck, placeShips, shapeOf, shareOut, spread, standing, zoomAt } from './boardStage';
import type { CrewPost } from './boardStage';

const classes = Object.keys(SHIP_CLASSES);
const post: CrewPost = { men: 60, front: 40, back: 12, tops: 8, axes: 10, pikes: true };

describe('BS-1b stage', () => {
  it('every ship class has its pictures and its deck', () => {
    for (const c of classes) {
      expect(art.classes).toHaveProperty(c);
      for (const size of ['big', 'small'] as const) for (const o of ['player', 'enemy']) for (const t of [0, art.turn]) expect(art.sizes[size].frames).toHaveProperty(`${c}-${o}-${t}`);
      expect(deckAt(c, 0).half).toBeGreaterThan(deckAt(c, shapeOf(c).length / 2 - 0.5).half);
    }
  });
  it('the ships lie side by side with water between them; closed: nearer', () => {
    const open = placeShips('sloop', 'frigate', 'big', 640, 205, 10, true);
    const shut = placeShips('sloop', 'frigate', 'big', 640, 205, 3, false);
    const water = (s: typeof open): number => onDeck(s.d, 0, deckAt('frigate', 0).half).x - onDeck(s.a, 0, deckAt('sloop', 0).half).x;
    expect(water(open)).toBeGreaterThan(water(shut));
    expect(water(shut)).toBeGreaterThan(10);
  });
  it('every man stands on his own deck, inside the scene', () => {
    for (const [size, w, h] of [['big', 640, 205], ['small', 519, 171], ['small', 422, 126]] as const) {
      for (const c of classes) {
        const ships = placeShips(c, c, size, w, h, 10.5, true);
        for (const s of [ships.a, ships.d]) {
          const n = shareOut(post, menPerMan(60, 60, size), 1);
          const men = [...standing(s, post, n, h), ...hurtPlaces(c, 4), ...officerPlaces(c, 1)];
          for (const m of men) {
            expect(Math.abs(m.inner)).toBeLessThan(deckAt(c, m.x).half);
            const p = onDeck(s, m.x, m.inner);
            expect(p.x).toBeGreaterThan(0);
            expect(p.x).toBeLessThan(w);
            expect(p.y).toBeLessThanOrEqual(h);
            expect(p.y).toBeGreaterThan(size === 'big' ? 10 : 7);
          }
        }
      }
    }
  });
  it('figures: the stronger crew has more, a small one at least one; the shares add up', () => {
    const per = menPerMan(47, 90, 'big');
    expect(figuresFor(90, per)).toBe(15);
    expect(figuresFor(47, per)).toBe(8);
    expect(figuresFor(1, per)).toBe(1);
    expect(figuresFor(0, per)).toBe(0);
    const s = shareOut(post, 4, 1);
    expect(s.front + s.back + s.tops).toBe(15);
    expect(s.tops).toBeLessThanOrEqual(3);
  });
  it('some hold axes, some pikes', () => {
    const s = placeShips('sloop', 'sloop', 'big', 640, 205, 10, true).a;
    const men = standing(s, post, { front: 8, back: 3 }, 205);
    expect(men.filter((m) => m.pose === 'axe')).toHaveLength(2);
    expect(men.some((m) => m.pose === 'pike')).toBe(true);
    expect(men).toHaveLength(11);
  });
  it('the line fits between the helm and the bow', () => {
    for (const c of classes) {
      const r = lineRange(placeShips(c, c, 'small', 422, 126, 10, true).a, 126);
      expect(r.to - r.from).toBeGreaterThan(shapeOf(c).length * 0.2);
    }
    expect(spread(3, 0, 10)).toEqual([0, 5, 10]);
    expect(spread(1, 0, 10)).toEqual([5]);
    expect(spread(0, 0, 10)).toEqual([]);
  });
  it('a closer look keeps the point under the fingers and never shows the void', () => {
    const v = zoomAt(WHOLE_VIEW, 2, 100, 50, 400, 120);
    expect(v).toEqual({ zoom: 2, x: -100, y: -50 });
    expect(zoomAt(v, 9, 0, 0, 400, 120).zoom).toBe(3);
    expect(zoomAt(v, 0.2, 0, 0, 400, 120)).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(clampView({ zoom: 2, x: 50, y: -999 }, 400, 120)).toEqual({ zoom: 2, x: 0, y: -120 });
  });
});
