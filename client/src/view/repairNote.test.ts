// UI-12: the line REPAIR of the ship card.
import { describe, expect, it } from 'vitest';
import { DAMAGE, SHIP_CLASSES } from '../sim/data';
import { stepRepair } from '../sim/repair';
import type { ShipState, World } from '../sim/types';
import { createWorld } from '../sim/world';
import { mendWords } from './repairNote';
import { shipCard } from './shipConsole';

function sea(): { w: World; me: ShipState; other: ShipState; full: number } {
  const w = createWorld(5, 2);
  delete w.sight;
  const [me, other] = w.ships as [ShipState, ShipState];
  const full = SHIP_CLASSES[me.shipClass]!.hullPoints;
  Object.assign(me, { x: 0, y: 0, speed: 0, sailLevel: 0, hull: full * 0.4 });
  Object.assign(other, { x: 9000, y: 0, team: 2 });
  return { w, me, other, full };
}

describe('UI-12: how long the crew still mends', () => {
  it('the time on the card is the time it takes', () => {
    const { w, me, full } = sea();
    stepRepair(w, 1 / 30);
    const [min, sec] = mendWords(w, me).split(':').map(Number) as [number, number];
    let t = 0;
    while (me.hull < full * DAMAGE.repair.seaMaxShare - 1e-6 && t < 1000) {
      stepRepair(w, 1);
      t++;
    }
    expect(Math.abs(min * 60 + sec - t)).toBeLessThanOrEqual(1);
    expect(mendWords(w, me)).toBe('IN PORT');
    me.hull = full;
    expect(mendWords(w, me)).toBe('');
  });

  it('says what is missing', () => {
    const { w, me, other } = sea();
    me.sailLevel = 1;
    stepRepair(w, 1 / 30);
    expect(mendWords(w, me)).toBe('FURL SAILS');
    me.sailLevel = 0;
    other.x = 200;
    stepRepair(w, 1 / 30);
    expect(mendWords(w, me)).toBe('ENEMY NEAR');
  });

  it('stands on the ship card, with a bar for the hull', () => {
    const { w, me } = sea();
    stepRepair(w, 1 / 30);
    const cells = shipCard(w, me).sections.find((s) => s.title === 'SHIP')!.cells;
    expect(cells.find((c) => c.label === 'REPAIR')?.value).toMatch(/^\d:\d\d$/);
    expect(cells.find((c) => c.label === 'HULL')?.share).toBeCloseTo(0.4, 2);
  });
});
