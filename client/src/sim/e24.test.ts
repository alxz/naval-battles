// E2-4: bounties. A price on an outlaw's head grows with every merchant he sinks or takes; a nation's warship that sinks or
// takes him is paid by the nearest port of its flag.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { SHIP_CLASSES } from './data';
import { ECONOMY, newEconomy } from './economy';
import { stepPayouts } from './payouts';
import { PORTS, type Port } from './port';
import type { ShipState, World } from './types';

const NATION_PORTS: Port[] = [
  { ...PORTS[0]!, name: 'Havana', owner: 'spain', haven: false, harbourR: undefined },
  { ...PORTS[1]!, name: 'Santiago', owner: 'france', haven: false, harbourR: undefined },
];
const isTrader = (s: ShipState): boolean => !!SHIP_CLASSES[s.shipClass]?.trader;

function scene(): { w: World; pirate: ShipState; navy: ShipState; merchant: ShipState } {
  const w = createArenaWorld(5150, 20);
  w.economy = newEconomy(NATION_PORTS.length);
  w.events = [];
  const merchant = w.ships.find((s) => isTrader(s) && s.nation !== 'pirates')!;
  const warships = w.ships.filter((s) => !isTrader(s) && s.id !== merchant.id);
  const pirate = warships[0]!;
  const navy = warships[1]!;
  pirate.nation = 'pirates';
  navy.nation = 'spain';
  navy.gold = 0;
  Object.assign(navy, { x: NATION_PORTS[0]!.x + 100, y: NATION_PORTS[0]!.y });
  for (const s of [pirate, merchant]) delete s.prizeOf;
  return { w, pirate, navy, merchant };
}

describe('E2-4: the price on a head', () => {
  it('rises by a step for every merchant an outlaw sinks, up to the cap', () => {
    const { w, pirate, merchant } = scene();
    for (let i = 0; i < 20; i++) {
      w.events = [{ type: 'sunk', shipId: merchant.id, byShipId: pirate.id, x: 0, y: 0 }];
      stepPayouts(w, ECONOMY, NATION_PORTS);
      if (i === 0) expect(pirate.bounty).toBe(ECONOMY.bountyPerMerchant);
    }
    expect(pirate.bounty).toBe(ECONOMY.bountyMax);
  });

  it('a nation warship that sinks a merchant earns no price', () => {
    const { w, navy, merchant } = scene();
    w.events = [{ type: 'sunk', shipId: merchant.id, byShipId: navy.id, x: 0, y: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(navy.bounty).toBeUndefined();
  });

  it('a taken merchant raises it too, a retaken one does not', () => {
    const { w, pirate, merchant } = scene();
    const base = { type: 'captured' as const, shipId: merchant.id, byShipId: pirate.id, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 0, cargoT: 0, joined: 0 };
    w.events = [{ ...base, retaken: true }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(pirate.bounty).toBeUndefined();
    w.events = [base];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(pirate.bounty).toBe(ECONOMY.bountyPerMerchant);
  });
});

describe('E2-4: paying the bounty', () => {
  it('sinking an outlaw pays the prize money and the bounty from the nearest port of the winner', () => {
    const { w, pirate, navy } = scene();
    pirate.bounty = 240;
    const purse = w.economy!.ports[0]!;
    const before = purse.treasury;
    w.events = [{ type: 'sunk', shipId: pirate.id, byShipId: navy.id, x: 0, y: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(navy.gold).toBe(ECONOMY.prizeMoneyGold + 240);
    expect(purse.treasury).toBe(before - ECONOMY.prizeMoneyGold - 240);
    expect(purse.bounties).toBe(240);
    expect(purse.prizeMoney).toBe(ECONOMY.prizeMoneyGold);
    expect(pirate.bounty).toBe(0);
    expect(w.events.some((e) => e.type === 'bounty' && e.gold === 240)).toBe(true);
  });

  it('taking an outlaw pays only the bounty (the ship is sold)', () => {
    const { w, pirate, navy } = scene();
    pirate.bounty = 120;
    const purse = w.economy!.ports[0]!;
    const before = purse.treasury;
    w.events = [{ type: 'captured', shipId: pirate.id, byShipId: navy.id, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 0, cargoT: 0, joined: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(navy.gold).toBe(120);
    expect(purse.treasury).toBe(before - 120);
  });

  it('an empty purse pays what it has; the price is gone either way', () => {
    const { w, pirate, navy } = scene();
    pirate.bounty = 500;
    w.economy!.ports[0]!.treasury = 150;
    w.events = [{ type: 'sunk', shipId: pirate.id, byShipId: navy.id, x: 0, y: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(navy.gold).toBe(150);
    expect(w.economy!.ports[0]!.treasury).toBe(0);
    expect(pirate.bounty).toBe(0);
  });

  it('a pirate who sinks another pirate is paid nothing', () => {
    const { w, pirate, navy } = scene();
    navy.nation = 'pirates';
    pirate.bounty = 300;
    w.events = [{ type: 'sunk', shipId: pirate.id, byShipId: navy.id, x: 0, y: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(navy.gold ?? 0).toBe(0);
  });

  it('without a bounty an enemy sunk still brings the old prize money', () => {
    const { w, pirate, navy } = scene();
    w.events = [{ type: 'sunk', shipId: pirate.id, byShipId: navy.id, x: 0, y: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(navy.gold).toBe(ECONOMY.prizeMoneyGold);
  });
});
