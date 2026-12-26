// FIX-1 (log 26 Dec): a captain in a taken caravel. The caravans must not count him as a trader of theirs, and a prize that is going
// down by her leak says so before anybody moves over.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { addCaptain } from './captains';
import { BY_OWN_WOUNDS, seaCause } from './causes';
import { stepConvoys } from './convoy';
import { ISLANDS, SHIP_CLASSES } from './data';
import { createWorld } from './world';
import { sinksIn, stepWounds } from './wounds';
import type { ShipState, World } from './types';
import { doomOf } from '../view/boardingUi';

function sea(): { w: World; me: ShipState } {
  const w = createWorld(3, 4);
  addCaptain(w, 1, 'T', true);
  const me = w.ships[0]!;
  Object.assign(me, { shipClass: 'caravel', nation: 'netherlands', x: 1296, y: 1799, crew: 9, sunk: false });
  w.events = [];
  return { w, me };
}

describe('FIX-1: a captain in a taken merchant', () => {
  it('the caravans go on without him, on every side', () => {
    for (const team of [0, 1]) {
      const { w, me } = sea();
      me.team = team;
      expect(w.bots.some((b) => b.shipId === 1)).toBe(false);
      expect(() => stepConvoys(w, ISLANDS)).not.toThrow();
    }
  });

  it('foretells a sinking as it will come, with the men who go over', () => {
    const { w, me } = sea();
    const full = SHIP_CLASSES['caravel']!.hullPoints;
    Object.assign(me, { hull: full * 0.05, wounds: { leak: 1 }, woundedBy: me.id });
    const s = sinksIn(me, 9)!;
    expect(s).toBeGreaterThan(10);
    expect(s).toBeLessThan(30);
    let t = 0;
    while (!me.sunk && t < 60) {
      stepWounds(w, 1 / 30);
      t += 1 / 30;
    }
    expect(Math.abs(t - s)).toBeLessThan(1.5);
    const sunk = w.events.find((e) => e.type === 'sunk');
    expect(sunk).toMatchObject({ byShipId: BY_OWN_WOUNDS });
    expect(seaCause(BY_OWN_WOUNDS)).toContain('her own');
  });

  it('a sound hull, or men enough, stays afloat; the window warns only when she does not', () => {
    const { w, me } = sea();
    const prize = w.ships[1]!;
    const full = SHIP_CLASSES['caravel']!.hullPoints;
    Object.assign(prize, { shipClass: 'caravel', hull: full * 0.05, wounds: { leak: 1 } });
    expect(doomOf(me, prize, 'take', 9)).toMatch(/^SHE SINKS IN ~\d+ S! HULL 5%, YOURS \d+%$/);
    expect(doomOf(me, prize, 'prize', 5)).toContain('SINKS');
    expect(doomOf(me, prize, 'release', 9)).toBeNull();
    prize.hull = full * 0.6;
    expect(doomOf(me, prize, 'take', 9)).toBeNull();
    delete prize.wounds;
    prize.hull = full * 0.01;
    expect(sinksIn(prize, 1)).toBeNull();
  });
});
