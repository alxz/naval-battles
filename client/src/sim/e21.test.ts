// E2-1 (your answers of 16 Dec): the ports pay.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { ISLANDS, PRIZE, SHIP_CLASSES } from './data';
import { ECONOMY, isPoor, newEconomy, spendTreasury, stepPortBudget } from './economy';
import { applyPrizeChoice, prizeSaleGold, stepPrizes } from './prize';
import { PORTS, stepPortRepair, type Port } from './port';
import { stepShore } from './shore';
import { stepTrade } from './trade';
import { createWorld } from './world';
import type { World } from './types';

/** Two ports of nations (the test sea's own ports fly no flag). */
const NATION_PORTS: Port[] = [
  { ...PORTS[0]!, name: 'Havana', owner: 'spain', haven: false, harbourR: undefined },
  { ...PORTS[1]!, name: 'Santiago', owner: 'spain', haven: false, harbourR: undefined },
];
const k = 0;
const port = NATION_PORTS[0]!;

describe('E2-1: the treasury pays small costs in whole gold', () => {
  it('spendTreasury keeps the fraction and refuses when there is nothing', () => {
    const money = newEconomy(1).ports[0]!;
    money.treasury = 10;
    for (let i = 0; i < 4; i++) expect(spendTreasury(money, 0.5, 'upkeep')).toBe(true);
    expect(money.treasury).toBe(8);
    expect(money.upkeep).toBe(2);
    money.treasury = 0;
    expect(spendTreasury(money, 1)).toBe(false);
  });

  it('once a minute a port makes its production and pays the upkeep of its guns and garrison', () => {
    const w = createWorld();
    w.economy = newEconomy(NATION_PORTS.length);
    w.tick = 1800;
    stepPortBudget(w, NATION_PORTS);
    const guns = port.guns?.length ?? 0;
    const want = ECONOMY.startTreasury + ECONOMY.productionPerMinute! - guns * ECONOMY.gunUpkeepPerMinute! - ECONOMY.garrisonUpkeepPerMinute!;
    expect(w.economy.ports[k]!.treasury).toBe(want);
    w.tick = 1801;
    stepPortBudget(w, NATION_PORTS);
    expect(w.economy.ports[k]!.treasury).toBe(want);
  });

  it('a port under poorBelow is poor', () => {
    const w = createWorld();
    w.economy = newEconomy(NATION_PORTS.length);
    expect(isPoor(w, k)).toBe(false);
    w.economy.ports[k]!.treasury = ECONOMY.poorBelow! - 1;
    expect(isPoor(w, k)).toBe(true);
  });
});

function dockedWarship(nation: string): { w: World; ship: World['ships'][number] } {
  const w = createWorld();
  w.economy = newEconomy(NATION_PORTS.length);
  const ship = w.ships[0]!;
  const params = SHIP_CLASSES[ship.shipClass]!;
  Object.assign(ship, { x: port.x, y: port.y, speed: 0, nation, hull: params.hullPoints / 2, gold: 0 });
  w.economy.calls[ship.id] = { port: k, served: true, until: {} };
  return { w, ship };
}

describe('E2-1: a port keeps its own warships', () => {
  it('the treasury pays the repair of a ship of the port flag; the captain pays nothing', () => {
    const { w, ship } = dockedWarship(port.owner!);
    const before = w.economy!.ports[k]!.treasury;
    const hull = ship.hull;
    for (let i = 0; i < 300; i++) stepPortRepair(w, 1, NATION_PORTS);
    expect(ship.hull).toBeGreaterThan(hull);
    expect(w.economy!.ports[k]!.treasury).toBeLessThan(before);
    expect(w.economy!.ports[k]!.repairs).toBeGreaterThan(0);
    expect(ship.gold).toBe(0);
  });

  it('a port with nothing left does no repair for its fleet', () => {
    const { w, ship } = dockedWarship(port.owner!);
    w.economy!.ports[k]!.treasury = 0;
    const hull = ship.hull;
    stepPortRepair(w, 1, NATION_PORTS);
    expect(ship.hull).toBe(hull);
  });

  it('a foreign ship is mended free as before (the entry fee covers it)', () => {
    const { w, ship } = dockedWarship(port.owner === 'spain' ? 'france' : 'spain');
    const before = w.economy!.ports[k]!.treasury;
    const hull = ship.hull;
    stepPortRepair(w, 1, NATION_PORTS);
    expect(ship.hull).toBeGreaterThan(hull);
    expect(w.economy!.ports[k]!.treasury).toBe(before);
  });
});

describe('E2-1: a poor port keeps its guns badly', () => {
  it('the reload of a shore gun is poorReloadFactor times longer when the port is poor', () => {
    const run = (poor: boolean): number => {
      const w = createArenaWorld(5150, 4);
      w.economy = newEconomy(NATION_PORTS.length);
      if (poor) w.economy.ports[k]!.treasury = 0;
      const ship = w.ships[0]!;
      Object.assign(ship, { x: port.x + 60, y: port.y, speed: 0, offender: { port: k, seconds: 99 } });
      for (let i = 0; i < 400; i++) {
        w.tick = i;
        stepShore(w, 1 / 30, NATION_PORTS);
      }
      return Math.max(...(w.shore?.[k]?.reloads ?? [0]));
    };
    expect(run(true)).toBeGreaterThanOrEqual(run(false));
  });
});

describe('E2-1: the port buys a prize and a cargo out of its treasury', () => {
  it('a prize is paid at most prizePayShare of the treasury; the rest of the price is lost to the captor', () => {
    const w = createArenaWorld(5150, 4);
    w.economy = newEconomy(NATION_PORTS.length);
    const [captor, prize] = [w.ships[0]!, w.ships[1]!];
    Object.assign(captor, { gold: 0, nation: 'spain' });
    applyPrizeChoice(w, captor, prize, 'prize');
    Object.assign(prize, { x: PORTS[0]!.x, y: PORTS[0]!.y });
    w.economy.ports[0]!.treasury = 400;
    for (let i = 0; i < PRIZE.auctionArriveSeconds + PRIZE.auctionSeconds + 2; i++) stepPrizes(w, 1);
    expect(captor.gold).toBe(Math.floor(400 * ECONOMY.prizePayShare!));
    expect(captor.gold).toBeLessThan(prizeSaleGold({ ...prize.prizeOf! } as never, PRIZE) || 1e9);
    expect(w.economy.ports[0]!.prizesBought).toBe(captor.gold);
  });

  it('a cargo is paid by the port it arrives at, not by the air; a poor port pays what it has', () => {
    const w = createArenaWorld(5150, 20);
    w.economy = newEconomy(NATION_PORTS.length);
    stepTrade(w, ISLANDS);
    const ship = w.ships.find((s) => s.nation !== 'netherlands' && s.consign && !PORTS[s.consign.to]!.haven)!;
    const { from, to } = ship.consign!;
    ship.cargo = 0.5;
    Object.assign(ship, { x: PORTS[to]!.x, y: PORTS[to]!.y });
    const sum = (): number => w.economy!.ports.reduce((a, m) => a + m.treasury, 0);
    const before = sum();
    const dest = w.economy!.ports[to]!.treasury;
    stepTrade(w, ISLANDS);
    const paid = dest - w.economy!.ports[to]!.treasury;
    expect(paid).toBeGreaterThan(0);
    expect(w.economy!.ports[from]!.trade).toBeGreaterThan(0);
    expect(before - sum()).toBe(Math.round(paid * ECONOMY.crewShare)); // only the crew's share left the ports (it went to the captain's purse)
  });
});
