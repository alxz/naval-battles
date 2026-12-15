import { describe, expect, it } from 'vitest';
import { onBallDown, onGunFired } from './law';
import { retellFlag } from './nation';
import { applyPrizeChoice } from './prize';
import { createWorld } from './world';
import { nearestPortBySea, newBot } from './bot';
import { createArenaWorld } from './arena';
import { mapLand, SHIP_CLASSES } from './data';
import { mayFight, noteFoe } from './peace';
import type { ShipState } from './types';
import { nearestPort, PORTS, portsOf } from './port';

function setup() {
  const world = createWorld();
  const [me, foe] = world.ships as [typeof world.ships[number], typeof world.ships[number]];
  const port = PORTS.findIndex((p) => !p.haven);
  const at = PORTS[port]!;
  return { world, me, foe, port, at };
}

describe('MP 19: a ball down by a protected ship in safe water is a shot at her', () => {
  it('a near miss from outside makes the shooter an offender', () => {
    const { world, me, foe, port, at } = setup();
    Object.assign(me, { x: at.x, y: at.y });
    Object.assign(foe, { x: at.x + 400, y: at.y });
    onBallDown(world, me.x + 30, me.y, foe.id);
    expect(foe.offender?.port).toBe(port);
    expect(me.offender).toBeUndefined();
  });
  it('a splash far from any protected ship is no crime', () => {
    const { world, me, foe, at } = setup();
    Object.assign(me, { x: at.x, y: at.y });
    Object.assign(foe, { x: at.x + 400, y: at.y });
    onBallDown(world, me.x + 100, me.y, foe.id);
    expect(foe.offender).toBeUndefined();
  });
  it('a gun that goes off inside the safe water breaks the peace, the price is paid once', () => {
    const { world, foe, port, at } = setup();
    Object.assign(foe, { x: at.x, y: at.y });
    const hull = foe.hull;
    onGunFired(world, foe);
    const paid = foe.hull;
    onGunFired(world, foe);
    expect(foe.offender?.port).toBe(port);
    expect(paid).toBeLessThan(hull);
    expect(foe.hull).toBe(paid);
  });
});

describe('MP 19: a captured ship shows the winner’s flag to all who remember the old one', () => {
  it('a prize is no longer known as a pirate', () => {
    const { world, me, foe } = setup();
    me.nation = 'netherlands';
    foe.nation = 'pirates';
    me.crew = 60;
    world.sight = [{ shipId: me.id, contacts: [{ id: foe.id, level: 3, levelNow: 3, visible: true, x: foe.x, y: foe.y, seenTick: 0, firstTick: 0, nation: 'pirates' }] }];
    expect(applyPrizeChoice(world, me, foe, 'prize')).toBe(true);
    expect(world.sight[0]!.contacts[0]!.nation).toBe('netherlands');
  });
  it('retellFlag leaves a contact that never saw a flag alone', () => {
    const { world, me, foe } = setup();
    world.sight = [{ shipId: me.id, contacts: [{ id: foe.id, level: 1, levelNow: 1, visible: true, x: 0, y: 0, seenTick: 0, firstTick: 0 }] }];
    retellFlag(world, { id: foe.id, nation: 'spain' });
    expect(world.sight[0]!.contacts[0]!.nation).toBeUndefined();
  });
});

describe('MP 19: traders are peaceful until fired upon', () => {
  it('a hit or near miss lets her answer that ship, for a while', () => {
    const world = createWorld(1, 2);
    const [, a, b] = world.ships as [ShipState, ShipState, ShipState];
    a.shipClass = 'fluyt';
    a.nation = 'spain';
    a.team = 1;
    b.team = 0;
    const bot = newBot(a.id, b.id, world);
    world.bots = [bot];
    expect(mayFight(world, bot, a, b.id)).toBe(false);
    noteFoe(world, a.id, b.id);
    expect(mayFight(world, bot, a, b.id)).toBe(true);
    world.tick += 100000;
    expect(mayFight(world, bot, a, b.id)).toBe(false);
  });
  it('the rare pirate on a merchant hull is always under a false flag, the others turn honest', () => {
    for (let seed = 1; seed < 40; seed++) {
      const world = createArenaWorld(seed, 20);
      for (const s of world.ships) if (SHIP_CLASSES[s.shipClass]?.trader && s.nation === 'pirates') expect(s.falseFlag).toBeDefined();
    }
  });
});

describe('the nearest port is the nearest by sea', () => {
  const land = mapLand();
  const ports = portsOf(land);

  it('the bay of the arena log 14 Dec is no dead end any more: the canal from Leogane (E1-4) leads there by sea', () => {
    const { world, foe } = setup();
    Object.assign(foe, { x: 938, y: 1038, shipClass: 'sloop' }); // the Hispaniola bay of the arena log 14 Dec
    const bot = newBot(foe.id, -1, world);
    expect(nearestPort(foe.x, foe.y, ports)!.port.name).toBe('Leogane');
    const by = nearestPortBySea(world, bot, foe, SHIP_CLASSES['sloop']!, land, ports)!;
    expect(by.port.name).toBe('Leogane'); // before the canal the way was round Hispaniola and the bot chose another port
    expect(bot.portPick?.name).toBe(by.port.name);
  });

  it('takes a port close by without planning', () => {
    const { world, foe } = setup();
    const port = ports[0]!;
    Object.assign(foe, { x: port.x + 100, y: port.y });
    const bot = newBot(foe.id, -1, world);
    expect(nearestPortBySea(world, bot, foe, SHIP_CLASSES['sloop']!, land, ports)!.port.name).toBe(port.name);
    expect(bot.portPick).toBeUndefined();
  });
});
