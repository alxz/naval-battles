// MP-1 (D107): a list of living captains instead of the one player. Two scripted captains in one world, no network.
import { describe, expect, it } from 'vitest';
import { newBot } from './bot';
import { applyCommand } from './commands';
import { startBoarding, stepBoarding } from './boarding';
import { SHIP_CLASSES } from './data';
import { addCaptain, captainOf, humanIds, isHuman, migrateLegacyPlayer, prizeWindowOf, removeCaptain } from './captains';
import { applySide } from './sides';
import { stepPerception } from './perception';
import { STEP_SECONDS, stepWorld } from './step';
import { createWorld } from './world';
import { Simulation } from './simulation';
import type { ShipState, World } from './types';

const Y = 3500;

function shipOf(id: number, shipClass: string, x: number, y: number, team: number): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team, repairing: false,
  };
}

/** Two captains (1, 2: sloops, pirates, team 0), each with an enemy fluyt (3, 4) alongside, 2 km apart. */
function twoCaptains(): World {
  const w: World = {
    tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 },
    ships: [shipOf(1, 'sloop', 0, Y, 0), shipOf(2, 'sloop', 2000, Y, 0), shipOf(3, 'fluyt', 0, Y + 20, 1), shipOf(4, 'fluyt', 2000, Y + 20, 1)],
    balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [],
  };
  for (const s of w.ships) s.nation = s.team === 0 ? 'pirates' : 'spain';
  w.bots.push(newBot(3, 1, w), newBot(4, 2, w));
  applyCommand(w, { type: 'addCaptain', shipId: 1, name: 'ANNA', manualBoarding: false });
  applyCommand(w, { type: 'addCaptain', shipId: 2, name: 'BORIS', manualBoarding: false });
  return w;
}

