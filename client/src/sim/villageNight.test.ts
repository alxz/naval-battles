// VB-2c: night and lights, bonfires, an ambush in the bushes, the burning field.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { ASSAULT, ambushKills, ambushRoad, assaultRound, attackersAshore, inTheDark, newRoad, setStage, smokeOn, trailOf } from './assault';
import { forecast, type Belief } from './assaultBrain';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import type { Assault, LandKind, World } from './types';
import { beliefOf } from './villageBelief';
import { bonfireAt, bonfireSide, smokeNow, tricksOpen } from './villageAssault';
import { hasField, incomeFactor, richesNow } from './villageLand';
import { landingOf } from './villages';
import { createWorld } from './world';
import { slimWorld } from '../net/lanBattle';

const sum = (a: readonly number[]): number => a.reduce((n, x) => n + x, 0);

function battle(sides: LandKind[], a: number[], d: number[]): Assault {
  return { kind: 'stockade', phase: 'roads', round: 0, roads: [0, 1, 2].map((i) => newRoad(a[i]!, d[i]!)), square: { a: 0, d: 0 }, coming: [], sides, sent: sum(a), defStart: sum(d), aSpirit: 90, dSpirit: 80, nextD: 'hold', cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: 0, lostD: 0 };
}
const round = (s: Assault, surprise: boolean, style: 'rush' | 'volley' | 'hold' = 'hold', ambushed: { road: number; lost: number }[] = []): string =>
  assaultRound(s, { worth: 1, skillA: 0.3, skillD: 0.3, surprise, gateOpen: false, ambushed }, { style }, () => 0.5);

describe('VB-2c: lights at night', () => {
  it('without lights some come a round late, nobody is lost from the count; torches bring all at once and give heart', () => {
    const dark = battle(['open', 'open', 'open'], [10, 20, 10], [6, 8, 6]);
    setStage(dark, { night: true });
    expect(dark.roads.map((r) => r.a)).toEqual([7, 14, 7]);
    expect(attackersAshore(dark)).toBe(40);
    const lit = battle(['open', 'open', 'open'], [10, 20, 10], [6, 8, 6]);
    setStage(lit, { night: true, torches: true });
    expect(lit.roads.map((r) => r.a)).toEqual([10, 20, 10]);
    expect(lit.aSpirit).toBe(90 + ASSAULT.night.torchSpirit);
    const day = battle(['open', 'open', 'open'], [10, 20, 10], [6, 8, 6]);
    setStage(day, { night: false, torches: true, fireAt: 1 });
    expect(day).toEqual({ ...battle(['open', 'open', 'open'], [10, 20, 10], [6, 8, 6]), grape: false });
  });

  it('the dark hides them from all but a bonfire; torches and a burning field end it', () => {
    expect([0, 1, 2].map((i) => inTheDark({ fireAt: 1 }, i))).toEqual([true, false, true]);
    expect(inTheDark({ torches: true }, 0)).toBe(false);
    expect(inTheDark({ burn: { smoke: 'left', by: 'a' } }, 0)).toBe(false);
    const lost = (o: Partial<Assault>): number => {
      const s = { ...battle(['open', 'open', 'open'], [0, 20, 0], [0, 20, 0]), ...o };
      round(s, true);
      return s.lostA;
    };
    expect(lost({})).toBeLessThan(lost({ fireAt: 1 }));
    expect(lost({ fireAt: 0 })).toBe(lost({}));
    expect(lost({ torches: true })).toBe(lost({ fireAt: 1 }));
  });

  it('lights betray a party in the forest, a bonfire there most of all', () => {
    const st = { night: true, fog: 0, alarm: false };
    const dark = trailOf(6, 4, st, { torches: false, fire: false });
    const torches = trailOf(6, 4, st, { torches: true, fire: false });
    const fire = trailOf(6, 4, st, { torches: false, fire: true });
    expect(torches).toBeLessThan(dark);
    expect(fire).toBeCloseTo(torches - ASSAULT.night.fireLight);
  });
});

