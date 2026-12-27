// VB-2e: the relief that runs to help while a storm is on, and the siege.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { ASSAULT, assaultRound, attackersAshore, mayBlock, meetRelief, newRoad, setStage } from './assault';
import { orderRound, planStorm } from './assaultBrain';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import type { Assault, ReliefNews, World } from './types';
import { beliefOf } from './villageBelief';
import { blockersOf, chestAfter, foodOf, reliefFor, siegeProblem, sortieWait, stepSieges } from './siege';
import { landingOf, menToLand } from './villages';
import { createWorld } from './world';

const R = ASSAULT.relief;
const G = ASSAULT.siege;
const sum = (a: readonly number[]): number => a.reduce((n, x) => n + x, 0);

function battle(a: number[], d: number[], relief = { men: 8, rounds: 2 }): Assault {
  const s: Assault = { kind: 'stockade', phase: 'roads', round: 0, roads: [0, 1, 2].map((i) => newRoad(a[i]!, d[i]!)), square: { a: 0, d: 0 }, coming: [], sides: ['open', 'open', 'open'], sent: sum(a), defStart: sum(d), aSpirit: 90, dSpirit: 80, nextD: 'hold', cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: 0, lostD: 0 };
  setStage(s, { night: false, relief: { from: 'village', id: 9, ...relief } });
  return s;
}
function round(s: Assault, block = false): ReliefNews | undefined {
  const relief: ReliefNews[] = [];
  s.nextD = 'hold';
  assaultRound(s, { worth: 1, skillA: 0.3, skillD: 0.3, surprise: false, gateOpen: false, relief }, { style: 'hold', block }, () => 0.5);
  return relief[0];
}

describe('VB-2e: the relief', () => {
  it('comes when its rounds are over, to the hottest road, and gives them heart', () => {
    const s = battle([0, 40, 0], [0, 40, 0]);
    expect(round(s)).toBeUndefined();
    expect(s.relief!.rounds).toBe(1);
    const d = s.roads[1]!.d;
    const before = s.lostD;
    expect(round(s)).toEqual({ what: 'came', men: 8, fell: 0, lostA: 0 });
    expect(s.roads[1]!.d).toBe(d - (s.lostD - before) + 8);
    expect(s.relief).toBeUndefined();
    expect(s.defStart).toBe(48);
  });

  it('by night, when nobody saw the boats, it starts a round later; torches or a broadside betray you', () => {
    const at = (o: object): number => {
      const s = battle([0, 20, 0], [0, 20, 0]);
      setStage(s, { night: true, unseen: true, relief: { from: 'ship', id: 1, men: 8, rounds: 2 }, ...o });
      return s.relief!.rounds;
    };
    expect(at({})).toBe(2 + R.night);
    expect(at({ torches: true })).toBe(2);
    expect(at({ salvo: 1 })).toBe(2);
    expect(at({ unseen: false })).toBe(2);
  });

  it('who waits for it on the road strikes half of it down; few that are left run home', () => {
    expect(meetRelief(8, 0, () => 0.5)).toEqual({ left: 8, fell: 0, lostA: 0, beaten: false });
    expect(meetRelief(10, 10, () => 0.5)).toEqual({ left: 5, fell: 5, lostA: 1, beaten: false });
    expect(meetRelief(6, 6, () => 0.5)).toMatchObject({ left: 3, beaten: true });
  });

  it('a party on the road: nobody is lost from the count, the rest of the relief comes a round later', () => {
    const s = battle([0, 40, 0], [0, 40, 0], { men: 10, rounds: 1 });
    expect(mayBlock(s)).toBe(10);
    const all = attackersAshore(s);
    const news = round(s, true)!;
    expect(news).toMatchObject({ what: 'held', men: 5, fell: 5 });
    expect(attackersAshore(s)).toBe(all - s.lostA);
    expect(s.relief).toMatchObject({ rounds: 1, men: 5 });
    expect(round(s)).toMatchObject({ what: 'came', men: 5 });
  });

  it('a small party has nobody to spare', () => {
    expect(mayBlock(battle([0, 6, 0], [0, 10, 0]))).toBe(0);
    expect(blockersOf(30, 8)).toBe(8);
    expect(blockersOf(12, 8)).toBe(Math.floor(12 * R.blockShare));
  });

  it('the brain counts with it', () => {
    const w = ashore('Tortuga north', 'france', 26);
    const b = beliefOf(w, w.ships[0]!)!;
    expect(b.relief).toMatchObject({ from: 'village' });
    expect(planStorm({ ...b, can: 34 }, 'steady', 5).win).toBeLessThanOrEqual(planStorm({ ...b, can: 34, relief: null }, 'steady', 5).win);
  });
});

