import { describe, expect, it } from 'vitest';
import { DOUBLE_TAP_SECONDS, DoubleTap, shipUnder, sideToward } from './doubleTap';

describe('double tap', () => {
  it('two quick taps in one place; a slow or far second tap starts a new pair; a pair is used up', () => {
    const d = new DoubleTap();
    expect(d.tap(0, 100, 100)).toBe(false);
    expect(d.tap(0.2, 105, 98)).toBe(true);
    expect(d.tap(0.3, 105, 98)).toBe(false); // used up: this one starts again
    expect(d.tap(0.3 + DOUBLE_TAP_SECONDS + 0.1, 105, 98)).toBe(false);
    expect(d.tap(1.2, 200, 100)).toBe(false); // too far
  });
  it('the nearest ship under the finger, none when far', () => {
    const ships = [{ id: 2, x: 100, y: 100 }, { id: 3, x: 110, y: 100 }];
    expect(shipUnder(108, 100, ships)).toBe(3);
    expect(shipUnder(300, 300, ships)).toBeNull();
  });
  it('the side that points at the target: a broadside, the bow, the stern', () => {
    const sides = ['port', 'starboard', 'bow', 'stern'] as const;
    expect(sideToward(0, Math.PI / 2, sides)).toBe('starboard'); // east heading, target to the south = right hand
    expect(sideToward(0, -Math.PI / 2, sides)).toBe('port');
    expect(sideToward(0, 0.2, sides)).toBe('bow');
    expect(sideToward(0, Math.PI - 0.1, sides)).toBe('stern');
    expect(sideToward(0, Math.PI, ['port', 'starboard', 'bow'])).not.toBe('stern');
  });
});
