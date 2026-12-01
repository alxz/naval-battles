// M3b 3l: no new target in the fringe of a port's safe water.
import { describe, expect, it } from 'vitest';
import { BOTS, DAMAGE } from './data';
import { inSafeFringe } from './law';
import type { Port } from './port';
import { createWorld } from './world';

const port: Port = { name: 'Test port', x: 1000, y: 1000, berths: 3 };
const SAFE = DAMAGE.port.safeRange;

describe('inSafeFringe (M3b 3l)', () => {
  const ship = (dist: number) => ({ ...createWorld(1).ships[1]!, x: 1000, y: 1000 + dist });

  it('inside the safe water and in the fringe: yes; beyond the fringe: no', () => {
    expect(inSafeFringe(ship(SAFE - 20), BOTS.targetFringeM, [port])).toBe(true);
    expect(inSafeFringe(ship(SAFE + BOTS.targetFringeM - 10), BOTS.targetFringeM, [port])).toBe(true);
    expect(inSafeFringe(ship(SAFE + BOTS.targetFringeM + 10), BOTS.targetFringeM, [port])).toBe(false);
  });

  it('an offender of that port is no longer protected there', () => {
    const s = ship(SAFE - 20);
    s.offender = { port: 0, forgiveLeft: 10 };
    expect(inSafeFringe(s, BOTS.targetFringeM, [port])).toBe(false);
  });
});
