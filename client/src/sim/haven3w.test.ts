import { describe, expect, it } from 'vitest';
import { SHIP_CLASSES, mapLand } from './data';
import { makeOffender, outlawRenegades, protectedByPort, safePortIndex } from './law';
import { havenAccess } from './nation';
import { portsOf } from './port';
import type { ShipState, World } from './types';

const ports = portsOf(mapLand());
const haven = ports.find((p) => p.haven)!;
const index = ports.indexOf(haven);

describe('the pirate haven (3w, D86)', () => {
  it('has shore guns (3y), takes small ships only, and flies the pirate flag', () => {
    expect(haven.owner).toBe('pirates');
    expect(haven.guns?.length).toBe(3);
    expect(haven.harbourR).toBeGreaterThan(0);
    expect(SHIP_CLASSES['frigate']!.length).toBeGreaterThan(haven.harbourR! * 0.7);
    expect(SHIP_CLASSES['sloop']!.length).toBeLessThanOrEqual(haven.harbourR! * 0.7);
  });

  it('its safe water protects every ship, and a renegade there is not outlawed', () => {
    const ship = { id: 1, nation: 'pirates', shipClass: 'sloop', x: haven.x + 20, y: haven.y, sunk: false } as unknown as ShipState;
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

describe('who may lie in the haven (3y)', () => {
  it('pirates always, a share of the traders, no warship of a nation', () => {
    expect(havenAccess({ id: 1, nation: 'pirates' }, false, 0.12)).toBe(true);
    expect(havenAccess({ id: 1, nation: 'pirates' }, true, 0)).toBe(true);
    expect(havenAccess({ id: 1, nation: 'spain' }, false, 1)).toBe(false);
    let yes = 0;
    for (let id = 0; id < 1000; id++) if (havenAccess({ id, nation: 'england' }, true, 0.12)) yes++;
    expect(yes).toBeGreaterThan(80);
    expect(yes).toBeLessThan(170);
    expect(havenAccess({ id: 5, nation: 'england' }, true, 0.12)).toBe(havenAccess({ id: 5, nation: 'england' }, true, 0.12));
  });

  it('an intruder in its safe water is outlawed at once; a pirate is not', () => {
    const at = { x: haven.x + 20, y: haven.y, sunk: false };
    const navy = { id: 3, nation: 'spain', shipClass: 'frigate', ...at } as unknown as ShipState;
    const pirate = { id: 4, nation: 'pirates', shipClass: 'sloop', ...at } as unknown as ShipState;
    const world = { bots: [], ships: [navy, pirate], events: [], tick: 0 } as unknown as World;
    outlawRenegades(world, ports);
    expect(navy.offender?.port).toBe(index);
    expect(pirate.offender).toBeUndefined();
  });
});
