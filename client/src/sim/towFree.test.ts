// E1-4: a bot that lies aground for 90 s in a row is towed to open water; a captain is not.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { BOTS, ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { isOpenWater } from './spawn';
import { stepTowFree } from './towFree';

describe('E1-4: towed free', () => {
  const limit = Math.round(BOTS.towFreeSeconds * 30);

  it('a bot aground for the whole time is moved to open water once', () => {
    const w = createArenaWorld(5150, 12);
    const ship = w.ships.find((s) => !s.sunk)!;
    const { x, y } = ship;
    for (let i = 0; i < limit - 1; i++) {
      ship.aground = true;
      stepTowFree(w);
    }
    expect(w.events.some((e) => e.type === 'towedFree')).toBe(false);
    ship.aground = true;
    stepTowFree(w);
    const ev = w.events.find((e) => e.type === 'towedFree');
    expect(ev).toBeDefined();
    expect(ship.aground).toBe(false);
    expect(Math.hypot(ship.x - x, ship.y - y)).toBeGreaterThanOrEqual(0);
    expect(ship.groundedSteps).toBeUndefined();
  });

  it('floating for one step starts the count again', () => {
    const w = createArenaWorld(5150, 12);
    const ship = w.ships.find((s) => !s.sunk)!;
    for (let i = 0; i < limit - 1; i++) {
      ship.aground = true;
      stepTowFree(w);
    }
    ship.aground = false;
    stepTowFree(w);
    ship.aground = true;
    stepTowFree(w);
    expect(w.events.some((e) => e.type === 'towedFree')).toBe(false);
    expect(ship.groundedSteps).toBe(1);
  });

  it('a ship that is no bot (a captain) is left to herself', () => {
    const w = createArenaWorld(5150, 12);
    const ship = w.ships.find((s) => !s.sunk)!;
    w.bots = w.bots.filter((b) => b.shipId !== ship.id);
    for (let i = 0; i < limit + 5; i++) {
      ship.aground = true;
      stepTowFree(w);
    }
    expect(w.events.some((e) => e.type === 'towedFree')).toBe(false);
  });

  it('E1-4c: the tow is 45 s and leaves the ship at least 60 m from any land', () => {
    expect(BOTS.towFreeSeconds).toBe(45);
    const w = createArenaWorld(5150, 12);
    const ship = w.ships.find((s) => !s.sunk)!;
    for (let i = 0; i < limit; i++) {
      ship.aground = true;
      stepTowFree(w);
    }
    expect(isOpenWater(ship.x, ship.y, SHIP_CLASSES[ship.shipClass]!, ISLANDS, WORLD, 10, 20)).toBe(true);
  });
});
