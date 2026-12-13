import { describe, expect, it } from 'vitest';
import { QUAY_SHIPS, SHIP_CLASSES, mapLand } from './data';
import { pointInPolygon } from './geometry';
import { quayLayout, quayOnWater, quayPolygon } from './quay';
import { sidePiers } from '../view/portTown';
import mapPicture from '../data/mapPicture.json';

const dims = Object.fromEntries(Object.entries(SHIP_CLASSES).map(([id, c]) => [id, { length: c.length, beam: c.beam }]));
const dist = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
};

describe('13c: the quay ships are solid and many (2 small, 3 medium, 4 large; different classes)', () => {
  it('the number by size, all different classes, half turned off the pier', () => {
    const pier = [0, 0, 0, -21];
    for (const [size, n] of [['small', 2], ['medium', 3], ['large', 4]] as const) {
      const ships = quayLayout(pier, size, dims);
      expect(ships.length, size).toBe(n);
      expect(new Set(ships.map((q) => q.shipClass)).size, size).toBe(n);
      for (const q of ships) expect(q.headingRad).toBeCloseTo(-Math.PI / 2 - Math.PI / 4); // the pier runs north: the bow points north-west
    }
    expect(quayLayout(pier, 'village', dims)).toEqual([]);
    expect(quayLayout([0, 0, 0, 0], 'large', dims)).toEqual([]);
  });
  it('the hulls keep clear of each other and of the piers', () => {
    const piers = [[0, 0, 0, -21], ...sidePiers([0, 0, 0, -21], 'large')];
    const ships = quayLayout([0, 0, 0, -21], 'large', dims);
    const polys = ships.map((q) => quayPolygon(q, dims));
    for (const poly of polys) for (const p of piers) for (const pt of poly) expect(dist(pt.x, pt.y, p[0]!, p[1]!, p[2]!, p[3]!)).toBeGreaterThan(3);
    for (let a = 0; a < ships.length; a++) for (let b = a + 1; b < ships.length; b++) for (const pt of polys[a]!) expect(pointInPolygon(pt, polys[b]!)).toBe(false);
  });
  it('a ship that would stand on land is left out', () => {
    const ships = quayLayout([0, 0, 0, -21], 'large', dims);
    const land = [[{ x: -1000, y: -1000 }, { x: 1000, y: -1000 }, { x: 1000, y: -60 }, { x: -1000, y: -60 }]]; // everything north of y = -60 is land
    expect(quayOnWater(ships, dims, land).length).toBeLessThan(ships.length);
    expect(quayOnWater(ships, dims, []).length).toBe(ships.length);
  });
  it('in the map every town port has its ships as solids on its island, none on land', () => {
    const lands = mapLand();
    const towns = (mapPicture.towns as { port: string; village?: boolean }[]).filter((t) => !t.village);
    for (const t of towns) {
      const ships = QUAY_SHIPS[t.port] ?? [];
      expect(ships.length, t.port).toBeGreaterThanOrEqual(1); // (a bent shore may leave one out)
      const solids = lands.flatMap((i) => i.solids ?? []).filter((s) => s.name.startsWith(`${t.port} quay`));
      expect(solids.length, t.port).toBe(ships.length);
      for (const s of solids) for (const l of lands) expect(pointInPolygon(s.points[0]!, l.points), `${t.port} ${s.name} on land`).toBe(false);
    }
  });
});
