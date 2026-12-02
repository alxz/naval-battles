// M3c: the Cuba map (compressed Cuba, Havana and Santiago up a strait, Isla de la Juventud, the Caymans):
// every port can be reached by a planned way for the biggest and the broadest ship, and the harbours keep their straits.
import { describe, expect, it } from 'vitest';
import mapJson from '../data/map.json';
import { SHIP_CLASSES } from './data';
import { mapLand } from './data';
import { isOpenAt, landClearM, planRoute, routeClearanceM, waterGridFor } from './path';
import { portsOf } from './port';

const land = mapLand();
type P = { x: number; y: number };

/** An open-water point 1200-2500 m from the port, as far as possible from it (so the way has to find the strait). */
function seaPoint(port: P, clr: number): P | null {
  const grid = waterGridFor(land, clr);
  let best: P | null = null;
  let bestD = 0;
  for (let r = 1200; r <= 2500; r += 100)
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      const x = port.x + Math.cos(a) * r;
      const y = port.y + Math.sin(a) * r;
      if (x < mapJson.bounds.minX + 700 || x > mapJson.bounds.maxX - 700 || y < mapJson.bounds.minY + 700 || y > mapJson.bounds.maxY - 700) continue;
      if (isOpenAt(grid, x, y) && landClearM(grid, x, y) >= 100 && r > bestD) {
        best = { x, y };
        bestD = r;
      }
    }
  return best;
}

describe('the Cuba map (M3c)', () => {
  const ports = portsOf(land);

  it('has the eight ports, Havana among them', () => {
    expect(ports.length).toBe(8);
    expect(ports.find((p) => p.name === 'Havana')?.owner).toBe('spain');
  });

  for (const cls of ['frigate', 'fluyt', 'sloop']) {
    it(`a ${cls} has a planned way into every port, also Havana and Santiago up their straits`, () => {
      const params = SHIP_CLASSES[cls]!;
      const clr = routeClearanceM(params.length, params.beam);
      for (const port of ports) {
        if (port.harbourR !== undefined && params.length > port.harbourR * 0.7) continue; // the haven is for small ships (3w)
        const from = seaPoint(port, clr);
        expect(from, `${port.name}: a start in open water`).not.toBeNull();
        const way = planRoute(land, from!, port, 20, clr);
        expect(way, `${port.name} for a ${cls}`).not.toBeNull();
      }
    });
  }

  it('Cuba is about 7 km long (it was 11), the Cayman and Juventud islands exist', () => {
    const cuba = land.find((i) => i.name === 'Cuba')!;
    const xs = cuba.points.map((p) => p.x);
    const length = Math.max(...xs) - Math.min(...xs);
    expect(length).toBeGreaterThan(6500);
    expect(length).toBeLessThan(8500);
    for (const n of ['Isla de la Juventud', 'Grand Cayman']) expect(land.some((i) => i.name === n), n).toBe(true);
  });
});
