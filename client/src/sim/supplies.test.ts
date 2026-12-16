import { describe, expect, it } from 'vitest';
import { AMMO } from './data';
import { ammoLeftOf, buyAmmo } from './ammo';
import { ECONOMY, stepEconomy } from './economy';
import { SHIP_CLASSES } from './data';
import { PORTS, stepPortRepair } from './port';
import { RELATIONS, feeFor } from './relations';
import { createWorld } from './world';

const k = PORTS.findIndex((p) => !p.haven);
const port = PORTS[k]!;

function docked(gold: number, nation: 'spain' | 'england' = 'spain') {
  const world = createWorld();
  const ship = world.ships[0]!;
  Object.assign(ship, { x: port.x, y: port.y, gold, speed: 0, nation });
  stepEconomy(world, PORTS);
  world.tick += 1;
  stepEconomy(world, PORTS); // the fee is paid, served
  return { world, ship, money: () => world.economy!.ports[k]! };
}

describe('E1-5: powder and new hands are sold', () => {
  it('buyAmmo buys what the gold allows, chain first', () => {
    const ship = createWorld().ships[0]!;
    ship.ammoLeft = { chain: 0, grape: 0 };
    const r = buyAmmo(ship, 10, (t) => (t === 'chain' ? 3 : 2));
    expect(r.spent).toBe(9);
    expect(r.bought).toBe(3);
    expect(ammoLeftOf(ship, 'chain')).toBe(3);
    expect(ammoLeftOf(ship, 'grape')).toBe(0);
  });

  it('a ship with gold gets her powder and pays the port by the price and the flag', () => {
    const { world, ship, money } = docked(5000);
    ship.ammoLeft = { chain: 0, grape: 0 };
    const gold = ship.gold!;
    const treasury = money().treasury;
    stepPortRepair(world, 1, PORTS);
    const cost = (feeFor(ship, port, ECONOMY.chainPrice!) * AMMO.startBroadsides.chain) + feeFor(ship, port, ECONOMY.grapePrice!) * AMMO.startBroadsides.grape;
    expect(ammoLeftOf(ship, 'chain')).toBe(AMMO.startBroadsides.chain);
    expect(ammoLeftOf(ship, 'grape')).toBe(AMMO.startBroadsides.grape);
    expect(ship.gold).toBe(gold - cost);
    expect(money().treasury).toBe(treasury + cost);
    expect(money().supplies).toBe(cost);
  });

  it('a ship with no gold gets no powder, a poorer one gets part', () => {
    const { world, ship } = docked(0);
    ship.ammoLeft = { chain: 0, grape: 0 };
    ship.gold = 0;
    stepPortRepair(world, 1, PORTS);
    expect(ammoLeftOf(ship, 'chain')).toBe(0);
    ship.gold = feeFor(ship, port, ECONOMY.chainPrice!) * 2 + 1;
    stepPortRepair(world, 1, PORTS);
    expect(ammoLeftOf(ship, 'chain')).toBe(2);
  });

  it('new hands cost gold each; with less gold fewer sign on; repair stays free', () => {
    const { world, ship } = docked(1000);
    const params = SHIP_CLASSES[ship.shipClass]!;
    ship.crew = 1;
    ship.hull = params.hullPoints / 2;
    ship.gold = 10;
    const price = feeFor(ship, port, ECONOMY.crewPrice!, { ...RELATIONS, classFee: {} });
    for (let i = 0; i < 400; i++) stepPortRepair(world, 0.5, PORTS);
    expect(ship.crew).toBeLessThan(params.crew);
    expect(ship.crew).toBeLessThan(1 + Math.floor(10 / Math.max(price, 0.01)) + 1);
    expect(ship.gold).toBeGreaterThanOrEqual(0);
    expect(ship.hull).toBeGreaterThan(params.hullPoints / 2); // repair is free
  });

  it('a world without money gives powder and hands for nothing (as before)', () => {
    const world = createWorld();
    const ship = world.ships[0]!;
    Object.assign(ship, { x: port.x, y: port.y, speed: 0, gold: 0, crew: 1 });
    ship.ammoLeft = { chain: 0, grape: 0 };
    stepPortRepair(world, 1, PORTS);
    expect(ammoLeftOf(ship, 'chain')).toBe(AMMO.startBroadsides.chain);
    expect(ship.crew).toBeGreaterThan(1);
  });
});
