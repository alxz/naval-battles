import { describe, expect, it } from 'vitest';
import viewJson from '../data/view.json';
import { fightShift, framedFoe, freeSea, shiftOnAxis } from './fightCamera';
import { rotate } from './worldTurn';

const R = viewJson.fightCamera;
const SCREENS = [[507, 234], [590, 410]] as const;

describe('MOB-2: the camera of a fight', () => {
  for (const [w, h] of SCREENS)
    for (const turn of [0, 0.7])
      it(`${w} x ${h}, turn ${turn}: an enemy within the range of the guns (212 m) and your ship both lie on the free sea`, () => {
        const free = freeSea(w, h);
        for (let a = 0; a < 360; a += 15)
          for (const m of [30, 120, 212]) {
            const foe = { x: Math.cos((a * Math.PI) / 180) * m, y: Math.sin((a * Math.PI) / 180) * m };
            const c = fightShift({ x: 0, y: 0 }, foe, R.zoom, w, h, turn, R);
            for (const ship of [{ x: 0, y: 0 }, foe]) {
              const p = rotate({ x: ship.x - c.x, y: ship.y - c.y }, turn);
              const sx = w / 2 + p.x * R.zoom;
              const sy = h / 2 + p.y * R.zoom;
              expect(sx, `${a} deg ${m} m`).toBeGreaterThanOrEqual(free.x);
              expect(sx).toBeLessThanOrEqual(free.x + free.w);
              expect(sy, `${a} deg ${m} m`).toBeGreaterThanOrEqual(free.y);
              expect(sy).toBeLessThanOrEqual(free.y + free.h);
            }
          }
      });
  it('too far apart for one screen: your own ship stays on it', () => {
    const c = shiftOnAxis(900, 100, 400, 250, 0.25);
    expect(250 - c).toBeGreaterThanOrEqual(100);
    expect(250 - c).toBeLessThanOrEqual(400);
  });
  it('whom it frames: the aimed ship, else the old one until another is clearly nearer', () => {
    const foes = [{ id: 1, m: 100 }, { id: 2, m: 90 }, { id: 3, m: 300 }];
    expect(framedFoe(foes, 1, 3, 0.7)).toBe(3);
    expect(framedFoe(foes, 1, null, 0.7)).toBe(1);
    expect(framedFoe(foes, 3, null, 0.7)).toBe(2);
    expect(framedFoe([], 3, 3, 0.7)).toBeNull();
  });
});
