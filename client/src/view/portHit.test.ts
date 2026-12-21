import { describe, expect, it } from 'vitest';
import { portHitIndex } from './portHit';

const spots = [
  { x: 0, y: 0, townX: 60, townY: 0 },
  { x: 1000, y: 0, townX: 1060, townY: 0 },
];

describe('HC-4: where a click opens a port card', () => {
  it('opens on the buoy and on the town', () => {
    expect(portHitIndex(spots, 5, 3, 1)).toBe(0);
    expect(portHitIndex(spots, 90, 10, 1)).toBe(0);
    expect(portHitIndex(spots, 1050, 0, 1)).toBe(1);
  });
  it('does not open inside the anchorage ring between the buoy and the town', () => {
    expect(portHitIndex(spots, -60, 0, 1)).toBe(-1);
    expect(portHitIndex(spots, 0, 70, 1)).toBe(-1);
  });
  it('the buoy reach follows the zoom (a finger is 20 px)', () => {
    expect(portHitIndex(spots, 0, 25, 1)).toBe(-1);
    expect(portHitIndex(spots, 0, 25, 3)).toBe(-1);
    expect(portHitIndex(spots, 0, 10, 1)).toBe(0);
  });
});
