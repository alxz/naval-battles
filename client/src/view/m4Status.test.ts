import { describe, expect, it } from 'vitest';
import { m4TallyLines, newM4Tally, shipM4Tag, tallyM4 } from './m4Status';
import type { ShipState, World } from '../sim/types';

const ship = (more: Partial<ShipState> = {}): ShipState => ({
  id: 3, shipClass: 'fluyt', x: 0, y: 0, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
  reloadPort: 0, reloadStarboard: 0, hull: 100, sunk: false, battleSkill: 4, team: 3, repairing: false, ...more,
});
const world = (ships: ShipState[]): World => ({ tick: 0, rngState: 1, wind: { fromRad: 0, strength: 1, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] });

describe('M4 statistics on screen (your note 3 Dec)', () => {
  it('a ship tag shows struck, boarding, prize, crew, gold and the hold', () => {
    const s = ship({ struck: { byShipId: 1, seconds: 0, aloneSeconds: 0 }, crew: 9.4, gold: 300, cargo: 0.5 });
    expect(shipM4Tag(world([s]), s)).toBe('STRUCK to 1 crew 9/18 gold 300 hold 50%');
    const w = world([s]);
    w.boardings = [{ attackerId: 1, defenderId: 3, round: 2, seconds: 4, startAttackers: 60, startDefenders: 18, offsetX: 0, offsetY: 0, clock: 0, ropes: 0, thrown: false, moraleA: 0.75, moraleD: 0.75, lostA: 0, lostD: 0, parleys: 0 }];
    delete s.struck;
    expect(shipM4Tag(w, s)).toContain('BOARDING <- 1 r2');
    const p = ship({ prizeOf: { captorId: 1, seconds: 40.2, valueGold: 2000, team: 3 } });
    expect(shipM4Tag(world([p]), p)).toContain('PRIZE of 1 40s');
  });
  it('the tally counts this game events; mine are the ship I sail or follow', () => {
    const t = newM4Tally();
    tallyM4(t, [
      { type: 'struck', shipId: 3, byShipId: 1, reason: 'hit', crewShare: 0.2, hullShare: 0.5, chance: 1 },
      { type: 'captured', shipId: 3, byShipId: 1, rounds: 0, lostAttackers: 0, lostDefenders: 0, gold: 400, cargoT: 10, joined: 1 },
      { type: 'prizeChoice', shipId: 3, byShipId: 1, choice: 'prize', prizeCrew: 5 },
      { type: 'prizeSold', shipId: 3, byShipId: 1, gold: 2000, port: 0 },
      { type: 'jettison', shipId: 4, cargo: 0.3, left: 0.3, x: 0, y: 0 },
    ], 1);
    expect(t).toMatchObject({ struck: 1, captures: 1, prizes: 1, sold: 1, soldGold: 2000, myCaptures: 1, myGold: 2400, jettisons: 1 });
    for (const line of m4TallyLines(t)) expect(line.length).toBeLessThanOrEqual(38);
  });
});

import { m4FinalLines } from './m4Status';
describe('final lines (M4-4b)', () => {
  it('count your boardings, plunder and sales', () => {
    const t = newM4Tally();
    expect(m4FinalLines(t)).toEqual([]);
    tallyM4(t, [
      { type: 'boarding', shipId: 1, targetId: 5, attackers: 30, defenders: 10, struck: true },
      { type: 'captured', shipId: 5, byShipId: 1, rounds: 1, lostAttackers: 2, lostDefenders: 3, gold: 90, cargoT: 4, joined: 0 },
      { type: 'oldShipSold', shipId: 5, byShipId: 1, gold: 100, shipClass: 'sloop' },
      { type: 'prizeSold', shipId: 6, byShipId: 1, gold: 50, port: 0 },
    ], 1);
    const lines = m4FinalLines(t);
    expect(lines[0]).toContain('BOARDED 1');
    expect(lines[1]).toContain('PLUNDER 240 GOLD');
    expect(lines[1]).toContain('CARGO 4');
    expect(lines[2]).toContain('PRIZES SOLD 1  OLD SHIPS SOLD 1');
  });
});
