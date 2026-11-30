// M3b 3k: the shore guard of a fighting ship.
import { describe, expect, it } from 'vitest';
import { normalizeAngle } from './angles';
import { shoreGuard } from './bot';
import { BOTS, SHIP_CLASSES } from './data';
import type { Island, ShipState } from './types';

const frigate = SHIP_CLASSES['frigate']!;
const reach = Math.hypot(frigate.length, frigate.beam) / 2;
/** Land east of x = 1000. */
const coast: Island = { name: 'coast', points: [{ x: 1000, y: -3000 }, { x: 4000, y: -3000 }, { x: 4000, y: 3000 }, { x: 1000, y: 3000 }] };
const at = (x: number, headingRad: number): ShipState => ({
  id: 1, shipClass: 'frigate', x, y: 0, headingRad, speed: 8, rudder: 0, sailLevel: 1,
  aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: frigate.hullPoints, sunk: false, battleSkill: 4, team: 1, repairing: false,
});
const east = 0; // towards the shore

describe('shoreGuard (M3b 3k)', () => {
  it('far from the shore: no change', () => {
    expect(shoreGuard(at(1000 - reach - BOTS.shoreGuardM - 40, east), frigate, [coast], east, BOTS)).toBeNull();
  });

  it('close in, heading at the shore: turned so that it no longer closes the shore', () => {
    const h = shoreGuard(at(1000 - reach - 10, east), frigate, [coast], 0.3, BOTS);
    expect(h).not.toBeNull();
    expect(Math.cos(h!)).toBeLessThanOrEqual(1e-6); // no part of the heading towards the east
  });

  it('close in, heading away or along the shore: no change', () => {
    expect(shoreGuard(at(1000 - reach - 10, Math.PI), frigate, [coast], Math.PI, BOTS)).toBeNull();
    expect(shoreGuard(at(1000 - reach - 10, Math.PI / 2), frigate, [coast], Math.PI / 2 + 0.05, BOTS)).toBeNull();
  });

  it('very close: turned away from the shore (45 degrees off the straight way out), on the side nearer the wanted heading', () => {
    const h = shoreGuard(at(1000 - reach - 3, east), frigate, [coast], 0.4, BOTS)!;
    expect(Math.cos(h)).toBeLessThan(-0.5);
    expect(normalizeAngle(h)).toBeGreaterThan(0); // the wanted heading leaned south (+y), so does the way out
  });

  it('switched off with shoreGuardM 0', () => {
    expect(shoreGuard(at(1000 - reach - 10, east), frigate, [coast], east, { ...BOTS, shoreGuardM: 0 })).toBeNull();
  });
});
