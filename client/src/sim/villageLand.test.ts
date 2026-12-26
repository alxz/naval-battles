// VB-2b: the land round the villages: the cliffs, the path through the forest, the narrow bank, the riches.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real sea: all its villages must have a land
});

import { ASSAULT, assaultRound, attackersAshore, newRoad, roadMen, roadWidth, splitMen } from './assault';
import type { Assault, LandKind, World } from './types';
import { LAND, fitMen, fitWatch, incomeFactor, isFortress, landNames, landOf, richGold, trailCap, trailChance, trailParty, trailRounds, type Stealth } from './villageLand';
import { VILLAGE_SITES, landingOf } from './villages';
import { createWorld } from './world';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { guardSeen, postsSeen, watchOf } from './villageAssault';

const sum = (a: readonly number[]): number => a.reduce((n, x) => n + x, 0);
const day: Stealth = { night: false, fog: 0, alarm: false };

/** The forest is at the left; `d` men stand on the roads. */
function battle(sides: LandKind[], a: number[], d: number[], trail = 0): Assault {
  return {
    kind: 'stockade', phase: 'roads', round: 0, roads: [0, 1, 2].map((i) => newRoad(a[i]!, d[i]!)), square: { a: 0, d: 0 }, coming: [], sides,
    ...(trail > 0 ? { trail: { men: trail, road: 0, rounds: trailRounds(d[0]!, sum(d)) } } : {}),
    sent: sum(a) + trail, defStart: sum(d), aSpirit: 90, dSpirit: 80, nextD: 'hold', cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: 0, lostD: 0,
  };
}
const set = (roll: number, news: ('passed' | 'noticed' | 'late')[] = []): [Parameters<typeof assaultRound>[1], Parameters<typeof assaultRound>[2], () => number] => [
  { worth: 1, skillA: 0.3, skillD: 0.3, surprise: false, gateOpen: false, stealth: day, news }, { style: 'hold' }, () => roll,
];

