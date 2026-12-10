// M4-4: the player boards, decides about the prize (window), takes the ship.
import { describe, expect, it } from 'vitest';
import { newBot } from './bot';
import { applyCommand } from './commands';
import { canBoard, capture, stepBoarding } from './boarding';
import { SHIP_CLASSES } from './data';
import { prizeOptions, prizeValue, stepPrizes } from './prize';
import { Simulation } from './simulation';
import type { ShipState, World } from './types';
import { prizeWindowOf } from './captains';

const Y = 3500;

function shipOf(id: number, shipClass: string, x = 0, y = Y): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id === 1 ? 0 : 1, repairing: false,
  };
}

/** Player (id 1, sloop) beside a bot ship (id 2). */
function playerWorld(target = 'fluyt'): World {
  const w: World = { tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [shipOf(1, 'sloop'), shipOf(2, target, 0, Y + 20)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.ships[0]!.nation = 'pirates';
  w.ships[1]!.nation = 'spain';
  w.bots.push(newBot(2, 1, w));
  applyCommand(w, { type: 'addCaptain', shipId: 1, name: 'YOU', manualBoarding: false });
  return w;
}

describe('M4-4 the player captures', () => {
  it('boarding a struck ship opens the window: the prize waits struck, no choice made yet', () => {
    const w = playerWorld();
    w.ships[1]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(canBoard(w, w.ships[0]!, w.ships[1]!)).toBe(true);
    applyCommand(w, { type: 'board', shipId: 1, targetId: 2 });
    expect(prizeWindowOf(w, 1)).toEqual({ prizeId: 2 });
    expect(w.events.some((e) => e.type === 'prizeAsk')).toBe(true);
    expect(w.events.some((e) => e.type === 'prizeChoice')).toBe(false);
    expect(w.ships[1]!.struck).toBeDefined();
    expect(w.ships[1]!.sunk).toBe(false);
  });
  it('a bot captor never opens a window', () => {
    const w = playerWorld();
    w.ships[0]!.team = 1;
    w.ships[1]!.team = 0;
    w.ships[0]!.struck = { byShipId: 2, seconds: 0, aloneSeconds: 0 };
    applyCommand(w, { type: 'board', shipId: 2, targetId: 1 });
    expect(prizeWindowOf(w, 1)).toBeUndefined();
  });
  it('the choices: take / prize / sink / release; the prize needs men to spare', () => {
    const w = playerWorld();
    const [take, prize, sink, release] = prizeOptions(w.ships[0]!, w.ships[1]!);
    expect([take?.choice, prize?.choice, sink?.choice, release?.choice]).toEqual(['take', 'prize', 'sink', 'release']);
    expect(take?.ok && sink?.ok && release?.ok).toBe(true);
    w.ships[0]!.crew = 3;
    expect(prizeOptions(w.ships[0]!, w.ships[1]!)[1]?.ok).toBe(false);
  });
  it('sink: scuttled by the player (the goal counts it as his), window closed', () => {
    const w = playerWorld();
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    w.events = [];
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'sink' });
    expect(w.ships[1]!.sunk).toBe(true);
    expect(w.events.some((e) => e.type === 'sunk' && e.shipId === 2 && e.byShipId === 1)).toBe(true);
    expect(prizeWindowOf(w, 1)).toBeUndefined();
  });
  it('prize: a prize crew goes over, the prize sails to port under your flag', () => {
    const w = playerWorld();
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    const before = w.ships[0]!.crew ?? SHIP_CLASSES['sloop']!.crew;
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'prize' });
    expect(w.ships[1]!.prizeOf?.captorId).toBe(1);
    expect(w.ships[1]!.team).toBe(0);
    expect(w.bots.find((b) => b.shipId === 2)?.mode).toBe('port');
    expect(w.ships[0]!.crew ?? 0).toBeLessThan(before);
    expect(prizeWindowOf(w, 1)).toBeUndefined();
  });
  it('release: the ship sails on, nothing gained', () => {
    const w = playerWorld();
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'release' });
    expect(w.ships[1]!.struck).toBeUndefined();
    expect(w.ships[1]!.prizeOf).toBeUndefined();
    expect(w.ships[1]!.sunk).toBe(false);
  });
  it('a decision outside the window (or about another ship) is ignored', () => {
    const w = playerWorld();
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'sink' });
    expect(w.ships[1]!.sunk).toBe(false);
  });
  it('take: the player keeps id 1 and his flag, in the prize hull; the old hull is left empty and sinks', () => {
    const w = playerWorld('caravel');
    w.ships[0]!.gold = 100;
    w.ships[0]!.crew = 15;
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    w.ships[0]!.crew = 17; // M4c-9: captives now fill a short crew; this test keeps the old 15 + 2 men (too few to send the old ship)
    const goldAfterPlunder = w.ships[0]!.gold ?? 0;
    const menAfterPlunder = w.ships[0]!.crew ?? 0; // 15 and the beaten men who joined (D64)
    w.events = [];
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'take' });
    const me = w.ships[0]!;
    const old = w.ships[1]!;
    expect(me.id).toBe(1);
    expect(me.shipClass).toBe('caravel');
    expect(me.team).toBe(0);
    expect(me.nation).toBe('pirates');
    expect(me.struck).toBeUndefined();
    expect(me.gold).toBe(goldAfterPlunder); // M4e-5b: ~17 men cannot sail a caravel (12) and send a sloop (10): no gold, scuttled
    expect(me.crew).toBe(Math.min(menAfterPlunder, SHIP_CLASSES['caravel']!.crew));
    expect(prizeValue('sloop')).toBeGreaterThan(0);
    expect(old.id).toBe(2);
    expect(old.shipClass).toBe('sloop');
    expect(old.sunk).toBe(true);
    expect(old.abandoned).toBe(true);
    expect(old.crew).toBe(0);
    expect(w.bots.some((b) => b.shipId === 2)).toBe(false);
    expect(prizeWindowOf(w, 1)).toBeUndefined();
    expect(w.events.some((e) => e.type === 'prizeChoice' && e.choice === 'take')).toBe(true);
  });
  it('the window closes by itself when the prize goes down', () => {
    const w = playerWorld();
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    w.ships[1]!.sunk = true;
    stepPrizes(w, 1 / 30);
    expect(prizeWindowOf(w, 1)).toBeUndefined();
  });
  it('a fight the player wins by boarding also ends in the window', () => {
    const w = playerWorld('sloop');
    w.ships[1]!.crew = 2;
    applyCommand(w, { type: 'board', shipId: 1, targetId: 2 });
    for (let i = 0; i < 30 * 14 && !prizeWindowOf(w, 1) && w.boardings; i++) stepBoarding(w, 1 / 30);
    if (w.ships[1]!.crew === 0 || w.events.some((e) => e.type === 'captured')) expect(prizeWindowOf(w, 1)?.prizeId).toBe(2);
  });
  it('through the simulation: board a struck ship, take it, sail on for a minute without trouble', () => {
    const w = playerWorld('caravel');
    w.ships[1]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    const sim = new Simulation(w);
    sim.queueCommand({ type: 'board', shipId: 1, targetId: 2 });
    sim.update(0.1);
    expect(prizeWindowOf(sim.world, 1)?.prizeId).toBe(2);
    sim.takeEvents();
    sim.queueCommand({ type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'take' });
    sim.update(1 / 30);
    expect(prizeWindowOf(sim.world, 1)).toBeUndefined();
    sim.world.ships[0]!.headingRad = Math.PI; // downwind (the wind blows from the east)
    sim.queueCommand({ type: 'setSails', shipId: 1, value: 1 });
    for (let i = 0; i < 60; i++) sim.update(1);
    const me = sim.world.ships[0]!;
    expect(me.id).toBe(1);
    expect(me.shipClass).toBe('caravel');
    expect(me.sunk).toBe(false);
    expect(me.speed).toBeGreaterThan(0);
    // M4e-5b: a full sloop crew can sail the caravel and send the old sloop to port as a prize.
    expect(sim.world.ships[1]!.sunk).toBe(false);
    expect(sim.world.ships[1]!.prizeOf?.captorId).toBe(1);
    expect(sim.world.bots.map((b) => b.mode)).toEqual(['port']);
  });
});
