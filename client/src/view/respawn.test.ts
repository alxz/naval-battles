import { describe, expect, it } from 'vitest';
import { friendlyPort, respawnSpot, seaHeading, RENEGADE_CLEAR_M } from './respawn';

const ports = [
  { name: 'Haven', owner: 'pirates', haven: true, x: 0, y: 0 },
  { name: 'Port Royal', owner: 'england', x: 5000, y: 0 },
  { name: 'Havana', owner: 'spain', x: -4000, y: 3000 },
];

describe('where a new ship appears (M4c-8)', () => {
  it('friends by side', () => {
    expect(friendlyPort('pirate', 'england', ports[0]!)).toBe(true);
    expect(friendlyPort('pirate', 'england', ports[1]!)).toBe(false);
    expect(friendlyPort('navy', 'england', ports[1]!)).toBe(true);
    expect(friendlyPort('navy', 'england', ports[0]!)).toBe(false);
    expect(friendlyPort('renegade', 'england', ports[0]!)).toBe(false);
  });
  it('a pirate starts in the centre of the nearest haven, a Navy captain in the nearest port of his nation', () => {
    expect(respawnSpot('pirate', 'england', { x: 4000, y: 100 }, ports)).toEqual({ x: 0, y: 0, port: 'Haven' });
    expect(respawnSpot('navy', 'england', { x: -100, y: 50 }, ports)).toEqual({ x: 5000, y: 0, port: 'Port Royal' });
    expect(respawnSpot('navy', 'spain', { x: 0, y: 0 }, ports).port).toBe('Havana');
  });
  it('a renegade starts in the open sea, out of the guns of the nearest port (the wreck place when it is already clear)', () => {
    const r = respawnSpot('renegade', 'england', { x: 100, y: 0 }, ports);
    expect(r.port).toBeNull();
    expect(Math.hypot(r.x, r.y)).toBeCloseTo(RENEGADE_CLEAR_M, 5);
    expect(respawnSpot('renegade', 'england', { x: 2000, y: 0 }, ports)).toEqual({ x: 2000, y: 0, port: null });
  });
  it('the heading goes where the water is free', () => {
    const wallEast = (x: number): boolean => x > 100; // land to the east
    const h = seaHeading(0, 0, (x, y) => wallEast(x) || Math.abs(y) > 3000);
    expect(Math.cos(h)).toBeLessThanOrEqual(0.0001);
  });
});
