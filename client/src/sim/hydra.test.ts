// HYD-1: the hydra: where she comes up, her fire, heads that grow again, the end.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { quietAboard } from './aboard';
import { BY_HYDRA } from './causes';
import { applyCommand } from './commands';
import { ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { goldOfEvent } from './goals';
import { NEVER, bearHydra, headsUp, hydraWater, nearestHead, spitAim, stepHydra } from './hydra';
import { distanceToLand } from './land';
import { LEGENDS, legendNear, legendsOf, stepLegends, strikeLegends } from './legends';
import { PORTS } from './port';
import { canRepair } from './repair';
import type { AmmoType, Ball, Hydra, ShipState, World } from './types';
import { createWorld } from './world';

const P = LEGENDS.hydra;
let w: World;
let me: ShipState;
let other: ShipState;
const spots: { x: number; y: number }[] = [];
for (let x = WORLD.minX + 1000; x < WORLD.maxX - 1000; x += 200) for (let y = P.minY; y < WORLD.maxY - 1000; y += 200) if (hydraWater(x, y, P)) spots.push({ x, y });

beforeEach(() => {
  w = createWorld(77, 2);
  w.bots = [];
  w.events = [];
  [me, other] = [w.ships[0]!, w.ships[1]!];
  w.ships.forEach((s) => Object.assign(s, { x: -9000, y: -4000, speed: 0, team: 0 }));
  Object.assign(me, { ...spots[40]!, x: spots[40]!.x - P.aheadM, headingRad: 0, speed: 8, shipClass: 'brigantine', hull: 384, sails: 140, crew: 90, gold: 0 });
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
  legendsOf(w);
});
const born = (): Hydra => {
  expect(bearHydra(w, me, P)).toBe(true);
  return w.legends!.hydra!;
};
const run = (seconds: number, each: () => void = () => undefined): World['events'] => {
  const all: World['events'] = [];
  for (let i = 0; i < seconds * 30; i++) {
    w.tick += 1;
    w.events = [];
    stepHydra(w, P);
    each();
    all.push(...w.events);
  }
  return all;
};
/** A ball of this ship through the neck of head `i`. */
const shoot = (i: number, ammo: AmmoType = 'round', by = me, z = 5): boolean => {
  const q = w.legends!.hydra!.heads[i]!;
  return strikeLegends(w, { shipId: by.id, ammo } as Ball, { x: q.x - 40, y: q.y, z }, { x: q.x + 40, y: q.y, z });
};

describe('where and when', () => {
  it('warm deep water of the south, far from ports and shores; there is enough of it', () => {
    expect(spots.length).toBeGreaterThan(100);
    for (const s of spots) {
      expect(s.y).toBeGreaterThanOrEqual(P.minY);
      expect(distanceToLand(s.x, s.y, ISLANDS).distance).toBeGreaterThanOrEqual(P.minLandM);
      expect(Math.min(...PORTS.map((q) => Math.hypot(q.x - s.x, q.y - s.y)))).toBeGreaterThanOrEqual(P.minPortM);
    }
    expect(hydraWater(spots[40]!.x, -2500, P)).toBe(false);
  });

  it('ahead of a sound ship with no enemy about, never two at once', () => {
    me.hull = 100;
    expect(bearHydra(w, me, P)).toBe(false);
    me.hull = 384;
    const h = born();
    expect(h.x).toBeCloseTo(me.x + P.aheadM);
    expect(h.heads).toHaveLength(P.heads);
    expect(w.events.at(-1)).toMatchObject({ type: 'hydraBorn', activeInSeconds: P.warnSeconds });
    expect(bearHydra(w, me, P)).toBe(false);
  });

  it('she is born by the dice of the legends in the south, not in the north', () => {
    const hours = (y: number): number => {
      let n = 0;
      for (let i = 0; i < 3600 * 12; i++) {
        Object.assign(me, { x: spots[40]!.x - P.aheadM, y });
        w.tick += 30;
        w.events = [];
        stepLegends(w);
        if (w.legends!.hydra) n++;
        w.legends = { ...w.legends!, whirlpools: [] };
        delete w.legends.hydra;
        delete w.legends.kraken;
        delete w.legends.dutchman;
        delete w.legends.ghost;
      }
      return n;
    };
    const south = hours(spots[40]!.y);
    expect(south).toBeGreaterThan(5);
    expect(south).toBeLessThan(26);
    expect(hours(-1000)).toBe(0);
  });

  it('nothing for 20 seconds, then the heads; the bots keep away, nobody mends or jokes near her', () => {
    born();
    expect(shoot(0)).toBe(false);
    expect(headsUp(w)).toHaveLength(0);
    expect(legendNear(w, me)).not.toBeNull();
    me.sailLevel = 0;
    me.hull = 200;
    expect(canRepair(me, w, 0.75)).toBe(true);
    const e = run(P.warnSeconds);
    expect(e.filter((q) => q.type === 'hydraRises')).toHaveLength(1);
    expect(e.some((q) => q.type === 'hydraSpit')).toBe(false);
    expect(headsUp(w)).toHaveLength(P.heads);
    expect(canRepair(me, w, 0.75)).toBe(false);
    expect(quietAboard(w, me)).toBe(false);
  });
});

describe('her fire', () => {
  it('falls behind the middle of a ship that sails on, round one that lies still', () => {
    const r = { rngState: 5 };
    const far = (speed: number): number => {
      let sum = 0;
      for (let i = 0; i < 200; i++) sum += spitAim({ x: 0, y: 0, headingRad: 0, speed }, P, r).x - speed * P.spitFlightS;
      return sum / 200;
    };
    expect(Math.abs(far(0))).toBeLessThan(2);
    expect(far(10)).toBeLessThan(-SHIP_CLASSES['brigantine']!.length * 0.45);
  });

  it('a ship lying in the ring burns and loses hull and sails; it is the hydra who did it', () => {
    const h = born();
    Object.assign(me, { x: h.x, y: h.y, speed: 0 });
    const e = run(P.warnSeconds + 40);
    const hits = e.filter((q) => q.type === 'hydraFire' && q.shipId === me.id);
    expect(hits.length).toBeGreaterThan(3);
    expect(me.wounds?.fire).toBeGreaterThan(0);
    expect(me.woundedBy).toBe(BY_HYDRA);
    expect(me.hull).toBeCloseTo(384 * (1 - P.spitHull * hits.length));
    expect(me.sails!).toBeLessThan(140);
  });

  it('a ship out of reach is left alone, and she dives after a while', () => {
    born();
    me.y -= 900;
    const e = run(P.warnSeconds + P.lonelySeconds + 2);
    expect(e.some((q) => q.type === 'hydraSpit')).toBe(false);
    expect(e.at(-1)).toMatchObject({ type: 'hydraGone', slain: false });
    expect(me.gold).toBe(0);
  });

  it('she swims after a ship, but never far from her place', () => {
    const h = born();
    run(P.warnSeconds + 300, () => Object.assign(me, { x: h.x + 200, y: h.y }));
    expect(Math.hypot(h.x - h.homeX, h.y - h.homeY)).toBeGreaterThan(100);
    expect(Math.hypot(h.x - h.homeX, h.y - h.homeY)).toBeLessThanOrEqual(P.homeM + 1);
  });
});

describe('the heads', () => {
  beforeEach(() => {
    born();
    run(P.warnSeconds);
  });

  it('chain takes one off at a blow, round shot needs two, a ball too high flies over', () => {
    expect(shoot(0, 'round', me, P.topM + 1)).toBe(false);
    expect(shoot(0, 'chain')).toBe(true);
    expect(headsUp(w)).toHaveLength(P.heads - 1);
    shoot(1);
    expect(headsUp(w)).toHaveLength(P.heads - 1);
    shoot(1);
    expect(headsUp(w)).toHaveLength(P.heads - 2);
    expect(nearestHead(w.legends!.hydra!, w.legends!.hydra!.heads[2]!)).toBe(w.legends!.hydra!.heads[2]);
  });

  it('a cut one grows again, weaker, but only once', () => {
    for (let n = 1; n <= P.regrowTimes; n++) {
      while (headsUp(w).length === P.heads) shoot(0);
      expect(run(P.regrowS - 1).some((e) => e.type === 'hydraGrown')).toBe(false);
      Object.assign(me, { x: w.legends!.hydra!.x + 250, y: w.legends!.hydra!.y, hull: 384 });
      expect(run(2).some((e) => e.type === 'hydraGrown')).toBe(true);
      expect(w.legends!.hydra!.heads[0]!.hp).toBe(P.headHp * P.regrownShare);
    }
    shoot(0);
    expect(w.legends!.hydra!.heads[0]!.growTick).toBe(NEVER);
  });

  it('all down at once: the hoard by the damage done; it counts for the goal of gold', () => {
    other.gold = 0;
    w.events = [];
    for (let i = 0; i < P.heads; i++) shoot(i, 'chain', i < 6 ? me : other);
    expect(w.legends!.hydra).toBeUndefined();
    expect([me.gold, other.gold]).toEqual([P.gold * (6 / 9), P.gold * (3 / 9)]);
    const mine = w.events.find((e) => e.type === 'hydraSlain' && e.shipId === me.id)!;
    expect(goldOfEvent(mine, me.id)).toBe(P.gold * (6 / 9));
    expect(w.events.at(-1)).toMatchObject({ type: 'hydraGone', slain: true });
  });
});
