// SH-1: the shipyard: what a level does, what it costs, and when it is gone.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { gunsManned, menPerGun } from './condition';
import { GUNS, SHIP_CLASSES } from './data';
import { reloadSecondsOf, stepGunsAndBalls } from './guns';
import { PORTS } from './port';
import { takeShip } from './prize';
import { REFIT_PLACES, SHIPYARD, gunPower, maxLevel, moreMenPerGun, planking, refitBase, refitLevel, refitReload, refitSpeed, refitTurn, refitWorth, sailsHurt } from './refit';
import { RELATIONS } from './relations';
import { buyRefit, refitPrice, refitProblem } from './shipyard';
import { stepShip, targetSpeed } from './step';
import type { Ball, ShipState, World } from './types';
import { createWorld } from './world';

const spain = PORTS.findIndex((p) => p.owner === 'spain');
/** Ship 1, a Spanish sloop with a full purse, lies in a Spanish port. */
function yard(gold = 5000): { w: World; me: ShipState } {
  const w = createWorld(5, 1);
  addCaptain(w, 1, 'YOU', true);
  const me = w.ships.find((s) => s.id === 1)!;
  Object.assign(me, { x: PORTS[spain]!.x, y: PORTS[spain]!.y, nation: 'spain', gold, shipClass: 'sloop' });
  w.events = [];
  return { w, me };
}
const P = SHIPYARD.places;

describe('SH-1: what the levels do', () => {
  it('a ship as built is untouched', () => {
    const s = {};
    expect([planking(s), gunPower(s), refitReload(s), refitSpeed(s), refitTurn(s), sailsHurt(s), moreMenPerGun(s)]).toEqual([1, 1, 1, 1, 1, 1, 0]);
  });

  it('every table has a number for every level, the second level does more, and each place has a drawback', () => {
    for (const place of REFIT_PLACES) {
      expect(maxLevel(place)).toBe(2);
      for (const table of Object.values(P[place])) expect(table).toHaveLength(2);
    }
    expect(P.hull.ballHull[1]!).toBeLessThan(P.hull.ballHull[0]!);
    expect(P.guns.damage[1]!).toBeGreaterThan(P.guns.damage[0]!);
    expect(P.sails.speed[1]!).toBeGreaterThan(P.sails.speed[0]!);
    expect(refitSpeed({ refit: { hull: 2 } })).toBeLessThan(1);
    expect(refitReload({ refit: { guns: 2 } })).toBeGreaterThan(1);
    expect(sailsHurt({ refit: { sails: 2 } })).toBeGreaterThan(1);
    expect(refitSpeed({ refit: { hull: 1, sails: 2 } })).toBeCloseTo(P.hull.speed[0]! * P.sails.speed[1]!);
  });

  it('the speed, the helm, the loading and the men at the guns follow', () => {
    const { me } = yard();
    Object.assign(me, { sailLevel: 1, headingRad: Math.PI / 2, speed: 10, rudder: 1 });
    const params = SHIP_CLASSES['sloop']!;
    const wind = { fromRad: 0, strength: 1 };
    const speed = targetSpeed(me, params, wind);
    expect(targetSpeed({ ...me, refit: { sails: 1 } }, params, wind)).toBeCloseTo(speed * P.sails.speed[0]!);
    const turned = (refit: ShipState['refit']): number => {
      const s: ShipState = { ...me, ...(refit ? { refit } : {}) };
      stepShip(s, params, wind, 0.1);
      return s.headingRad - me.headingRad;
    };
    expect(turned({ hull: 2 }) / turned(undefined)).toBeCloseTo(P.hull.turn[1]!, 2);
    expect(reloadSecondsOf({ ...me, refit: { guns: 2 } })).toBeCloseTo(reloadSecondsOf(me) * P.guns.reload[1]!);
    expect(menPerGun({ ...me, refit: { guns: 2 } })).toBe(GUNS.crewPerGun + P.guns.moreMenPerGun[1]!);
    const few = { ...me, crew: GUNS.crewPerGun * 4 };
    expect(gunsManned(few, params)).toBe(4);
    expect(gunsManned({ ...few, refit: { guns: 2 } }, params)).toBeLessThan(4);
  });

  it('a ball does more from heavy guns and less through thick planking; more canvas is torn more', () => {
    const shot = (from: ShipState['refit'], into: ShipState['refit'], z: number): { hullLost: number; sailsLost: number } => {
      const w = createWorld(5, 2);
      const [a, b] = w.ships as [ShipState, ShipState];
      Object.assign(a, { x: 9000, y: -9000, ...(from ? { refit: from } : {}) });
      Object.assign(b, { x: 9500, y: -9000, headingRad: Math.PI / 2, shipClass: 'frigate', hull: 720, ...(into ? { refit: into } : {}) });
      const ball = { id: 1, shipId: a.id, x: b.x - 14, y: b.y, z, vx: 300, vy: 0, vz: 0, ageSeconds: 0 } as Ball;
      w.balls = [ball];
      w.events = [];
      stepGunsAndBalls(w, 1 / 30);
      const hit = w.events.find((e) => e.type === 'hit');
      if (hit?.type !== 'hit') throw new Error('no hit');
      return hit;
    };
    const plain = shot(undefined, undefined, 3).hullLost;
    expect(plain).toBeGreaterThan(0);
    expect(shot({ guns: 1 }, undefined, 3).hullLost).toBeCloseTo(plain * P.guns.damage[0]!);
    expect(shot(undefined, { hull: 2 }, 3).hullLost).toBeCloseTo(plain * P.hull.ballHull[1]!);
    const torn = shot(undefined, undefined, 30).sailsLost;
    expect(torn).toBeGreaterThan(0);
    expect(shot(undefined, { sails: 2 }, 30).sailsLost).toBeCloseTo(torn * P.sails.sailsHurt[1]!);
  });
});

