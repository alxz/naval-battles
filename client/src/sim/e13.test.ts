// E1-3: the Dutch guilds and what the ports pay out.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { ISLANDS, SHIP_CLASSES } from './data';
import { ECONOMY, GUILD, newEconomy, payerOf, purseAt } from './economy';
import { merchantNationFor, warshipNationFor } from './nation';
import { stepPayouts } from './payouts';
import { PORTS, type Port } from './port';
import { freightGold, rehome, stepTrade } from './trade';
import type { ShipState, World } from './types';

/** Two ports of nations (the test sea's own ports fly no flag). */
const NATION_PORTS: Port[] = [
  { ...PORTS[0]!, name: 'Havana', owner: 'spain', haven: false, harbourR: undefined },
  { ...PORTS[1]!, name: 'Santiago', owner: 'spain', haven: false, harbourR: undefined },
];

const isTrader = (s: ShipState): boolean => !!SHIP_CLASSES[s.shipClass]?.trader;

function scene(): World {
  const w = createArenaWorld(5150, 20);
  w.economy = newEconomy(PORTS.length);
  w.events = [];
  return w;
}

describe('E1-3: flags', () => {
  it('no Dutch warship; most honest merchants are Dutch', () => {
    for (let id = 1; id < 200; id++) expect(warshipNationFor(7, id)).not.toBe('netherlands');
    const flags = Array.from({ length: 400 }, (_, i) => merchantNationFor(7, i, ECONOMY.merchantOtherFlagShare));
    const dutch = flags.filter((f) => f === 'netherlands').length;
    expect(dutch).toBeGreaterThan(260);
    expect(dutch).toBeLessThan(340);
    expect(flags).not.toContain('pirates');
    for (const s of createArenaWorld(5150, 30).ships) if (!isTrader(s)) expect(s.nation).not.toBe('netherlands');
  });
});

describe('E1-3: a Dutch voyage', () => {
  it('the ports take the duty, the guilds the rest', () => {
    const w = scene();
    stepTrade(w, ISLANDS);
    const ship = w.ships.find((s) => s.nation === 'netherlands' && s.consign && !PORTS[s.consign.to]!.haven)!;
    const { from, to } = ship.consign!;
    expect(ship.consign!.guild).toBe(true);
    expect(payerOf(ship)).toBe(GUILD);
    ship.cargo = 0.5;
    Object.assign(ship, { x: PORTS[to]!.x, y: PORTS[to]!.y });
    const before = w.economy!.guild!.treasury;
    w.events = [];
    stepTrade(w, ISLANDS);
    const done = w.events.find((e) => e.type === 'tradeDone' && e.shipId === ship.id);
    expect(done && done.type === 'tradeDone' && done.guild).toBe(true);
    const duty = done && done.type === 'tradeDone' ? done.duty! : 0;
    expect(duty).toBeGreaterThan(0);
    expect((w.economy!.ports[from]!.duties ?? 0) + (w.economy!.ports[to]!.duties ?? 0)).toBe(duty);
    expect(w.economy!.guild!.treasury).toBe(before + (done && done.type === 'tradeDone' ? done.gold : 0));
    expect(freightGold('sugar', 10, 1)).toBeGreaterThan(0);
  });
});

describe('E1-3: payouts', () => {
  it('a merchant lost out of a caravan is paid for once; a lone one is not', () => {
    const w = scene();
    const [a, b] = w.ships.filter(isTrader);
    const bot = w.bots.find((x) => x.shipId === a!.id)!;
    for (const s of [a!, b!]) {
      s.consign = { from: 0, to: 1, good: 'sugar' };
      s.gold = 0;
      const sb = w.bots.find((x) => x.shipId === s.id)!;
      delete sb.caravanOf;
      for (const other of w.bots) if (other.escortOf === s.id || other.caravanOf === s.id) { delete other.escortOf; delete other.caravanOf; }
    }
    bot.caravanOf = b!.id + 1000; // she sails with others
    w.events = [{ type: 'sunk', shipId: a!.id, byShipId: -1, x: 0, y: 0 }];
    stepPayouts(w);
    stepPayouts(w);
    expect(a!.gold).toBe(ECONOMY.insuranceGold);
    expect(purseAt(w, 0)!.insurance).toBe(ECONOMY.insuranceGold);
    w.events = [{ type: 'sunk', shipId: b!.id, byShipId: -1, x: 0, y: 0 }];
    stepPayouts(w);
    expect(b!.gold).toBe(0);
  });

  it('a nation warship gets prize money for a pirate sunk; an empty treasury pays nothing', () => {
    const w = scene();
    const [a, b] = w.ships.filter((s) => !isTrader(s));
    Object.assign(a!, { nation: 'spain', gold: 0 });
    Object.assign(b!, { nation: 'pirates' });
    w.events = [{ type: 'sunk', shipId: b!.id, byShipId: a!.id, x: 0, y: 0 }];
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(a!.gold).toBe(ECONOMY.prizeMoneyGold);
    for (const port of w.economy!.ports) port.treasury = 0;
    stepPayouts(w, ECONOMY, NATION_PORTS);
    expect(a!.gold).toBe(ECONOMY.prizeMoneyGold);
  });

  it('a home port with no gold loses its merchant to a richer one', () => {
    const w = scene();
    const ship = w.ships.find((s) => s.shipClass === 'caravel' || s.shipClass === 'fluyt')!;
    const home = 0;
    Object.assign(ship, { nation: 'spain', home });
    const params = SHIP_CLASSES[ship.shipClass]!;
    expect(rehome(w, ship, params, ECONOMY, NATION_PORTS)).toBe(false);
    w.economy!.ports[home]!.treasury = 0;
    expect(rehome(w, ship, params, ECONOMY, NATION_PORTS)).toBe(true);
    expect(ship.home).not.toBe(home);
    expect(ship.nation).toBe(NATION_PORTS[ship.home!]!.owner);
  });
});