describe('VB-2c: the ambush', () => {
  it('lies in the bushes with the most men behind them, or nowhere', () => {
    expect(ambushRoad(['bush', 'open', 'bush'], [6, 20, 9])).toBe(2);
    expect(ambushRoad(['open', 'bush', 'forest'], [9, 5, 9])).toBe(1);
    expect(ambushRoad(['open', 'open', 'forest'], [9, 9, 9])).toBe(-1);
    expect(ambushRoad(['bush', 'open', 'open'], [ASSAULT.ambush.least - 1, 9, 9])).toBe(-1);
  });

  it('a rush runs into it, HOLD loses few; the dark makes both sides miss', () => {
    expect(ambushKills(10, 40, 'rush', false)).toBeGreaterThan(ambushKills(10, 40, 'volley', false));
    expect(ambushKills(10, 40, 'volley', false)).toBeGreaterThan(ambushKills(10, 40, 'hold', false));
    expect(ambushKills(10, 40, 'rush', true)).toBeLessThan(ambushKills(10, 40, 'rush', false));
    expect(ambushKills(10, 2, 'rush', false)).toBe(2);
  });

  it('strikes once, and only those who come through its bushes', () => {
    const s = battle(['bush', 'open', 'open'], [16, 16, 0], [10, 10, 4]);
    setStage(s, { night: false, ambushAt: 0 });
    expect(s.ambush).toEqual({ road: 0, men: 5 });
    const news: { road: number; lost: number }[] = [];
    round(s, false, 'rush', news);
    expect(news).toEqual([{ road: 0, lost: 4 }]);
    round(s, false, 'rush', news);
    expect(news).toHaveLength(1);
    expect(s.ambush).toBeUndefined();
    // Nobody comes that way: they wait in the bushes a round longer than another watch, and strike nobody.
    const empty = battle(['bush', 'open', 'open'], [0, 20, 0], [10, 10, 4]);
    setStage(empty, { night: false, ambushAt: 0 });
    const none: { road: number; lost: number }[] = [];
    round(empty, false, 'hold', none);
    expect(none).toEqual([]);
    expect(empty.roads[0]!.d).toBe(10);
    expect(empty.roads[2]!.d).toBe(0);
  });
});

describe('VB-2c: the burning field', () => {
  it('the smoke helps whom it hides; water at hand halves it', () => {
    const on = (smoke: 'village' | 'beach' | 'left' | 'right', road: number, arms?: 'water'): number => smokeOn({ burn: { smoke, by: 'a' }, ...(arms ? { arms } : {}) }, road);
    expect(on('village', 1)).toBeLessThan(1);
    expect(on('beach', 1)).toBeGreaterThan(1);
    expect(on('left', 0)).toBeLessThan(on('left', 2));
    expect(on('right', 2)).toBeLessThan(on('right', 0));
    expect(1 - on('village', 1, 'water')).toBeCloseTo((1 - on('village', 1)) / 2);
    expect(smokeOn({}, 1)).toBe(1);
  });

  it('a computer burns it only when the wind is right', () => {
    const b: Belief = { kind: 'stockade', sides: ['open', 'open', 'open'], men: 22, error: 0.2, seen: [null, null, null], worth: 1.15, skillA: 4, skillD: 0.3, surprise: false, gateOpen: false, stealth: { night: false, fog: 0, alarm: false }, guns: 0, items: 0, can: 60, spirit: 90, cry: null, fireAt: -1, smoke: null };
    const plan = { men: [8, 12, 8], means: ['axes', 'axes', 'axes'] as never };
    const plain = forecast(b, plan, 300, 3).win;
    expect(forecast({ ...b, smoke: 'village' }, { ...plan, burn: true }, 300, 3).win).toBeGreaterThan(plain);
    expect(forecast({ ...b, smoke: 'beach' }, { ...plan, burn: true }, 300, 3).win).toBeLessThan(plain);
  });
});

