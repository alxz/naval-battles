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
    // 3w (D86): the black flag is let into the pirate haven only; other ships are not let in there.
    const renegade = portsForBot({ renegade: true } as never, ports, params);
    expect(renegade.map((p) => p.name)).toEqual(['Pirate Haven', 'Cutlass Cove']);
    const other = portsForBot({} as never, ports, params);
    expect(other.length).toBeGreaterThan(0);
    expect(other.some((p) => p.haven)).toBe(false);
    // a pirate that is not a renegade (a hidden one) may use the haven and the ordinary ports
    const hidden = portsForBot({} as never, ports, params, undefined, true);
    expect(hidden.some((p) => p.haven)).toBe(true);
    expect(hidden.length).toBe(other.length + 2);
    // the haven is a small round harbour: a frigate is too long for it
    expect(portsForBot({ renegade: true } as never, ports, SHIP_CLASSES['frigate']!).length).toBe(0);
  });
});

describe('docking at the pier (your Solo test: no repair at the pier)', () => {
  it('a slow ship at the sea end of the pier is docked; one 120 m off it is not', async () => {
    const { isDocked } = await import('./port');
    for (const port of ports) {
      if (!port.quay || port.haven) continue; // the haven's lagoon is too small for the 160 m test spot
      const base = { id: 1, shipClass: 'sloop', headingRad: 0, speed: 0.5, sunk: false } as ShipState;
      expect(isDocked({ ...base, x: port.quay.x + 20, y: port.quay.y }, ports)).toBe(true);
      expect(isDocked({ ...base, x: port.quay.x + 160, y: port.quay.y + 100 }, ports)).toBe(false);
      expect(isDocked({ ...base, speed: 5, x: port.quay.x, y: port.quay.y }, ports)).toBe(false);
    }
  });
});
