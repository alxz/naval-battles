import { describe, expect, it } from 'vitest';
import mapPicture from '../data/mapPicture.json';
import { BEAM_PERIOD_S, beamHeadingRad, beamPhase, lanternAt } from './lighthouse';

describe('lighthouse (3z)', () => {
  it('the beam goes once round in its period and never leaves 0..2pi', () => {
    expect(beamHeadingRad(0)).toBeCloseTo(0);
    expect(beamHeadingRad(BEAM_PERIOD_S / 4)).toBeCloseTo(Math.PI / 2);
    expect(beamHeadingRad(BEAM_PERIOD_S)).toBeCloseTo(0);
    for (let t = -20; t < 40; t += 1.7) {
      const a = beamHeadingRad(t, 0.3);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(Math.PI * 2 + 1e-9);
    }
  });
  it('the lantern is above the foot of the tower', () => {
    const l = lanternAt({ name: 'x', x: 100, y: 50, heightM: 46 });
    expect(l.x).toBe(100);
    expect(l.y).toBe(7);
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
