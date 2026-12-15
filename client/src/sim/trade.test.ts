import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { mapLand } from './data';
import { ECONOMY, newEconomy } from './economy';
import { soldFlag } from './prize';
import { portsOf } from './port';
import { buys, freightGold, goodsOf, seaWayM, stepTrade, windFactor } from './trade';
import { ISLANDS } from './data';
import { PORTS } from './port';

const land = mapLand();
const ports = portsOf(land);
const byName = (n: string) => ports.find((p) => p.name === n)!;

describe('goods and freight', () => {
  it('the far ports make sugar and coffee, the others guns, powder and tobacco; a port buys what it does not make', () => {
    for (const n of ['Havana', 'Santo Domingo', 'San Juan']) expect(goodsOf(byName(n))).toEqual(['sugar', 'coffee']);
    expect(goodsOf(byName('Port Royal'))).toEqual(['guns', 'powder', 'tobacco']);
    expect(goodsOf(byName('Pirate Haven'))).toEqual([]);
    expect(buys(byName('Port Royal'), 'sugar')).toBe(true);
    expect(buys(byName('Havana'), 'sugar')).toBe(false);
  });

  it('pays by the ton, more for every km by sea', () => {
    expect(freightGold('guns', 100, 0)).toBe(Math.round(100 * ECONOMY.goods['guns']! * ECONOMY.freightMult));
    expect(freightGold('guns', 100, 10)).toBe(Math.round(100 * ECONOMY.goods['guns']! * (1 + 10 * ECONOMY.farBonusPerKm) * ECONOMY.freightMult));
    expect(seaWayM(land, byName('Leogane'), byName('Santo Domingo'))).toBeGreaterThan(6000); // round the land, not over it
  });
});

describe('a merchant voyage', () => {
  it('earns for the port she loaded at, with what is left in the hold, and loads again for home', () => {
    const world = createArenaWorld(7, 10);
    world.economy = newEconomy(PORTS.length);
    for (const s of world.ships) if (s.nation === 'netherlands') s.nation = 'spain'; // a nation's own merchants (the Dutch: e13.test.ts)
    stepTrade(world, ISLANDS);
    const ship = world.ships.find((s) => s.consign)!;
    expect(ship).toBeDefined();
    expect(ship.home).toBeDefined();
    const { from, to } = ship.consign!;
    ship.cargo = 0.5; // some of the load went overboard
    Object.assign(ship, { x: PORTS[to]!.x, y: PORTS[to]!.y });
    stepTrade(world, ISLANDS);
    const money = world.economy.ports[from]!;
    expect(money.cargoes).toBeGreaterThanOrEqual(1);
    expect(money.trade).toBeGreaterThan(0);
    expect(ship.consign!.from).toBe(to);
    expect(world.events.some((e) => e.type === 'tradeDone' && e.shipId === ship.id && e.from === from)).toBe(true);
  });

  it('sells cargo taken from somebody in a port that serves the ship', () => {
    const world = createArenaWorld(7, 10);
    world.economy = newEconomy(PORTS.length);
    const k = PORTS.findIndex((p) => !p.haven);
    const ship = world.ships.find((s) => s.shipClass === 'frigate' || s.shipClass === 'brigantine' || s.shipClass === 'sloop')!;
    Object.assign(ship, { x: PORTS[k]!.x, y: PORTS[k]!.y, cargo: 0.2, gold: 0, nation: 'pirates' });
    world.economy.calls[ship.id] = { port: k, served: true, until: {} };
    stepTrade(world, ISLANDS);
    expect(ship.cargo).toBe(0);
    expect(ship.gold).toBeGreaterThan(0);
  });
});

describe('a ship sold in a pirate haven', () => {
  it('a merchant is bought by the Dutch, now and then by the port nation; never the black flag', () => {
    const rng = { rngState: 5 };
    const flags = Array.from({ length: 100 }, () => soldFlag(rng, 'spain', true));
    expect(new Set(flags)).toEqual(new Set(['netherlands', 'spain']));
    for (let i = 0; i < 20; i++) expect(soldFlag(rng, 'pirates', true)).not.toBe('pirates');
    expect(soldFlag(rng, 'pirates', false)).toBe('pirates');
    expect(soldFlag(rng, 'spain', false)).toBe('spain');
  });

});

describe('E1-4b: the wind and the caravan', () => {
  it('windFactor: a way dead to windward counts upwindWeight, a way across or downwind counts 1, in between it grows', () => {
    const world = createArenaWorld(7, 6);
    world.wind.fromRad = 0; // from the east: east is upwind
    const here = { x: 0, y: 0 };
    expect(windFactor(world, here, { x: 5000, y: 0 })).toBeCloseTo(ECONOMY.upwindWeight, 5);
    expect(windFactor(world, here, { x: -5000, y: 0 })).toBe(1);
    expect(windFactor(world, here, { x: 0, y: 5000 })).toBe(1);
    const half = windFactor(world, here, { x: Math.cos((ECONOMY.upwindDeg / 2) * (Math.PI / 180)) * 5000, y: Math.sin((ECONOMY.upwindDeg / 2) * (Math.PI / 180)) * 5000 });
    expect(half).toBeGreaterThan(ECONOMY.upwindWeight);
    expect(half).toBeLessThan(1);
  });

  it('a follower that cannot enter her leader\'s port leaves the caravan: no new voyage every step', () => {
    const world = createArenaWorld(7, 10);
    world.economy = newEconomy(PORTS.length);
    for (const s of world.ships) if (s.nation === 'netherlands') s.nation = 'spain';
    stepTrade(world, ISLANDS);
    const traders = world.ships.filter((s) => s.consign);
    expect(traders.length).toBeGreaterThanOrEqual(2);
    const [leader, follower] = traders as [typeof traders[0], typeof traders[0]];
    PORTS.push({ ...PORTS[0]!, name: 'Test Cove' }); // (the test sea has two ports: a third one for the leader's way)
    const other = PORTS.length - 1;
    leader!.consign = { ...leader!.consign!, to: other };
    const fb = world.bots.find((b) => b.shipId === follower!.id)!;
    fb.caravanOf = leader!.id;
    fb.blockedPorts = [{ port: PORTS[other]!.name, seconds: 100 }];
    world.events = [];
    try {
      for (let i = 0; i < 30; i++) stepTrade(world, ISLANDS);
    } finally {
      PORTS.pop();
    }
    expect(fb.caravanOf).toBeUndefined();
    expect(world.events.filter((e) => e.type === 'cargoLoaded' && e.shipId === follower!.id).length).toBeLessThanOrEqual(1);
  });
});
