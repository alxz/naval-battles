import { describe, expect, it } from 'vitest';
import { nearest, smoothToward, leadOffset } from './combatCamera';


describe('nearest', () => {
  it('finds the closest point', () => {
    expect(nearest({ x: 0, y: 0 }, [{ x: 9, y: 0 }, { x: 0, y: 3 }, { x: 5, y: 5 }])).toEqual({ x: 0, y: 3 });
  });

  it('returns null for an empty list', () => {
    expect(nearest({ x: 0, y: 0 }, [])).toBeNull();
  });
});

describe('smoothToward', () => {
  it('covers about 63% of the way after one time constant', () => {
    let p = { x: 0, y: 0 };
    for (let i = 0; i < 60; i++) p = smoothToward(p, { x: 100, y: 0 }, 1 / 60, 1);
    expect(p.x).toBeCloseTo(63.2, 0);
  });

  it('jumps straight to the goal with time constant 0', () => {
    expect(smoothToward({ x: 0, y: 0 }, { x: 7, y: 8 }, 0.016, 0)).toEqual({ x: 7, y: 8 });
  });
});

describe('leadOffset (M3 step 8)', () => {
  it('lying still: the ship is in the middle', () => {
    expect(leadOffset(0, 0, 14, 36, 300, 200, 0.4)).toEqual({ x: 0, y: 0 });
  });
  it('at full speed: one hull length ahead, along the heading', () => {
    const o = leadOffset(Math.PI / 2, 14, 14, 36, 300, 200, 0.4);
    expect(o.x).toBeCloseTo(0, 6);
    expect(o.y).toBeCloseTo(36, 6);
  });
  it('half speed: half the lead; a small screen caps it', () => {
    expect(leadOffset(0, 7, 14, 36, 300, 200, 0.4).x).toBeCloseTo(18, 6);
    expect(leadOffset(0, 14, 14, 84, 140, 60, 0.4).x).toBeCloseTo(24, 6);
  });
});
