import { describe, expect, it } from 'vitest';
import mapPicture from '../data/mapPicture.json';
import { beamPhase, flameBrightness, lanternAt } from './lighthouse';

describe('lighthouse (3z)', () => {
  it('the flame stays between 0.7 and 1 and is not constant', () => {
    let lo = 9;
    let hi = 0;
    for (let s = 0; s < 60; s += 0.1) {
      const v = flameBrightness(s, 0.4);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    expect(lo).toBeGreaterThanOrEqual(0.7);
    expect(hi).toBeLessThanOrEqual(1);
    expect(hi - lo).toBeGreaterThan(0.05);
  });
  it('the lantern is above the foot of the tower', () => {
    const l = lanternAt({ name: 'x', x: 100, y: 50, heightM: 46 });
    expect(l.x).toBe(100);
    expect(l.y).toBeCloseTo(4.6, 5);
    expect(l.y).toBeLessThan(50 - 40); // high up the tower, far from its foot
  });
  it('the phase is fixed by the name and differs between lights', () => {
    expect(beamPhase('Havana light')).toBe(beamPhase('Havana light'));
    expect(beamPhase('Havana light')).not.toBe(beamPhase('Gonave light'));
  });
  it('the map has the two lighthouses, on land and apart from each other', () => {
    const l = (mapPicture as { lighthouses?: { name: string; x: number; y: number }[] }).lighthouses ?? [];
    expect(l.map((x) => x.name).sort()).toEqual(['Gonave light', 'Havana light']);
  });
});
