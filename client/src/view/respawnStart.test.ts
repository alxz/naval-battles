import { describe, expect, it } from 'vitest';
import { easternmostPort, soloStartSpot, type RespawnPort } from './respawn';

const PORTS: RespawnPort[] = [
  { name: 'Port Royal', owner: 'england', x: -5135, y: 1565 },
  { name: 'English Harbour', owner: 'england', x: 8205, y: 2445 },
  { name: 'San Juan', owner: 'spain', x: 5705, y: 625 },
  { name: 'Havana', owner: 'spain', x: -6595, y: -2535 },
  { name: 'Pirate Haven', owner: 'pirates', haven: true, x: -8155, y: -475 },
  { name: 'Cutlass Cove', owner: 'pirates', haven: true, x: 4925, y: -1215 },
];

describe('LS-5c: starts in the east', () => {
  it('the easternmost port of each side', () => {
    expect(easternmostPort('navy', 'england', PORTS)?.name).toBe('English Harbour');
    expect(easternmostPort('navy', 'spain', PORTS)?.name).toBe('San Juan');
    expect(easternmostPort('pirate', 'spain', PORTS)?.name).toBe('Cutlass Cove');
  });
  it('a renegade has no port', () => {
    expect(easternmostPort('renegade', 'spain', PORTS)).toBeNull();
  });
  it('Solo starts in the friendly port nearest to the south-east corner', () => {
    const corner = { x: 6500, y: 1800 };
    expect(soloStartSpot('pirate', 'spain', corner, PORTS).port).toBe('Cutlass Cove');
    expect(soloStartSpot('navy', 'spain', corner, PORTS).port).toBe('San Juan');
    expect(soloStartSpot('navy', 'england', corner, PORTS).port).toBe('English Harbour');
  });
  it('a renegade starts in open water off the corner, clear of the nearest port', () => {
    const s = soloStartSpot('renegade', 'spain', { x: 6500, y: 1800 }, PORTS);
    expect(s.port).toBeNull();
    const d = Math.min(...PORTS.map((p) => Math.hypot(p.x - s.x, p.y - s.y)));
    expect(d).toBeGreaterThanOrEqual(699);
  });
});
