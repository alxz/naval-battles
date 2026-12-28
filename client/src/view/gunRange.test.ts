import { describe, expect, it } from 'vitest';
import { SHIP_CLASSES } from '../sim/data';
import { createWorld } from '../sim/world';
import { gunRange } from './gunRange';

describe('how far the guns reach (AU2-8: moved out of the scene)', () => {
  const ship = createWorld(1).ships[0]!;
  const params = SHIP_CLASSES[ship.shipClass]!;
  it('a higher barrel reaches farther; the speed of the ship does not count', () => {
    const at = (elevationDeg: number, speed = 0): number => gunRange({ ...ship, elevationDeg, speed }, params);
    expect(at(6)).toBeGreaterThan(at(2));
    expect(at(6, 5)).toBeCloseTo(at(6), 9);
  });
});
