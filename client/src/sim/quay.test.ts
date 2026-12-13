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
      for (const q of ships) expect(Math.abs(Math.abs(q.headingRad + Math.PI / 2) - Math.PI / 4)).toBeLessThan(1e-9); // the pier runs north: the bow points 45 degrees to one side or the other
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
  it('13d: the lane to the pier (its line out to sea, 30 m either side) is free of hulls in every port of the map', () => {
    for (const t of (mapPicture.towns as { port: string; pier?: number[]; village?: boolean }[]).filter((q) => !q.village && q.pier)) {
      const [x0, y0, x1, y1] = t.pier!;
      const len = Math.hypot(x1! - x0!, y1! - y0!);
      const ux = (x1! - x0!) / len;
      const uy = (y1! - y0!) / len;
      for (const q of QUAY_SHIPS[t.port] ?? []) {
        for (const pt of quayPolygon(q, dims)) {
          const along = (pt.x - x0!) * ux + (pt.y - y0!) * uy;
          const across = Math.abs(-(pt.x - x0!) * uy + (pt.y - y0!) * ux);
          if (along > 0) expect(across, `${t.port} ${q.shipClass}`).toBeGreaterThan(30);
        }
      }
    }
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