function ashore(name: string, owner: string, men: number, crew = 90): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', true);
  w.daylight = { startS: 0 };
  for (const v of w.villages!) Object.assign(v, { owner, men: 30, flagUp: true, gunDownUntil: [1e9, 1e9, 1e9] });
  const v = w.villages!.find((x) => x.name === name)!;
  Object.assign(v, { men, treasury: 200 });
  Object.assign(w.ships[0]!, { nation: owner === 'spain' ? 'france' : 'spain', shipClass: 'brigantine', crew, gold: 100, x: v.pierX, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}
const at = (w: World, name = 'Tortuga north'): NonNullable<World['villages']>[number] => w.villages!.find((x) => x.name === name)!;
const people = (w: World): number => sum(w.villages!.map((v) => v.men)) + w.ships[0]!.crew!;
function watches(w: World, n: number): void {
  for (let i = 0; i < n * G.watchSeconds * 30; i++) {
    w.tick++;
    stepSieges(w);
  }
}

describe('VB-2e: real men run to help', () => {
  it('from the nearest village of the same holder; nobody strips a small one, one under attack or that of another captain', () => {
    const w = ashore('Tortuga north', 'france', 20);
    const l = landingOf(w, 1)!;
    const near = at(w, 'Monte Cristi');
    expect(reliefFor(w, l, at(w))).toEqual({ from: 'village', id: near.id, men: Math.floor(30 * R.share), rounds: R.nearRounds });
    near.captain = 77;
    expect(reliefFor(w, l, at(w))!.id).not.toBe(near.id);
    delete near.captain;
    near.men = 12;
    expect(reliefFor(w, l, at(w))!.id).not.toBe(near.id);
    expect(reliefFor(w, { ...l, helped: true }, at(w))).toBeNull();
    at(w).owner = 'locals';
    expect(reliefFor(w, l, at(w))).toBeNull();
  });

  it('a storm: they leave their village at the first shot; nobody is lost from the count, won, lost or called off', () => {
    for (const how of ['fight', 'back'] as const) {
      const w = ashore('Tortuga north', 'france', 20);
      const all = people(w);
      const from = at(w, 'Monte Cristi').men;
      const sent = Math.min(R.most, Math.floor(from * R.share));
      applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 30, 0], means: ['axes', 'axes', 'axes'] });
      expect(at(w, 'Monte Cristi').men).toBe(from - sent);
      let dead = 0;
      if (how === 'fight') for (let i = 0; i < 12 && landingOf(w, 1)?.assault; i++) applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold', block: true, citadel: 'storm' });
      else applyCommand(w, { type: 'villageWithdraw', shipId: 1 });
      const r = w.events.flatMap((e) => (e.type === 'battleReport' ? [e.report] : []))[0]!;
      dead = r.lostA + r.lostD;
      expect(people(w)).toBe(all - dead);
      expect(r.village!.relief).toMatchObject({ men: sent, from: 'village' });
      if (how === 'back') expect(at(w, 'Monte Cristi').men).toBe(from);
    }
  });
});

