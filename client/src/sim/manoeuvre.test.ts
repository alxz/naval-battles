import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { routeOf, thinkAutopilot } from './autopilot';
import { newBot, thinkBots } from './bot';
import { ORDERS } from './data';
import { MANOEUVRES, offWake, stationM, sternMove } from './manoeuvre';
import { stepWorld } from './step';
import { createWorld } from './world';
import type { Manoeuvre, ShipState, World } from './types';

const P = ORDERS.man;

/** You (ship 1) and an enemy 300 m north-east who sails east, open sea, nobody at her helm. */
function duel(): { w: World; me: ShipState; foe: ShipState } {
  const w = createWorld(5, 1);
  const [me, foe] = w.ships as [ShipState, ShipState];
  w.bots = [];
  w.wind.fromRad = -Math.PI / 2;
  Object.assign(me, { x: 0, y: 0, shipClass: 'brigantine', team: 0, nation: 'england', headingRad: 0, speed: 5, sailLevel: 1, crew: 80, hull: 400 });
  Object.assign(foe, { x: 210, y: 210, shipClass: 'brigantine', team: 1, nation: 'spain', headingRad: 0, speed: 5, sailLevel: 0.6, crew: 80, hull: 400 });
  return { w, me, foe };
}
function sail(w: World, seconds: number, look?: () => void): void {
  for (let t = 0; t < seconds * 30; t++) {
    w.events = [];
    for (const c of thinkAutopilot(w, undefined, undefined, [])) applyCommand(w, c);
    stepWorld(w, undefined, { speedScale: 1, windDrift: false }, [], w.events);
    look?.();
  }
}
const give = (w: World, order: Manoeuvre): void => applyCommand(w, { type: 'manoeuvre', shipId: 1, order, targetId: 2 });

describe('ST-3: orders to the helmsman in a fight', () => {
  it('80, 140 and 250 m; the other two are not about a distance', () => {
    expect(MANOEUVRES.map((m) => stationM(m))).toEqual([80, 140, 250, null, null]);
  });

  it('keeps the distance you asked for, her on the beam', () => {
    for (const order of ['near', 'mid', 'far'] as const) {
      const { w, me, foe } = duel();
      give(w, order);
      sail(w, 150);
      const ds: number[] = [];
      sail(w, 60, () => ds.push(Math.hypot(foe.x - me.x, foe.y - me.y)));
      const mean = ds.reduce((a, b) => a + b, 0) / ds.length;
      expect(Math.abs(mean - stationM(order)!), `${order}: ${Math.round(mean)} m`).toBeLessThan(45);
    }
  });

  it('gets astern of her and crosses her wake with a loaded side', () => {
    const { w, me, foe } = duel();
    give(w, 'stern');
    let raking = 0;
    let n = 0;
    sail(w, 100);
    sail(w, 100, () => {
      n++;
      if (offWake(me, foe) < (P.sternArcDeg * Math.PI) / 180 && Math.hypot(foe.x - me.x, foe.y - me.y) < P.sternReachM + 30) raking++;
    });
    expect(raking / n).toBeGreaterThan(0.5);
    // in the wake: across it when a side is loaded, after her while both load
    Object.assign(me, { x: foe.x - 80, y: foe.y, headingRad: 0, reloadPort: 0, reloadStarboard: 0 });
    delete me.gunReload;
    expect(Math.abs(Math.cos(sternMove(w, {}, me, foe, []).headingRad))).toBeLessThan(0.5);
    Object.assign(me, { reloadPort: 20, reloadStarboard: 20 });
    expect(Math.cos(sternMove(w, {}, me, foe, []).headingRad)).toBeGreaterThan(0.9);
  });

  it('runs until he is free, and tells so', () => {
    const { w, me, foe } = duel();
    give(w, 'away');
    foe.speed = 0;
    foe.sailLevel = 0;
    let free = false;
    sail(w, 200, () => (free ||= w.events.some((e) => e.type === 'manoeuvre' && e.what === 'free')));
    expect(free).toBe(true);
    expect(Math.hypot(foe.x - me.x, foe.y - me.y)).toBeGreaterThan(P.freeM - 5);
    expect(routeOf(w, 1)).toBeUndefined();
    expect(me.sailLevel).toBeGreaterThan(0.9); // (not the stop at the end of a route)
  });

  it('your rudder ends it; your sails stay yours; a route from the chart waits and goes on', () => {
    const { w, me, foe } = duel();
    applyCommand(w, { type: 'setRoute', shipId: 1, points: [{ x: 3000, y: 0 }] });
    give(w, 'mid');
    expect(routeOf(w, 1)!.points).toHaveLength(1);
    applyCommand(w, { type: 'setSails', shipId: 1, value: 0.5 });
    sail(w, 5);
    expect(me.sailLevel).toBe(0.5);
    foe.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    sail(w, 1);
    expect(routeOf(w, 1)!.man).toBeUndefined();
    expect(routeOf(w, 1)!.points).toHaveLength(1);
    delete foe.struck;
    give(w, 'near');
    applyCommand(w, { type: 'setRudder', shipId: 1, value: 1 });
    expect(routeOf(w, 1)).toBeUndefined();
  });

  it('no order against yourself, a wreck, one too far off or one the lookout does not see', () => {
    const { w, foe } = duel();
    applyCommand(w, { type: 'manoeuvre', shipId: 1, order: 'mid', targetId: 1 });
    foe.x = P.giveM + 100;
    give(w, 'mid');
    foe.x = 200;
    w.sight = [];
    give(w, 'mid');
    expect(routeOf(w, 1)).toBeUndefined();
  });

  it('two bots against one: the farther one goes for her stern, the other keeps her broadside', () => {
    const { w, me, foe } = duel();
    const mate = { ...foe, id: 3, x: 0, y: -170 } as ShipState;
    w.ships.push(mate);
    Object.assign(foe, { x: 120, y: 0 });
    Object.assign(me, { x: 0, y: 0 });
    w.bots = [newBot(2, 1, { rngState: 4 }), newBot(3, 1, { rngState: 9 })];
    for (const b of w.bots) b.mode = 'engage';
    thinkBots(w, []);
    expect(w.bots[0]!.flank).toBeUndefined();
    expect(w.bots[1]!.flank).toBeDefined();
  });
});
