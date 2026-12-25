import { describe, expect, it } from 'vitest';
import { friendlyPort, respawnSpot, seaHeading, RENEGADE_CLEAR_M, rivalSpot, RIVALS_APART_M } from './respawn';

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

  it('LAN-2: four rivals on the real map: all far apart, off a port', () => {
    const ports = [{ x: -9000, y: -2000 }, { x: -6000, y: 1500 }, { x: -1000, y: -500 }, { x: 3000, y: 1400 }, { x: 7000, y: 1900 }].map((p, i) => ({ ...p, name: `P${i}`, owner: 'spain' }));
    const at: { x: number; y: number }[] = [];
    for (let i = 0; i < 4; i++) at.push(rivalSpot({ x: 0, y: 0 }, at, ports));
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) expect(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.y - at[j]!.y)).toBeGreaterThanOrEqual(RIVALS_APART_M);
    // nowhere is far enough: the farthest place there is
    const crowd = rivalSpot({ x: 0, y: 0 }, [{ x: 0, y: 0 }], [{ x: 0, y: 0, name: 'A', owner: 'spain' }]);
    expect(Math.hypot(crowd.x, crowd.y)).toBeCloseTo(700);
  });
});
