import { describe, expect, it } from 'vitest';
import { portHitIndex, INFO_MARGIN, INFO_PAST_PIER_PX, infoButtonSpot } from './portHit';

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

describe('TAV-4: the (i) button at the pier', () => {
  it('stands past the head of the pier, along it', () => {
    expect(infoButtonSpot({ x: 500, y: 500 }, { x: 500, y: 400 }, 1280, 720)).toEqual({ x: 500, y: 400 - INFO_PAST_PIER_PX });
  });
  it('never leaves the screen; a pier of no length is its own place', () => {
    expect(infoButtonSpot({ x: -900, y: 300 }, { x: -800, y: 300 }, 1280, 720)).toEqual({ x: INFO_MARGIN.side, y: 300 });
    expect(infoButtonSpot({ x: 2000, y: 2000 }, { x: 2000, y: 2000 }, 844, 390)).toEqual({ x: 844 - INFO_MARGIN.side, y: 390 - INFO_MARGIN.bottom });
  });
});
