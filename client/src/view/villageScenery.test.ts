// VB-2b: the pictures round a village keep to its land.
import { describe, expect, it } from 'vitest';
import fieldJson from '../data/villageField.json';
import { landNames, landOf } from '../sim/villageLand';
import { barred, scenery } from './villageScenery';

const FRAMES = fieldJson.frames as unknown as Record<string, unknown>;

describe('VB-2b: what stands round a village', () => {
  it('always the same picture for the same village, and only pictures that are drawn', () => {
    for (const [i, name] of landNames().entries()) {
      for (const kind of ['hamlet', 'stockade', 'garrison'] as const) {
        const a = scenery(kind, landOf({ name }), i + 1);
        expect(scenery(kind, landOf({ name }), i + 1)).toEqual(a);
        expect(a.filter((p) => !FRAMES[p.name]).map((p) => p.name)).toEqual([]);
      }
    }
  });

  it('each side shows what it is', () => {
    const many = (name: string, what: RegExp, from: number, to: number): number => scenery('stockade', landOf({ name }), 3).filter((p) => what.test(p.name) && p.x >= from && p.x < to && p.base > 60).length;
    expect(many('Monte Cristi', /^cliff/, -400, 200)).toBeGreaterThan(4);
    expect(many('Monte Cristi', /^cliff/, 400, 900)).toBe(0);
    expect(many('Puerto Plata', /^(oak|palm)/, -200, 130)).toBeGreaterThan(40);
    expect(many('Puerto Plata', /^fruit/, 150, 490)).toBeGreaterThan(8);
    expect(many('Monte Cristi', /^sheep/, 0, 640)).toBeGreaterThan(4);
    expect(scenery('stockade', landOf({ name: 'Samana' }), 27).some((p) => p.name === 'lake')).toBe(true);
    expect(barred(landOf({ name: 'Monte Cristi' }))).toEqual([false, true, true]);
  });

  it('the roads and the men on their posts stay in sight: nothing tall stands on them', () => {
    for (const name of landNames()) {
      const land = landOf({ name });
      const tall = scenery('stockade', land, 5).filter((p) => /^(oak|palm|cliff|fruit|cane)/.test(p.name));
      const posts = [{ x: 122, open: land.sides[0] !== 'rock' }, { x: 320, open: true }, { x: 518, open: land.sides[2] !== 'rock' }];
      for (const at of posts.filter((p) => p.open)) {
        const over = tall.filter((p) => p.base > 162 && p.y < 162 && p.x + 10 < at.x && p.x + (FRAMES[p.name] as number[])[2]! - 10 > at.x);
        expect(over.map((p) => p.name), `${name} ${at.x}`).toEqual([]);
      }
    }
  });
});