/** Boats at a village. */
function ashore(name: string): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', true);
  const v = w.villages!.find((x) => x.name === name)!;
  Object.assign(v, { owner: 'pirates', men: 20, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(w.ships[0]!, { nation: 'france', shipClass: 'brigantine', crew: 90, gold: 1000, x: v.pierX, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}

/** The wind blows this way, as the village lies: 0 over the village, a quarter to the right. */
function blow(w: World, name: string, quarters: number, strength = 0.5): void {
  const v = w.villages!.find((x) => x.name === name)!;
  w.wind.fromRad = Math.atan2(v.y - v.pierY, v.x - v.pierX) + (quarters * Math.PI) / 2 - Math.PI;
  w.wind.strength = strength;
}

describe('VB-2c: in the world', () => {
  it('the wind decides where the smoke goes; no field or no wind, no fire', () => {
    const w = ashore('Monte Cristi');
    const v = w.villages!.find((x) => x.name === 'Monte Cristi')!;
    const ways = [0, 1, 2, 3].map((q) => {
      blow(w, v.name, q);
      return smokeNow(w, v);
    });
    expect(ways).toEqual(['village', 'right', 'beach', 'left']);
    blow(w, v.name, 0, 0.05);
    expect(smokeNow(w, v)).toBeNull();
    blow(w, v.name, 0);
    expect(smokeNow(w, w.villages!.find((x) => x.name === 'Samana')!)).toBeNull();
    expect(hasField({ name: 'Vieques south' }, 0)).toBe(false); // it lies behind the houses
  });

  it('a burnt field feeds nobody till it has grown again', () => {
    const w = ashore('Monte Cristi');
    const v = w.villages!.find((x) => x.name === 'Monte Cristi')!;
    blow(w, v.name, 0);
    const before = incomeFactor(v, w.tick);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 20, 10], means: ['axes', 'axes', 'axes'], burn: true });
    const s = landingOf(w, 1)!.assault!;
    expect(s.burn).toEqual({ smoke: 'village', by: 'a' });
    expect(s.fires).toBe(1);
    expect(incomeFactor(v, w.tick)).toBeLessThan(before);
    expect(richesNow(v, w.tick)).toEqual(['sheep']);
    expect(smokeNow(w, v)).toBeNull();
    expect(incomeFactor(v, v.burntUntil!)).toBe(before);
  });

  it('a bonfire: the forest side first, then the bushes, then the gate; never by day', () => {
    expect(['Puerto Plata', 'Monte Cristi', 'Great Inagua south'].map((name) => bonfireSide({ name }))).toEqual([0, 2, 1]);
    const w = ashore('Puerto Plata');
    const v = w.villages!.find((x) => x.name === 'Puerto Plata')!;
    expect(bonfireAt(w, { trick: 'fire' }, v)).toBe(-1); // noon
    w.daylight = { startS: 500 };
    expect(bonfireAt(w, { trick: 'fire' }, v)).toBe(0);
    expect(bonfireAt(w, { trick: 'none' }, v)).toBe(-1);
    expect(tricksOpen(w, v)).toContain('ambush'); // the orchard
    expect(tricksOpen(w, w.villages!.find((x) => x.name === 'Great Inagua south')!)).not.toContain('ambush');
  });

  it('LAN: an ambush and a field to burn stay secret, a bonfire does not; the attacker never sees who hides', () => {
    const w = ashore('Cuba north west');
    const l = landingOf(w, 1)!;
    for (const [trick, seen] of [['ambush', 'none'], ['burn', 'none'], ['fire', 'fire']] as const) {
      l.trick = trick;
      expect(slimWorld(w, true).landings![0]!.trick).toBe(seen);
    }
    l.trick = 'ambush';
    const before = beliefOf(w, w.ships[0]!)!;
    l.trick = 'none';
    expect(beliefOf(w, w.ships[0]!)).toEqual(before);
    l.trick = 'ambush';
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [10, 10, 10], means: ['axes', 'axes', 'axes'] });
    expect(l.assault!.ambush).toBeDefined();
    expect(slimWorld(w, true).landings![0]!.assault!.ambush).toBeUndefined();
    expect(JSON.stringify(beliefOf(w, w.ships[0]!))).not.toContain('ambush');
  });

  it('a spy finds the ambush: there is none', () => {
    const w = ashore('Cuba north west');
    const l = landingOf(w, 1)!;
    l.trick = 'ambush';
    l.deeds = { done: ['spy'], alarmed: false, spied: true, gateOpen: false };
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [10, 10, 10], means: ['axes', 'axes', 'axes'] });
    expect(l.assault!.ambush).toBeUndefined();
  });
});
