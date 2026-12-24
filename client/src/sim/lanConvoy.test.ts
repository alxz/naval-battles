// LAN-1: a fast guard in narrow water. Ships sail 1.5 times faster on a LAN; the guard must not turn round in a strait while her merchant sails on.
import { describe, expect, it } from 'vitest';
import { avoidLand, narrowSails, newBot, thinkBots } from './bot';
import { applyCommand } from './commands';
import { BOTS, NET, SHIP_CLASSES } from './data';
import { stepWorld, targetSpeed } from './step';
import { createWorld } from './world';
import type { Island, World } from './types';

/** A strait 200 m wide that runs west to east, 1600 m long. */
const STRAIT: readonly Island[] = [
  { name: 'North', points: [{ x: -300, y: -600 }, { x: 1300, y: -600 }, { x: 1300, y: -100 }, { x: -300, y: -100 }] },
  { name: 'South', points: [{ x: -300, y: 100 }, { x: 1300, y: 100 }, { x: 1300, y: 600 }, { x: -300, y: 600 }] },
];

/** A sloop beats through the strait after her merchant, who lies 900 m ahead; the wind comes from the east. Where is she after each minute? */
function beat(speedScale: number, minutes: number): number[] {
  const w: World = createWorld(11, 2);
  const [me, guard, trader] = [w.ships[0]!, w.ships[1]!, w.ships[2]!];
  Object.assign(me, { x: -2500, y: 1500, sunk: true });
  Object.assign(guard, { shipClass: 'sloop', nation: 'netherlands', team: 4, x: 0, y: 0, headingRad: 0, speed: 10 });
  Object.assign(trader, { shipClass: 'fluyt', nation: 'netherlands', team: 4, x: 1000, y: 0, headingRad: 0, speed: 0 });
  w.wind = { fromRad: -0.3, baseFromRad: -0.3, strength: 0.8 };
  w.bots = [newBot(guard.id, -1, w)];
  w.bots[0]!.escortOf = trader.id;
  w.speedScale = speedScale;
  const xs: number[] = [];
  for (let i = 1; i <= minutes * 1800; i++) {
    for (const c of thinkBots(w, STRAIT)) applyCommand(w, c);
    stepWorld(w, 1 / 30, { speedScale, windDrift: false, seaEvents: false }, STRAIT);
    Object.assign(trader, { x: 1000, y: 0, speed: 0, headingRad: 0 });
    if (i % 1800 === 0) xs.push(Math.round(guard.x));
  }
  return xs;
}

describe('LAN-1: narrow water', () => {
  it('a sloop beats through a strait of 200 m to her merchant at the speed of a LAN game', () => {
    expect(NET.speedScale).toBeGreaterThanOrEqual(BOTS.fastSeaScale);
    expect(Math.max(...beat(NET.speedScale, 5))).toBeGreaterThan(700);
  });

  it('eases the sails only where she beats near land or the shore turns her back', () => {
    const ship = { ...createWorld(11, 1).ships[0]!, headingRad: 0, x: 0, y: 0 };
    const params = SHIP_CLASSES[ship.shipClass]!;
    const sea = { wind: { fromRad: Math.PI / 2, strength: 1 }, speedScale: 1.5 };
    const speed = (y: number, tack: -1 | 0 | 1, away: number | null): number => targetSpeed({ ...ship, y, sailLevel: narrowSails({ ...ship, y }, params, sea, STRAIT, { tack, escortOf: 2 }, 0, away, 1) }, params, sea.wind, { speedScale: 1.5, windDrift: true });
    const free = speed(0, 0, null);
    expect(speed(0, 1, null)).toBeLessThan(free * 0.7); // beating in the strait
    expect(speed(1500, 1, null)).toBeCloseTo(free, 5); // beating on the open sea
    expect(targetSpeed({ ...ship, sailLevel: narrowSails(ship, params, sea, STRAIT, { tack: 1 }, 0, null, 1) }, params, sea.wind, { speedScale: 1.5, windDrift: true })).toBeCloseTo(free, 5); // no guard: as before
    for (const slow of [1, 1.15]) expect(narrowSails(ship, params, { ...sea, speedScale: slow }, STRAIT, { tack: 1, escortOf: 2 }, 0, null, 1)).toBe(1); // the arena and Solo: as before
    expect(speed(0, 0, Math.PI)).toBeCloseTo(BOTS.narrowMinMps, 5); // turned back by the shore
    expect(speed(0, 0, Math.PI / 4)).toBeCloseTo(free, 5); // a small turn along the shore
    expect(avoidLand({ ...ship, speed: 5 }, params, STRAIT, 0, BOTS)).toBeNull(); // the way ahead is open
  });
});