describe('SH-1: buying', () => {
  it('two levels one after the other, for the price of the port; its treasury gets the gold', () => {
    const { w, me } = yard();
    const own = RELATIONS.dues.own ?? 1;
    const first = Math.round(refitBase(SHIP_CLASSES['sloop']!.valueGold!, 'hull', 1) * own);
    expect(refitPrice(me, 'hull', PORTS[spain]!)).toBe(first);
    const before = w.economy?.ports[spain]?.treasury ?? 0;
    applyCommand(w, { type: 'buyRefit', shipId: 1, place: 'hull' });
    expect(me.refit).toEqual({ hull: 1 });
    expect(me.gold).toBe(5000 - first);
    if (w.economy) expect(w.economy.ports[spain]!.treasury).toBe(before + first);
    expect(w.events).toContainEqual({ type: 'refitted', shipId: 1, place: 'hull', level: 1, gold: first, port: spain });
    expect(buyRefit(w, me, 'hull')).toBe('name'); // REP-1: the best work is for friends
    me.repute = { points: { spain: 3 } };
    expect(buyRefit(w, me, 'hull')).toBeNull();
    expect(buyRefit(w, me, 'hull')).toBe('done');
    expect(buyRefit(w, me, 'sails')).toBeNull();
    expect(me.refit).toEqual({ hull: 2, sails: 1 });
  });

  it('no gold, no port, an offender, an enemy: nothing is done and nothing is paid', () => {
    const { w, me } = yard(10);
    expect(buyRefit(w, me, 'guns')).toBe('gold');
    me.gold = 5000;
    expect(refitProblem({ ...me, x: 90000 }, 'guns', spain, 5000)).toBe('port');
    expect(refitProblem({ ...me, sunk: true }, 'guns', spain, 5000)).toBe('sunk');
    expect(refitProblem({ ...me, offender: { port: spain, forgiveLeft: 9 } }, 'guns', spain, 5000)).toBe('offender');
    expect(refitProblem({ ...me, nation: 'netherlands', foes: ['spain'] }, 'guns', spain, 5000)).toBe('closed');
    expect(me.refit).toBeUndefined();
    expect(me.gold).toBe(5000);
  });
});

describe('SH-1: when it is gone', () => {
  it('a new ship (lost, placed) comes as built', () => {
    const { w, me } = yard();
    buyRefit(w, me, 'guns');
    applyCommand(w, { type: 'placeShip', shipId: 1, x: me.x, y: me.y, headingRad: 0, shipClass: 'sloop' });
    expect(me.refit).toBeUndefined();
  });

  it('who takes another ship leaves the work on the old one, and she is sold dearer', () => {
    const sold = (refit: ShipState['refit']): number => {
      const { w, me } = yard();
      const prize = w.ships.find((s) => s.id === 2)!;
      w.bots = [{ shipId: 2 } as World['bots'][number]];
      Object.assign(me, { crew: 60, ...(refit ? { refit } : {}) });
      Object.assign(prize, { x: me.x + 20, y: me.y, crew: 3, struck: { byShipId: 1, seconds: 0, aloneSeconds: 0 } });
      expect(takeShip(w, me, prize)).toBe(true);
      expect(me.refit).toBeUndefined();
      expect(refitLevel(prize, 'hull')).toBe(refit?.hull ?? 0);
      return prize.prizeOf!.valueGold;
    };
    const worth = refitWorth({ refit: { hull: 2 } }, SHIP_CLASSES['sloop']!.valueGold!);
    expect(worth).toBe(Math.round(SHIP_CLASSES['sloop']!.valueGold! * (P.hull.priceShare[0]! + P.hull.priceShare[1]!) * SHIPYARD.resaleShare));
    expect(sold({ hull: 2 }) - sold(undefined)).toBe(worth);
  });
});
