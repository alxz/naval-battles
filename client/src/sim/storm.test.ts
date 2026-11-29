import { describe, expect, it } from 'vitest';
import { edgeDistance, pushShip, stormCurrent, stormDepth, stormFog } from './storm';
import type { ShipState, WorldBounds } from './types';

const W: WorldBounds = { minX: -1000, maxX: 1000, minY: -500, maxY: 500, reefWidth: 20, stormBandM: 400 };
const P = { pushMps: 6, fogDepth: 1.5 };

describe('the storm band (D83)', () => {
  it('edge distance: the nearest of the four edges', () => {
    expect(edgeDistance(0, 0, W)).toBe(500);
    expect(edgeDistance(-900, 0, W)).toBe(100);
    expect(edgeDistance(0, 450, W)).toBe(50);
  });
  it('depth: 0 outside the band, 1 at the wall, in between a straight line', () => {
    expect(stormDepth(0, 0, W)).toBe(0);
    expect(stormDepth(-600, 0, W)).toBeCloseTo(0, 6); // 400 m from the edge: just at the band
    expect(stormDepth(-800, 0, W)).toBeCloseTo(0.5, 6);
    expect(stormDepth(-1000, 0, W)).toBe(1);
  });
  it('no band, no storm', () => {
    expect(stormDepth(-1000, 0, { ...W, stormBandM: 0 })).toBe(0);
    expect(stormDepth(-1000, 0, { ...W, stormBandM: undefined })).toBe(0);
  });
  it('fog grows with the depth and is thick at the wall', () => {
    expect(stormFog(0, 0, P, W)).toBe(0);
    expect(stormFog(-800, 0, P, W)).toBeCloseTo(0.75, 6);
    expect(stormFog(-1000, 0, P, W)).toBe(1);
  });
  it('the current pushes towards the middle, harder deeper in', () => {
    expect(stormCurrent(0, 0, P, W)).toEqual({ x: 0, y: 0 });
    const shallow = stormCurrent(-700, 0, P, W);
    const deep = stormCurrent(-950, 0, P, W);
    expect(shallow.x).toBeGreaterThan(0);
    expect(deep.x).toBeGreaterThan(shallow.x);
    expect(deep.y).toBeCloseTo(0, 6);
    expect(stormCurrent(1000, 0, P, W).x).toBeCloseTo(-6, 6);
    expect(stormCurrent(0, 500, P, W).y).toBeCloseTo(-6, 6);
  });
  it('a ship in the band drifts inward; a ship in open sea does not move', () => {
    const ship = { x: -950, y: 0 } as ShipState;
    pushShip(ship, 1, P, W);
    expect(ship.x).toBeGreaterThan(-950);
    const free = { x: 0, y: 0 } as ShipState;
    pushShip(free, 1, P, W);
    expect(free).toEqual({ x: 0, y: 0 });
  });
});
