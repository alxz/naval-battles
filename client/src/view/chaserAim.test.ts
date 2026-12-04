import { describe, expect, it } from 'vitest';
import { chaserTrainDeg, turnAbout } from './chaserAim';
import type { ShipState } from '../sim/types';

const ship = (id: number, x: number, y: number, headingRad = 0, sunk = false): ShipState => ({ id, x, y, headingRad, sunk }) as unknown as ShipState;

describe('chaserTrainDeg (M3 step 7c)', () => {
  it('trains on the nearest ship within the arc', () => {
    const me = ship(1, 0, 0);
    const deg = chaserTrainDeg(me, [me, ship(2, 400, 100), ship(3, 300, -30)], 30, 800);
    expect(deg).toBeCloseTo((Math.atan2(-30, 300) * 180) / Math.PI, 5);
  });
  it('points ahead when nothing is in the arc or in range', () => {
    const me = ship(1, 0, 0);
    expect(chaserTrainDeg(me, [me, ship(2, 0, 300), ship(3, 2000, 0), ship(4, 100, 0, 0, true)], 30, 800)).toBe(0);
  });
  it('turns a point about the ship', () => {
    const p = turnAbout({ x: 10, y: 0 }, { x: 110, y: 0 }, 90);
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.y).toBeCloseTo(100, 6);
  });
});

import { foeInChaserArc } from './chaserAim';
describe('foeInChaserArc (M4-7)', () => {
  const me = { id: 1, x: 0, y: 0, headingRad: 0, sunk: false } as ShipState;
  const foe = (x: number, y: number): ShipState => ({ id: 2, x, y, headingRad: 0, sunk: false }) as ShipState;
  it('a foe ahead shows the bow diamond, astern the stern one; far or off the arc shows none', () => {
    expect(foeInChaserArc(me, [foe(400, 50)], 'bow', 50, 650)).toBe(true);
    expect(foeInChaserArc(me, [foe(400, 50)], 'stern', 50, 650)).toBe(false);
    expect(foeInChaserArc(me, [foe(-400, 0)], 'stern', 50, 650)).toBe(true);
    expect(foeInChaserArc(me, [foe(900, 0)], 'bow', 50, 650)).toBe(false);
    expect(foeInChaserArc(me, [foe(0, 300)], 'bow', 50, 650)).toBe(false);
  });
});
