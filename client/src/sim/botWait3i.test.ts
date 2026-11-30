// M3b 3i (your log 30 Nov): a bot waiting off a port must wait in open water, not on the far shore of the bay.
import { describe, expect, it } from 'vitest';
import { portsForBot, waitSpotOf } from './bot';
import { DAMAGE, SHIP_CLASSES, mapLand } from './data';
import { isOpenAt, landClearM, routeClearanceM, waterGridFor } from './path';
import { portsOf } from './port';
import type { ShipState } from './types';

const islands = mapLand();
const ports = portsOf(islands);

describe('waitSpotOf', () => {
  for (const port of ports) {
    for (const cls of ['sloop', 'frigate']) {
      it(`${port.name}, ${cls}: open water, outside the safe water, not too far`, () => {
        const params = SHIP_CLASSES[cls]!;
        const ship = { id: 1, shipClass: cls, x: port.x + 120, y: port.y + 60, headingRad: 0, speed: 0 } as ShipState;
        const spot = waitSpotOf(port, ship, params, islands);
        if (!port.path) {
          expect(Math.hypot(spot.x - port.x, spot.y - port.y)).toBeGreaterThan(DAMAGE.port.safeRange);
          const g = waterGridFor(islands, routeClearanceM(params.length, params.beam));
          expect(isOpenAt(g, spot.x, spot.y)).toBe(true);
          expect(landClearM(g, spot.x, spot.y)).toBeGreaterThanOrEqual(60);
        }
        expect(Math.hypot(spot.x - port.x, spot.y - port.y)).toBeLessThan(1700);
      });
    }
  }
});

describe('renegades and ports', () => {
  it('a bot under the black flag may use no ordinary port; any other bot may', () => {
    const params = SHIP_CLASSES['sloop']!;
    expect(portsForBot({ renegade: true } as never, ports, params).length).toBe(0);
    expect(portsForBot({} as never, ports, params).length).toBeGreaterThan(0);
  });
});

describe('docking at the pier (your Solo test: no repair at the pier)', () => {
  it('a slow ship at the sea end of the pier is docked; one 120 m off it is not', async () => {
    const { isDocked } = await import('./port');
    for (const port of ports) {
      if (!port.quay) continue;
      const base = { id: 1, shipClass: 'sloop', headingRad: 0, speed: 0.5, sunk: false } as ShipState;
      expect(isDocked({ ...base, x: port.quay.x + 20, y: port.quay.y }, ports)).toBe(true);
      expect(isDocked({ ...base, x: port.quay.x + 160, y: port.quay.y + 100 }, ports)).toBe(false);
      expect(isDocked({ ...base, speed: 5, x: port.quay.x, y: port.quay.y }, ports)).toBe(false);
    }
  });
});