describe('MP-1 the list of captains', () => {
  it('add, update, ask, remove', () => {
    const w = twoCaptains();
    expect(humanIds(w)).toEqual([1, 2]);
    expect(isHuman(w, 1) && isHuman(w, 2)).toBe(true);
    expect(isHuman(w, 3)).toBe(false);
    addCaptain(w, 2, 'BORIS', true); // the same ship again: updated, not doubled
    expect(humanIds(w)).toEqual([1, 2]);
    expect(captainOf(w, 2)?.manualBoarding).toBe(true);
    applyCommand(w, { type: 'removeCaptain', shipId: 1 });
    expect(humanIds(w)).toEqual([2]);
    removeCaptain(w, 2);
    expect(w.captains).toBeUndefined();
  });
  it('a world saved before MP-1 (one player) becomes a list of one captain with his window', () => {
    const w = twoCaptains();
    delete w.captains;
    Object.assign(w, { playerId: 1, boardingManual: true, boardingAutoDefence: false, prizeWindow: { captorId: 1, prizeId: 3 } });
    migrateLegacyPlayer(w);
    expect(w.captains).toEqual([{ shipId: 1, name: 'YOU', manualBoarding: true, prizeWindow: { prizeId: 3 } }]);
    expect(Object.keys(w)).not.toContain('playerId');
    expect(Object.keys(w)).not.toContain('prizeWindow');
    migrateLegacyPlayer(w); // a second run changes nothing
    expect(w.captains).toHaveLength(1);
  });
  it('both captains take a ship: each gets his own window; one cannot decide about the other one\'s prize', () => {
    const w = twoCaptains();
    w.ships[2]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    w.ships[3]!.struck = { byShipId: 2, seconds: 0, aloneSeconds: 0 };
    applyCommand(w, { type: 'board', shipId: 1, targetId: 3 });
    applyCommand(w, { type: 'board', shipId: 2, targetId: 4 });
    expect(prizeWindowOf(w, 1)).toEqual({ prizeId: 3 });
    expect(prizeWindowOf(w, 2)).toEqual({ prizeId: 4 });
    // captain 1 tries to sink captain 2's prize: nothing happens
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 4, choice: 'sink' });
    expect(w.ships[3]!.sunk).toBe(false);
    expect(prizeWindowOf(w, 2)).toEqual({ prizeId: 4 });
    // each decides about his own: the other window stays open until its captain answers
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 3, choice: 'sink' });
    expect(w.ships[2]!.sunk).toBe(true);
    expect(prizeWindowOf(w, 1)).toBeUndefined();
    expect(prizeWindowOf(w, 2)).toEqual({ prizeId: 4 });
    applyCommand(w, { type: 'prizeDecision', shipId: 2, prizeId: 4, choice: 'prize' });
    expect(w.ships[3]!.prizeOf?.captorId).toBe(2);
    expect(prizeWindowOf(w, 2)).toBeUndefined();
  });
  it('manual boarding is per captain: one waits for his plan, the other one fights AUTO', () => {
    const w = twoCaptains();
    addCaptain(w, 1, 'ANNA', true);
    startBoarding(w, w.ships[0]!, w.ships[2]!);
    startBoarding(w, w.ships[1]!, w.ships[3]!);
    for (let i = 0; i < 30 * 8; i++) stepBoarding(w, 1 / 30);
    const of = (id: number) => (w.boardings ?? []).find((b) => b.attackerId === id);
    expect(of(1)?.waiting).toBe('attacker'); // ANNA plans on her screen
    expect(of(1)?.round ?? 0).toBe(0);
    const second = of(2);
    expect(second === undefined || (second.round ?? 0) >= 1).toBe(true); // BORIS: the waves come by themselves (or it is over already)
  });
  it('one side for all captains: both get the captains\' flag and team 0', () => {
    const w = twoCaptains();
    w.ships[1]!.team = 1;
    w.ships[1]!.nation = 'spain';
    applySide(w.ships, [1, 2], 'pirate', 'england', 5);
    expect(w.ships[0]!.team).toBe(0);
    expect(w.ships[1]!.team).toBe(0);
    expect(w.ships[1]!.nation).toBe('pirates');
  });
  it('two scripted clients steer their own ships through one Simulation', () => {
    const w = twoCaptains();
    w.ships = w.ships.slice(0, 2); // only the two captains' sloops
    w.bots = [];
    const sim = new Simulation(w);
    // client A: full sails, hard to port; client B: half sails, rudder amidships
    sim.queueCommand({ type: 'setSails', shipId: 1, value: 1 });
    sim.queueCommand({ type: 'setRudder', shipId: 1, value: -1 });
    sim.queueCommand({ type: 'setSails', shipId: 2, value: 0.5 });
    for (let i = 0; i < 30 * 20; i++) sim.update(1 / 30);
    const [a, b] = [sim.world.ships[0]!, sim.world.ships[1]!];
    expect(Math.hypot(a.x - 0, a.y - Y)).toBeGreaterThan(10);
    expect(Math.hypot(b.x - 2000, b.y - Y)).toBeGreaterThan(10);
    expect(a.sailLevel).toBe(1);
    expect(b.sailLevel).toBe(0.5);
    expect(Math.abs(a.headingRad - b.headingRad)).toBeGreaterThan(0.3); // A turned, B held her course
  });
  it('friends come to the fight of every captain, not only the first one', () => {
    // friends.test scene: captain 1 at the origin, enemy 2 600 m east, friend warship 3 3000 m west; plus captain 5 far away, joined first
    const w = createWorld(11, 1);
    const [me, foe] = w.ships as [ShipState, ShipState];
    me.x = 0; me.y = 0; me.team = 0;
    foe.x = 600; foe.y = 0; foe.team = 1;
    w.ships.push({ ...foe, id: 3, shipClass: 'brigantine', x: -3000, y: 0, team: 0, hull: 9999 });
    w.ships.push({ ...me, id: 5, x: 0, y: 20000, team: 0 });
    w.bots = [newBot(2, 1, { rngState: 5 }), newBot(3, 1, { rngState: 6 })];
    w.bots[1]!.mode = 'trade';
    w.bots[1]!.enemyId = 1;
    addCaptain(w, 5, 'FAR', false);
    addCaptain(w, 1, 'NEAR', false);
    stepPerception(w, [], 1);
    for (let i = 0; i < 30 * 6; i++) stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false });
    expect(w.bots[1]!.enemyId).toBe(2);
  });
});