describe('VB-2e: the siege', () => {
  it('needs men enough to stand round the place; a rich village eats longer', () => {
    const w = ashore('Tortuga north', 'france', 60, 50);
    expect(siegeProblem(w, w.ships[0]!)).toContain('too few men');
    expect(foodOf(w, at(w, 'Monte Cristi'))).toBe(G.base + 2 * G.perRich);
    at(w, 'Monte Cristi').burntUntil = 1e9;
    expect(foodOf(w, at(w, 'Monte Cristi'))).toBe(G.base + G.perRich);
  });

  it('food, then hunger: courage sinks, men slip away, the chest melts; the storm after it is easier and nobody is surprised', () => {
    const w = ashore('Hispaniola south', 'pirates', 24);
    const v = at(w, 'Hispaniola south');
    for (const o of w.villages!) if (o !== v) o.men = 5; // no relief
    applyCommand(w, { type: 'villageSiege', shipId: 1, on: true });
    const l = landingOf(w, 1)!;
    expect(l.siege).toMatchObject({ on: true, food: foodOf(w, v), watches: 0 });
    w.rngState = 7;
    watches(w, 2);
    if (l.siege!.sorties === 0) expect(l.siege!.worn).toBe(2 * G.fed);
    expect(v.men).toBeLessThanOrEqual(24);
    const now = l.siege!.worn;
    l.siege!.food = 0;
    l.siege!.sortieAt = 99; // no sortie now
    const men = v.men;
    v.captain = undefined;
    watches(w, 1);
    if (landingOf(w, 1)?.siege) {
      expect(l.siege!.worn).toBe(now + G.hungry);
      expect(v.men).toBeLessThan(men);
      expect(chestAfter(l)).toBeCloseTo(1 - 3 * G.chest);
      applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 30, 0], means: ['axes', 'axes', 'axes'] });
      expect(l.assault!.dSpirit).toBe(ASSAULT.kinds.stockade.spirit - l.siege!.worn);
      expect(l.siege!.on).toBe(false);
    }
  });

  it('hunger brings the white flag in the end: the village is yours without a blow', () => {
    let flags = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const w = ashore('Hispaniola south', 'pirates', 16);
      for (const o of w.villages!) if (o.name !== 'Hispaniola south') o.men = 5;
      w.rngState = seed * 977;
      applyCommand(w, { type: 'villageSiege', shipId: 1, on: true });
      watches(w, G.most);
      if (w.events.some((e) => e.type === 'villageStormed' && e.siege)) {
        flags++;
        expect(at(w, 'Hispaniola south').owner).toBe('spain');
      } else expect(landingOf(w, 1)!.siege!.on).toBe(false);
    }
    expect(flags).toBeGreaterThan(2);
    expect(flags).toBeLessThan(12);
  });

  it('a relief comes in, or is met on the road', () => {
    const go = (block: boolean): { men: number; what: string } => {
      const w = ashore('Tortuga north', 'france', 26);
      applyCommand(w, { type: 'villageSiege', shipId: 1, on: true });
      const l = landingOf(w, 1)!;
      l.siege!.sortieAt = 99;
      expect(l.siege!.relief!.rounds).toBe(R.nearRounds + G.reliefLater);
      if (block) applyCommand(w, { type: 'villageBlock', shipId: 1, on: true });
      watches(w, l.siege!.relief!.rounds);
      const e = w.events.flatMap((x) => (x.type === 'villageSiege' && ['relief', 'beaten'].includes(x.news.what) ? [x.news] : []))[0]!;
      return { men: at(w).men, what: e.what };
    };
    expect(go(false).men).toBeGreaterThan(go(true).men);
  });

  it('given up: the relief goes home, what they suffered stays; no second siege and no second relief at one landing', () => {
    const w = ashore('Tortuga north', 'france', 26);
    const all = people(w);
    applyCommand(w, { type: 'villageSiege', shipId: 1, on: true });
    landingOf(w, 1)!.siege!.sortieAt = 99;
    watches(w, 1);
    applyCommand(w, { type: 'villageSiege', shipId: 1, on: false });
    expect(people(w)).toBe(all);
    const l = landingOf(w, 1)!;
    expect(l.siege).toMatchObject({ on: false, worn: G.fed });
    expect(beliefOf(w, w.ships[0]!)!.dSpirit).toBe(ASSAULT.kinds.garrison.spirit - G.fed);
    expect(reliefFor(w, l, at(w))).toBeNull();
  });

  it('a living captain never gives up by the dice; from his walls he strikes at the ring', () => {
    const w = ashore('Tortuga north', 'france', 30);
    addCaptain(w, 2, 'HOLDER', true);
    let two = w.ships.find((s) => s.id === 2);
    if (!two) {
      two = structuredClone(w.ships[0]!);
      two.id = 2;
      w.ships.push(two);
    }
    const v = at(w);
    Object.assign(two, { nation: 'france', shipClass: 'sloop', crew: 30, x: v.pierX + 60, y: v.pierY, sunk: false, team: 1 });
    v.captain = 2;
    applyCommand(w, { type: 'villageSiege', shipId: 1, on: true });
    applyCommand(w, { type: 'villageCommand', shipId: 2, villageId: v.id, on: true });
    const l = landingOf(w, 1)!;
    const before = menToLand(w.ships[0]!) + v.men;
    applyCommand(w, { type: 'villageSortie', shipId: 2, villageId: v.id });
    const e = w.events.flatMap((x) => (x.type === 'villageSiege' && x.news.what === 'sortie' ? [x.news] : []))[0]!;
    expect(menToLand(w.ships[0]!) + v.men).toBe(before - e.lostA! - e.lostD!);
    expect(sortieWait(l)).toBe(G.sortieRest);
    applyCommand(w, { type: 'villageSortie', shipId: 2, villageId: v.id }); // too soon
    expect(l.siege!.sorties).toBe(1);
    l.siege!.food = 0;
    watches(w, 6);
    expect(v.owner).toBe('france');
  });

  it('a computer sends a party to the road only when it helps', () => {
    const w = ashore('Tortuga north', 'france', 20);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 45, 0], means: ['axes', 'axes', 'axes'] });
    const order = orderRound(beliefOf(w, w.ships[0]!)!, 'steady', 5);
    expect(['round', 'back']).toContain(order.do);
  });
});
