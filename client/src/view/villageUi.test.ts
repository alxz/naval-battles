import { describe, expect, it } from 'vitest';
import { addCaptain } from '../sim/captains';
import { landAt, stormVillage, VILLAGES } from '../sim/villages';
import { createWorld } from '../sim/world';
import type { World } from '../sim/types';
import { chartVillages, guessedChance, hintVillageId, villageHint, villageToast, villageView } from './villageUi';

function atVillage(owner: string, men: number, flagUp: boolean): World {
  const w = createWorld(9, 1);
  w.captainSide = 'navy';
  addCaptain(w, 1, 'TEST', false);
  const me = w.ships[0]!;
  me.nation = 'spain';
  me.team = 0;
  me.gold = 50;
  const v = w.villages![0]!;
  Object.assign(v, { owner, men, flagUp });
  me.x = v.pierX + 40;
  me.y = v.pierY;
  me.speed = 0;
  w.ships[1]!.x = v.pierX + 3000;
  return w;
}

describe('VIL-2: village screen numbers', () => {
  it('the hint: LAND near the pier when slow, SLOW DOWN when fast, nothing far away', () => {
    const w = atVillage('locals', 4, false);
    const me = w.ships[0]!;
    const h = villageHint(w, me, false);
    expect(h?.reason).toBe('ok');
    expect(h?.label.startsWith('G: LAND AT')).toBe(true);
    expect(hintVillageId(h)).toBe(1);
    me.speed = 5;
    expect(villageHint(w, me, true)?.label.startsWith('SLOW DOWN')).toBe(true);
    me.x += 1000;
    expect(villageHint(w, me, true)).toBeNull();
  });
  it('the view of a flagless village: NO FLAG, a range around the guess, the fee; the odds come from the guess', () => {
    const w = atVillage('pirates', 20, false);
    landAt(w, w.ships[0]!, 1);
    const v = villageView(w, 1)!;
    expect(v.own).toBe(false);
    expect(v.shown).toBe('none');
    expect(v.flag).toBeNull();
    expect(v.low).toBeLessThanOrEqual(20);
    expect(v.high).toBeGreaterThanOrEqual(20);
    expect(v.fee).toBe(Math.min(VILLAGES.withdrawFee, 50));
    expect(guessedChance(v, 40, 0)).toBeGreaterThan(guessedChance(v, 10, 0));
  });
  it('after a won storm the view turns to your village; the chart shows it green with its garrison; a message', () => {
    const w = atVillage('locals', 1, false);
    const me = w.ships[0]!;
    landAt(w, me, 1);
    w.events = [];
    stormVillage(w, me, 30, 0);
    const e = w.events.find((x) => x.type === 'villageStormed')!;
    expect(villageToast(w, e, 1)?.title).toContain('TAKEN');
    const v = villageView(w, 1)!;
    expect(v.own).toBe(true);
    expect(v.flag).toBe('spain');
    const c = chartVillages(w, me).find((x) => x.id === 1)!;
    expect(c.own).toBe(true);
    expect(c.men).toBe(v.garrison);
    expect(chartVillages(w, me).some((x) => x.id === 2 && w.villages![1]!.owner !== 'spain')).toBe(false); // never seen and not ours: not on the chart
  });
});
