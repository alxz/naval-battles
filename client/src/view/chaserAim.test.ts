import { describe, expect, it } from 'vitest';
import { foeInChaserArc, turnAbout } from './chaserAim';
import type { ShipState } from '../sim/types';

describe('a trained gun (M3 step 7c)', () => {
  it('turns a point about the ship', () => {
    const p = turnAbout({ x: 10, y: 0 }, { x: 110, y: 0 }, 90);
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.y).toBeCloseTo(100, 6);
  });
});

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
