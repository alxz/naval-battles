// M4-5 (D84): lifeboats.
import { ABANDONED } from './causes';
import { describe, expect, it } from 'vitest';
import { CREW_SURPLUS, crewCap, LIFEBOAT, SHIP_CLASSES } from './data';
import { boatMen, menTaken, stepLifeboats } from './lifeboat';
import type { ShipState, World } from './types';

function shipOf(id: number, shipClass: string, x: number, y: number, more: Partial<ShipState> = {}): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false, ...more,
  };
}
function worldOf(ships: ShipState[]): World {
  return { tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}

describe('M4-5 lifeboats', () => {
  it('a boat takes a share of the crew; too few men, no boat', () => {
    expect(boatMen(100)).toBe(LIFEBOAT.maxMen);
    expect(boatMen(20)).toBe(Math.floor(20 * LIFEBOAT.share));
    expect(boatMen(6)).toBe(0);
  });
  it('a ship takes the men up to its full crew plus the class surplus (M4c-4)', () => {
    const s = shipOf(2, 'sloop', 0, 0, { crew: SHIP_CLASSES['sloop']!.crew - 3 });
    expect(menTaken(10, s)).toBe(3 + 3);
    const full = shipOf(3, 'frigate', 0, 0, { crew: SHIP_CLASSES['frigate']!.crew });
    expect(menTaken(12, full)).toBe(10);
    const over = shipOf(4, 'sloop', 0, 0, { crew: SHIP_CLASSES['sloop']!.crew + 3 });
    expect(menTaken(5, over)).toBe(0);
  });
  it('the surplus per class is as set by the developer (7 Dec)', () => {
    expect(CREW_SURPLUS).toEqual({ sloop: 3, fluyt: 5, caravel: 5, brigantine: 6, frigate: 10 });
    expect(crewCap('brigantine')).toBe(SHIP_CLASSES['brigantine']!.crew + 6);
  });
  it('a sunk ship launches a boat; a ship alongside takes the men', () => {
    const dead = shipOf(1, 'frigate', 0, 0, { sunk: true, hull: 0 });
    const rescuer = shipOf(2, 'sloop', 10, 0, { crew: 20 });
    const w = worldOf([dead, rescuer]);
    w.events.push({ type: 'sunk', shipId: 1, byShipId: 2, x: 0, y: 0 });
    stepLifeboats(w, 1 / 30);
    expect(w.events.some((e) => e.type === 'lifeboat' && e.men > 0)).toBe(true);
    expect(w.events.some((e) => e.type === 'rescued' && e.byShipId === 2)).toBe(true);
    expect(rescuer.crew).toBeGreaterThan(20);
    expect(w.lifeboats).toEqual([]);
  });
  it('an untaken boat drifts down the wind and vanishes', () => {
    const dead = shipOf(1, 'frigate', 0, 0, { sunk: true, hull: 0 });
    const w = worldOf([dead]);
    w.events.push({ type: 'sunk', shipId: 1, byShipId: 2, x: 0, y: 0 });
    stepLifeboats(w, 10);
    expect(Math.hypot(w.lifeboats![0]!.x, w.lifeboats![0]!.y)).toBeCloseTo(LIFEBOAT.driftMs * 10, 3);
    w.events = [];
    stepLifeboats(w, LIFEBOAT.seconds);
    expect(w.lifeboats).toEqual([]);
  });
  it('an abandoned hull or a fast or struck ship does not count', () => {
    const w = worldOf([shipOf(1, 'frigate', 0, 0, { sunk: true }), shipOf(2, 'sloop', 5, 0, { speed: 9, crew: 10 }), shipOf(3, 'sloop', 5, 5, { struck: { byShipId: 9, seconds: 0 } as never, crew: 10 })]);
    w.events.push({ type: 'sunk', shipId: 1, byShipId: 9, x: 0, y: 0 });
    stepLifeboats(w, 1 / 30);
    expect(w.events.some((e) => e.type === 'rescued')).toBe(false);
    const v = worldOf([shipOf(1, 'frigate', 0, 0, { sunk: true })]);
    v.events.push({ type: 'sunk', shipId: 1, byShipId: ABANDONED, x: 0, y: 0 });
    stepLifeboats(v, 1 / 30);
    expect(v.lifeboats ?? []).toEqual([]);
  });
});

describe('M4-11 boats to rescue', () => {
  it('the nearest boat in sight with room aboard; none when the crew is full, far away or its own', async () => {
    const { boatToRescue } = await import('./lifeboat');
    const ship = shipOf(2, 'sloop', 0, 0, { crew: SHIP_CLASSES['sloop']!.crew - 4 });
    const w = worldOf([ship]);
    w.lifeboats = [
      { fromId: 5, x: 500, y: 0, men: 3, seconds: 0 },
      { fromId: 6, x: 200, y: 0, men: 3, seconds: 0 },
      { fromId: 2, x: 50, y: 0, men: 3, seconds: 0 },
    ];
    expect(boatToRescue(w, ship, 700)?.fromId).toBe(6);
    expect(boatToRescue(w, ship, 100)).toBeNull();
    const full = shipOf(3, 'sloop', 0, 0, { crew: crewCap('sloop') });
    expect(boatToRescue(w, full, 700)).toBeNull();
  });
});
