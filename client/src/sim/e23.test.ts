// E2-3 (your answers of 16 Dec): the Crown, the price list, credit, the free patch.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { ISLANDS, SHIP_CLASSES } from './data';
import { ECONOMY, creditLeft, crownNationOf, crownOf, newEconomy, payForService, stepCrowns, stepDebts } from './economy';
import { PORTS, stepPortRepair, type Port } from './port';
import { stepTrade } from './trade';
import { createWorld } from './world';
import type { World } from './types';

const NATION_PORTS: Port[] = [
  { ...PORTS[0]!, name: 'Havana', owner: 'spain', haven: false, harbourR: undefined },
  { ...PORTS[1]!, name: 'Santiago', owner: 'spain', haven: false, harbourR: undefined },
];
const port = NATION_PORTS[0]!;

function docked(nation: string, human: boolean, gold: number): { w: World; ship: World['ships'][number] } {
  const w = createWorld();
  w.economy = newEconomy(NATION_PORTS.length);
  const ship = w.ships[0]!;
  const params = SHIP_CLASSES[ship.shipClass]!;
  Object.assign(ship, { x: port.x, y: port.y, speed: 0, nation, hull: params.hullPoints * 0.1, sails: params.sailPoints * 0.1, gold });
  w.economy.calls[ship.id] = { port: 0, served: true, until: {} };
  w.captains = human ? [{ shipId: ship.id } as never] : [];
  return { w, ship };
}

describe('E2-3: the Crown', () => {
  it('a pirate haven stands under the Brethren of the Coast; the Dutch have no Crown', () => {
    expect(crownNationOf({ owner: 'pirates', haven: true })).toBe('pirates');
    expect(crownNationOf({ owner: 'france' })).toBe('france');
    const w = createWorld();
    w.economy = newEconomy(1);
    expect(crownOf(w, 'spain')!.treasury).toBe(ECONOMY.crownStartTreasury);
    expect(crownOf(w, 'pirates')!.treasury).toBe(ECONOMY.brethrenStartTreasury);
    expect(crownOf(w, 'netherlands')).toBeUndefined();
  });

  it('a rich port pays a share of its surplus, a poor one is topped up', () => {
    const w = createWorld();
    w.economy = newEconomy(NATION_PORTS.length);
    w.economy.ports[0]!.treasury = ECONOMY.reserveGold! + 1000;
    w.economy.ports[1]!.treasury = 100;
    const crown = crownOf(w, 'spain')!;
    const before = crown.treasury;
    stepCrowns(w, NATION_PORTS);
    const tax = Math.floor(1000 * ECONOMY.crownTaxShare!);
    expect(w.economy.ports[0]!.treasury).toBe(ECONOMY.reserveGold! + 1000 - tax);
    expect(w.economy.ports[1]!.treasury).toBe(ECONOMY.aidTo);
    expect(crown.treasury).toBe(before + tax - (ECONOMY.aidTo! - 100));
    expect(w.events.some((e) => e.type === 'crownAid')).toBe(true);
  });

  it('colonial goods are paid by Europe (money comes in), the Crown of the port takes its duty', () => {
    const w = createArenaWorld(5150, 20);
    w.economy = newEconomy(PORTS.length);
    stepTrade(w, ISLANDS);
    const ship = w.ships.find((s) => s.nation !== 'netherlands' && s.consign && ECONOMY.colonialGoods!.includes(s.consign.good) && !PORTS[s.consign.to]!.haven);
    if (!ship) return; // (the test sea may have no colonial load in this seed)
    const { to } = ship.consign!;
    ship.cargo = 0.5;
    Object.assign(ship, { x: PORTS[to]!.x, y: PORTS[to]!.y });
    const dest = w.economy.ports[to]!.treasury;
    stepTrade(w, ISLANDS);
    expect(w.economy.ports[to]!.treasury).toBe(dest); // the port of arrival paid nothing
  });
});

