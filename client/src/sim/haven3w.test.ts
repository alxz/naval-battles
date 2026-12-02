import { describe, expect, it } from 'vitest';
import { SHIP_CLASSES, mapLand } from './data';
import { makeOffender, outlawRenegades, protectedByPort, safePortIndex } from './law';
import { portsOf } from './port';
import type { ShipState, World } from './types';

const ports = portsOf(mapLand());
const haven = ports.find((p) => p.haven)!;
const index = ports.indexOf(haven);

describe('the pirate haven (3w, D86)', () => {
  it('has no shore guns, takes small ships only, and flies the pirate flag', () => {
    expect(haven.owner).toBe('pirates');
    expect(haven.guns ?? []).toEqual([]);
    expect(haven.harbourR).toBeGreaterThan(0);
    expect(SHIP_CLASSES['frigate']!.length).toBeGreaterThan(haven.harbourR! * 0.7);
    expect(SHIP_CLASSES['sloop']!.length).toBeLessThanOrEqual(haven.harbourR! * 0.7);
  });

  it('its safe water protects every ship, and a renegade there is not outlawed', () => {
    const ship = { id: 1, x: haven.x + 20, y: haven.y, sunk: false } as ShipState;
    expect(safePortIndex(ship.x, ship.y, ports)).toBe(index);
    expect(protectedByPort(ship, ports)).toBe(true);
    const world = { bots: [{ shipId: 1, renegade: true }], ships: [ship], events: [], tick: 0 } as unknown as World;
    outlawRenegades(world, ports);
    expect(ship.offender).toBeUndefined();
  });

  it('a ship that broke the peace there is not protected (as at any port)', () => {
    const ship = { id: 2, x: haven.x, y: haven.y, sunk: false } as ShipState;
    const world = { bots: [], ships: [ship], events: [], tick: 0 } as unknown as World;
    makeOffender(world, ship, index, 'fired');
    expect(protectedByPort(ship, ports)).toBe(false);
  });
});
