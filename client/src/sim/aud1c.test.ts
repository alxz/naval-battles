// AUD-1c: the pace of the bots (B6) and what a bot is paid for a ship it sends to port as a prize (B11).
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});

import { createArenaWorld } from './arena';
import { capture } from './boarding';
import { harbourSails, sailsForSpeed } from './bot';
import { BOTS, ISLANDS, NET, SHIP_CLASSES } from './data';
import { ECONOMY, newEconomy } from './economy';
import { stepPayouts } from './payouts';
import { PORTS, inHarbour, portsCached } from './port';
import { Simulation } from './simulation';
import { targetSpeed } from './step';
import { createWorld } from './world';
import type { ShipState, World } from './types';

const isTrader = (s: ShipState): boolean => !!SHIP_CLASSES[s.shipClass]?.trader;

describe('B6: the helmsmen know how fast ships sail in this battle', () => {
  const wind = { fromRad: -Math.PI / 2, strength: 1 };
  const ship = { ...createWorld(5150, 1).ships[0]!, headingRad: 0 };
  const params = SHIP_CLASSES[ship.shipClass]!;

  it('the sails give the wanted speed at every speed factor', () => {
    for (const speedScale of [0.5, 1, 1.15, NET.speedScale, 2]) {
      const sails = sailsForSpeed(ship, params, { wind, speedScale }, 3, 0.05);
      expect(targetSpeed({ ...ship, sailLevel: sails }, params, wind, { speedScale, windDrift: true }), String(speedScale)).toBeCloseTo(3, 6);
    }
  });

  it('a harbour is entered at the same speed in a LAN game as in the arena', () => {
    const port = portsCached(ISLANDS).find((p) => inHarbour(p.x, p.y, portsCached(ISLANDS)))!;
    const inside = { ...ship, x: port.x, y: port.y };
    for (const speedScale of [1, NET.speedScale]) {
      const sails = harbourSails(inside, params, { wind, speedScale }, ISLANDS, 1);
      expect(targetSpeed({ ...inside, sailLevel: sails }, params, wind, { speedScale, windDrift: true })).toBeCloseTo(BOTS.harbourSpeedMps, 6);
    }
  });

  it('the simulation tells the world its factor; at x1 the world has no such field (old saves, the arena)', () => {
    const sim = new Simulation(createWorld(5150, 1));
    sim.update(1 / 30 + 1e-9);
    expect('speedScale' in sim.world).toBe(false);
    sim.tuning.speedScale = 1.5;
    sim.update(1 / 30 + 1e-9);
    expect(sim.world.speedScale).toBe(1.5);
    sim.tuning.speedScale = 1;
    sim.update(1 / 30 + 1e-9);
    expect('speedScale' in sim.world).toBe(false);
  });
});

describe('B11: a bot that sends the beaten ship to port as a prize', () => {
  /** A frigate full of men takes `beaten`: the bot rule sends her to port at once, under the winner's flag. */
  function taken(winnerNation: string, beatenNation: string, trader: boolean): { w: World; winner: ShipState; beaten: ShipState } {
    const w = createArenaWorld(5150, 20);
    w.economy = newEconomy(PORTS.length);
    for (const m of w.economy.ports) m.treasury = 5000;
    const winner = w.ships.find((s) => !isTrader(s))!;
    const beaten = w.ships.find((s) => s.id !== winner.id && isTrader(s) === trader)!;
    Object.assign(winner, { shipClass: 'frigate', nation: winnerNation, crew: 90, gold: 0 });
    Object.assign(beaten, { nation: beatenNation, crew: 4, gold: 0 });
    delete beaten.falseFlag;
    if (beatenNation === 'pirates') beaten.bounty = 240;
    w.events = [];
    capture(w, winner, beaten, 0, 0, 0);
    expect(beaten.prizeOf).toBeDefined();
    expect(beaten.nation).toBe(winnerNation);
    stepPayouts(w);
    return { w, winner, beaten };
  }

  it('a warship is paid the price on the head of the pirate, once', () => {
    const { w, winner, beaten } = taken('england', 'pirates', false);
    expect(w.events.filter((e) => e.type === 'bounty')).toMatchObject([{ byShipId: winner.id, gold: 240 }]);
    expect(winner.gold).toBe(240);
    expect(beaten.bounty).toBe(0);
  });

  it('the price on the head of a pirate rises when he takes a merchant', () => {
    expect(taken('pirates', 'england', true).winner.bounty).toBe(ECONOMY.bountyPerMerchant);
  });

  it('no price for a warship of a nation, taken by another nation', () => {
    const { w } = taken('england', 'spain', false);
    expect(w.events.some((e) => e.type === 'bounty' || e.type === 'prizeMoney')).toBe(false);
  });
});
