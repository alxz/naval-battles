// M3b (D48, D83): the data of the Caribbean map (data/map.json, made by tools/build_map.py).
// Vitest runs the game rules on the old test sea, so these tests read the map data itself.
import { describe, expect, it } from 'vitest';
import mapJson from '../data/map.json';
import pictureJson from '../data/mapPicture.json';
import { mapLand } from './data';
import { inHarbour, portsOf } from './port';

type P = { x: number; y: number };

function inside(poly: readonly P[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

describe('the Caribbean map data', () => {
  const land = mapLand();
  const b = mapJson.bounds;

  it('has the 10 ports (D83 + Havana + the two pirate havens + English Harbour) with their owners', () => {
    const ports = portsOf(land);
    expect(ports.map((p) => p.name).sort()).toEqual(['Cutlass Cove', 'English Harbour', 'Havana', 'Leogane', 'Pirate Haven', 'Port Royal', 'San Juan', 'Santiago', 'Santo Domingo', 'Tortuga']);
    const owner = (n: string): string | undefined => ports.find((p) => p.name === n)?.owner;
    expect(owner('Port Royal')).toBe('england');
    expect(owner('English Harbour')).toBe('england'); // E1-4: England has two ports
    expect(owner('Tortuga')).toBe('france');
    expect(owner('Santiago')).toBe('spain');
    expect(owner('Havana')).toBe('spain');
    expect(owner('Pirate Haven')).toBe('pirates');
    expect(owner('Cutlass Cove')).toBe('pirates'); // MP 16: the second haven, in the north-east
  });

  it('keeps every port and the start inside the open area, in water', () => {
    const spots: P[] = [...mapJson.ports, mapJson.start];
    for (const s of spots) {
      expect(s.x).toBeGreaterThan(b.minX + mapJson.stormBandM);
      expect(s.x).toBeLessThan(b.maxX - mapJson.stormBandM);
      expect(s.y).toBeGreaterThan(b.minY + mapJson.stormBandM);
      expect(s.y).toBeLessThan(b.maxY - mapJson.stormBandM);
      for (const island of land) {
        const pts = island.points.map((p) => ({ x: p.x, y: p.y }));
        expect(inside(pts, s.x, s.y)).toBe(false);
      }
    }
  });

  it('has closed coasts with at least 3 points, all inside the bounds', () => {
    expect(land.length).toBeGreaterThanOrEqual(10);
    for (const island of land) {
      expect(island.points.length).toBeGreaterThanOrEqual(3);
      for (const p of island.points) {
        expect(p.x).toBeGreaterThanOrEqual(b.minX);
        expect(p.x).toBeLessThanOrEqual(b.maxX);
        expect(p.y).toBeGreaterThanOrEqual(b.minY);
        expect(p.y).toBeLessThanOrEqual(b.maxY);
      }
    }
  });

  it('has a storm band that fits in the sea and a land picture with loops of even length', () => {
    expect(mapJson.stormBandM).toBe(400);
    expect(mapJson.stormBandM * 2).toBeLessThan(b.maxY - b.minY);
    expect(pictureJson.layers.length).toBeGreaterThan(0);
    for (const layer of pictureJson.layers) for (const loop of layer.loops) expect(loop.length % 2).toBe(0);
  });
});

describe('bay ports (M3b 3c)', () => {
  it('Port Royal has a wide tow circle in the data; the harbour boats tow ships inside it, the others only at the dock', () => {
    const ports = portsOf(mapLand());
    const royal = ports.find((p) => p.name === 'Port Royal')!;
    expect(royal.towR).toBe(330);
    expect(inHarbour(royal.x + 250, royal.y, [royal])).toBe(true);
    expect(inHarbour(royal.x + 500, royal.y, [royal])).toBe(false);
    const tortuga = ports.find((p) => p.name === 'Tortuga')!;
    expect(ports.find((p) => p.name === 'Leogane')!.towR).toBe(330);
    expect(ports.find((p) => p.name === 'Santiago')!.towR).toBe(330); // M3b 3d: Santiago lies in its round bay
    expect(tortuga.towR).toBeUndefined();
    expect(inHarbour(tortuga.x + 250, tortuga.y, [tortuga])).toBe(false);
  });
});