describe('VB-2b: the land', () => {
  it('every village of the sea has its land, and the land keeps the rules', () => {
    expect([...landNames()].sort()).toEqual(VILLAGE_SITES.map((s) => s.name).sort());
    for (const name of landNames()) {
      const l = landOf({ name });
      expect(l.sides, name).toHaveLength(3);
      expect(['open', 'bush'], name).toContain(l.sides[1]);
      expect(l.sides.filter((s) => s === 'rock').length, name).toBeLessThan(2);
      expect(l.sides.filter((s) => s === 'forest').length, name).toBeLessThan(2);
      expect(l.riches.length, name).toBeGreaterThan(0);
      expect(l.riches.length, name).toBeLessThan(3);
    }
    expect(landNames().filter((name) => landOf({ name }).sides.includes('lake'))).toEqual(['Samana']);
    expect(landNames().filter((name) => isFortress(landOf({ name })))).toHaveLength(2);
    expect(landOf({ name: 'Monte Cristi' }).sides).toEqual(['rock', 'open', 'bush']);
  });

  it('nobody climbs a cliff, a third at most (and never a crowd) goes through the forest', () => {
    expect(fitMen(['rock', 'open', 'open'], [10, 10, 10])).toEqual([0, 20, 10]);
    expect(fitMen(['forest', 'open', 'open'], [20, 5, 5])).toEqual([10, 15, 5]);
    expect(trailCap(90)).toBe(LAND.trailMax);
    expect(trailCap(2)).toBe(0);
    expect(trailParty(33)).toBeLessThan(trailCap(33));
  });

  it('nobody guards a cliff; a village left to itself keeps few men at the forest', () => {
    expect(sum(splitMen(20, fitWatch(['rock', 'open', 'open'], [30, 40, 30])))).toBe(20);
    expect(fitWatch(['rock', 'open', 'open'], [30, 40, 30])[0]).toBe(0);
    expect(fitWatch(['rock', 'open', 'open'], [100, 0, 0])).toEqual([0, 1, 1]);
    expect(fitWatch(['forest', 'open', 'open'], [30, 40, 30], true)[0]).toBeLessThan(25);
    expect(watchOf({ id: 25, name: 'Monte Cristi' })[0]).toBe(0);
  });

  it('dark, fog and few men hide; a crowd, sentries and an alarm betray', () => {
    const c = trailChance(8, 3, day);
    expect(trailChance(8, 3, { ...day, night: true })).toBeCloseTo(c + LAND.night);
    expect(trailChance(8, 3, { ...day, fog: 0.5 })).toBeCloseTo(c + LAND.fog / 2);
    expect(trailChance(12, 3, day)).toBeCloseTo(c - 4 * LAND.perMan);
    expect(trailChance(8, 5, day)).toBeCloseTo(c - 2 * LAND.sentry);
    expect(trailChance(8, 3, { ...day, alarm: true })).toBeCloseTo(c - LAND.alarm);
    expect(trailChance(15, 60, { ...day, alarm: true })).toBe(LAND.least);
  });

  it('unseen: a round later they are in the back of the hottest post, and no man is lost from the count', () => {
    const news: ('passed' | 'noticed' | 'late')[] = [];
    const s = battle(['forest', 'open', 'open'], [0, 20, 0], [3, 20, 3], 8);
    expect(roadMen(s)).toEqual([8, 20, 0]);
    assaultRound(s, ...set(0.01, news));
    expect(news).toEqual(['passed']);
    expect(s.trail).toBeUndefined();
    expect(s.behind).toEqual({ road: 1, men: 8 });
    expect(attackersAshore(s) + s.lostA).toBe(28);
    // The same round without the blow in the back costs the guard less.
    const plain: Assault = structuredClone(s);
    delete plain.behind;
    const before = s.roads[1]!.d;
    assaultRound(s, ...set(0.5));
    assaultRound(plain, ...set(0.5));
    expect(s.lostA).toBeLessThan(plain.lostA);
    expect(before).toBeGreaterThan(0);
    expect(s.behind).toBeUndefined();
  });

  it('seen: they meet the sentries at the edge of the forest, with no barricade between them', () => {
    const news: ('passed' | 'noticed' | 'late')[] = [];
    const s = battle(['forest', 'open', 'open'], [0, 20, 0], [3, 20, 3], 8);
    assaultRound(s, ...set(0.99, news));
    expect(news).toEqual(['noticed']);
    expect(s.roads[0]).toMatchObject({ a: 8, d: 3 });
    expect(s.bare).toBe(0);
    expect(s.behind).toBeUndefined();
  });

  it('a strong guard at the forest fells trees: one round more', () => {
    expect([trailRounds(3, 20), trailRounds(8, 20)]).toEqual([1, 2]);
    const news: ('passed' | 'noticed' | 'late')[] = [];
    const s = battle(['forest', 'open', 'open'], [0, 20, 0], [14, 14, 0], 8);
    assaultRound(s, ...set(0.5, news));
    expect(news).toEqual(['late']);
    expect(s.trail).toMatchObject({ men: 8, rounds: 1 });
  });

  it('the men at the forest listen a round longer than others, whether a party walks there or not', () => {
    for (const trail of [0, 8]) {
      const s = battle(['forest', 'open', 'open'], [0, 20, 0], [4, 20, 4], trail);
      assaultRound(s, ...set(0.99));
      expect(s.roads[0]!.d, `${trail}`).toBe(4);
      expect(s.roads[2]!.d, `${trail}`).toBe(0); // the right watch has run to the gate
    }
  });

  it('on the narrow bank fewer strike at once', () => {
    expect(roadWidth(0, ASSAULT, 'lake')).toBeLessThan(roadWidth(0, ASSAULT, 'open'));
    const lost = (land: LandKind): number => {
      const s = battle([land, 'open', 'open'], [20, 0, 0], [20, 0, 0]);
      assaultRound(s, ...set(0.5));
      return s.lostA + s.lostD;
    };
    expect(lost('lake')).toBeLessThan(lost('open'));
  });

  it('riches bring gold, a fortress costs some', () => {
    expect(incomeFactor({ name: 'Monte Cristi' })).toBeCloseTo(1 + 2 * LAND.richIncome);
    expect(incomeFactor({ name: 'Tortuga north' })).toBeLessThan(1);
    expect(richGold({ name: 'Samana' })).toBe(LAND.richGold);
  });
});

function ashoreAt(name: string, owner = 'spain'): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', true);
  const me = w.ships[0]!;
  const v = w.villages!.find((x) => x.name === name)!;
  Object.assign(v, { owner, men: 20, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(me, { nation: 'france', shipClass: 'brigantine', crew: 70, gold: 1000, boardItems: 3, x: v.pierX, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}

describe('VB-2b: the land in the world', () => {
  it('the command keeps to the land: the cliff men go by the gate, the forest party carries no powder', () => {
    const w = ashoreAt('Tortuga north');
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [30, 10, 10], means: ['powder', 'axes', 'axes'] });
    const s = landingOf(w, 1)!.assault!;
    expect(s.trail).toMatchObject({ road: 0, men: LAND.trailMax });
    expect(s.roads.map((r) => r.a)).toEqual([0, s.sent - LAND.trailMax, 0]);
    expect(s.roads[2]!.d).toBe(0);
    expect(s.roads[0]!.means).toBe('axes');
    expect(sum(s.roads.map((r) => r.d))).toBe(20);
  });

  it('the boats see the guard in the open only; a LAN host hides the rest', () => {
    const w = ashoreAt('Samana');
    const l = landingOf(w, 1)!;
    const v = w.villages!.find((x) => x.name === 'Samana')!;
    const seen = guardSeen(l, v);
    expect(seen[2]).toBeNull();
    expect(seen[0]).toBeGreaterThan(0);
    l.posts = [5, 5, 10];
    expect(postsSeen(w, l)).toEqual([5, 5, -1]);
    expect(guardSeen({ posts: [5, 5, -1] }, v)).toEqual([5, 5, null]);
    expect(guardSeen(l, v, true)).toEqual([5, 5, 10]);
  });
});
