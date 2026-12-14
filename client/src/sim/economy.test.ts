import { describe, expect, it } from 'vitest';
import { canPayPort, ECONOMY, portServes, stepEconomy } from './economy';
import { SHIP_CLASSES } from './data';
import { PORTS, stepPortRepair } from './port';
import { createWorld } from './world';

const k = PORTS.findIndex((p) => !p.haven);
const port = PORTS[k]!;
const free = ECONOMY.freeSeconds * 30;

function setup(gold: number) {
  const world = createWorld();
  const ship = world.ships[0]!;
  Object.assign(ship, { x: port.x + 4000, y: port.y, gold, speed: 0 });
  stepEconomy(world, PORTS); // seen at sea first
  const sail = (inPort: boolean): void => {
    ship.x = inPort ? port.x : port.x + 4000;
    ship.y = port.y;
    world.tick += 1;
    stepEconomy(world, PORTS);
  };
  const money = () => world.economy!.ports[k]!;
  return { world, ship, sail, money };
}

describe('the money of the ports', () => {
  it('takes the fee once for coming in, then nothing for five minutes', () => {
    const { world, ship, sail, money } = setup(100);
    sail(true);
    expect(ship.gold).toBe(100 - ECONOMY.entryFee);
    expect(money().treasury).toBe(ECONOMY.startTreasury + ECONOMY.entryFee);
    sail(true); // lying there: no second fee
    sail(false);
    sail(true); // back within the free time
    expect(ship.gold).toBe(100 - ECONOMY.entryFee);
    sail(false);
    world.tick += free;
    sail(true);
    expect(ship.gold).toBe(100 - 2 * ECONOMY.entryFee);
    expect(money()).toMatchObject({ fees: 2 * ECONOMY.entryFee, paid: 2, unpaid: 0 });
  });

  it('charges nothing to a ship born in the port', () => {
    const world = createWorld();
    const ship = world.ships[0]!;
    Object.assign(ship, { x: port.x, y: port.y, gold: 100 });
    stepEconomy(world, PORTS);
    stepEconomy(world, PORTS);
    expect(ship.gold).toBe(100);
    expect(portServes(world, ship.id, k)).toBe(true);
  });

  it('does not repair a ship with no gold, but lets some hands sign on; gold got in port pays at once', () => {
    const { world, ship, sail, money } = setup(0);
    const params = SHIP_CLASSES[ship.shipClass]!;
    ship.hull = params.hullPoints / 2;
    ship.crew = 1;
    sail(true);
    sail(true);
    expect(money().unpaid).toBe(1);
    expect(portServes(world, ship.id, k)).toBe(false);
    expect(canPayPort(world, ship, k)).toBe(false);
    for (let i = 0; i < 1000; i++) stepPortRepair(world, 1, PORTS);
    expect(ship.hull).toBe(params.hullPoints / 2);
    expect(ship.crew).toBe(Math.floor(params.crew * ECONOMY.unpaidCrewShare));
    ship.gold = 50;
    sail(true);
    expect(ship.gold).toBe(50 - ECONOMY.entryFee);
    stepPortRepair(world, 1, PORTS);
    expect(ship.hull).toBeGreaterThan(params.hullPoints / 2);
  });
});