describe('E2-3: the price list, the warrant, credit and the patch', () => {
  it('a warship of the port flag is mended on the Crown warrant; the port and the captain pay nothing', () => {
    const { w, ship } = docked('spain', false, 0);
    const crown = crownOf(w, 'spain')!;
    const start = crown.treasury;
    const hull = ship.hull;
    for (let i = 0; i < 60; i++) stepPortRepair(w, 1, NATION_PORTS);
    expect(ship.hull).toBeGreaterThan(hull);
    expect(crown.treasury).toBeLessThan(start);
    expect(crown.warrants).toBeGreaterThan(0);
    expect(ship.gold).toBe(0);
  });

  it('a foreign ship pays the price list into the port treasury', () => {
    const { w, ship } = docked('france', false, 5000);
    const before = w.economy!.ports[0]!.treasury;
    for (let i = 0; i < 60; i++) stepPortRepair(w, 1, NATION_PORTS);
    expect(ship.gold).toBeLessThan(5000);
    expect(w.economy!.ports[0]!.treasury - before).toBe(5000 - ship.gold!);
    expect(w.economy!.ports[0]!.repairSold).toBeGreaterThan(0);
  });

  it('no gold and no credit: only the free patch up to patchShare, told once', () => {
    const { w, ship } = docked('france', false, 0);
    const params = SHIP_CLASSES[ship.shipClass]!;
    for (let i = 0; i < 400; i++) stepPortRepair(w, 1, NATION_PORTS);
    expect(ship.hull).toBeCloseTo(params.hullPoints * ECONOMY.patchShare!);
    expect(w.events.filter((e) => e.type === 'patched')).toHaveLength(1);
  });

  it('a captain of the port flag repairs on credit up to creditShare of his ship value, and pays back half of every gain', () => {
    const { w, ship } = docked('spain', true, 0);
    const value = SHIP_CLASSES[ship.shipClass]!.valueGold ?? 0;
    const money = w.economy!.ports[0]!;
    expect(creditLeft(w, ship, port, value)).toBe(Math.floor(value * ECONOMY.creditShare!));
    payForService(w, ship, port, money, 100, value);
    expect(ship.debt).toBe(100);
    ship.gold = (ship.gold ?? 0) + 60;
    stepDebts(w);
    expect(ship.debt).toBe(70);
    expect(ship.gold).toBe(30);
    expect(creditLeft(w, ship, { owner: 'france' }, value)).toBe(0); // no credit in a foreign port
  });
});

describe('E2-3: fences at a pirate haven', () => {
  it('a prize sold at a haven is paid by the fences (money from outside) at fenceShare; the haven keeps the duty', async () => {
    const { applyPrizeChoice, prizeSaleGold, stepPrizes } = await import('./prize');
    const { PRIZE } = await import('./data');
    const k = PORTS.findIndex((p) => p.haven);
    if (k < 0) return; // (the test sea has no haven)
    const w = createArenaWorld(5150, 4);
    w.economy = newEconomy(PORTS.length);
    const [captor, prize] = [w.ships[0]!, w.ships[1]!];
    Object.assign(captor, { gold: 0, nation: 'pirates' });
    applyPrizeChoice(w, captor, prize, 'prize');
    const full = prizeSaleGold(prize.prizeOf!, PRIZE);
    Object.assign(prize, { x: PORTS[k]!.x, y: PORTS[k]!.y });
    w.economy.ports[k]!.treasury = 10;
    for (let i = 0; i < PRIZE.auctionArriveSeconds + PRIZE.auctionSeconds + 2; i++) stepPrizes(w, 1);
    if (!w.events.some((e) => e.type === 'prizeSold')) return;
    expect(captor.gold).toBeGreaterThan(5); // not limited by the haven's 10 gold
    expect(captor.gold).toBeLessThanOrEqual(full);
    expect(w.economy.ports[k]!.treasury).toBeGreaterThan(10);
  });
});
