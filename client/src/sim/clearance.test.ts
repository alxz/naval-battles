// NAV-1: the helmsman keeps clear of other ships: he looks where both WILL be.
import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { clearHeading, roomOn } from './clearance';
import { AUTOPILOT, SHIP_CLASSES } from './data';
import { Simulation } from './simulation';
import { createWorld } from './world';
import type { Dodge, ShipState, World } from './types';

const sloop = SHIP_CLASSES['sloop']!;

/** You (id 1) at the origin of open water, and others: [dx, dy, heading, speed, class]. */
function sea(others: [number, number, number, number, string?][], speed = 14): World {
  const w = createWorld(3, others.length);
  w.ships = w.ships.slice(0, others.length + 1);
  w.bots = [];
  w.wind = { ...w.wind, fromRad: -Math.PI / 2, baseFromRad: -Math.PI / 2, strength: 0.8 };
  const set = (s: ShipState, x: number, y: number, headingRad: number, v: number, shipClass: string): void => void Object.assign(s, { x, y, headingRad, speed: v, shipClass, sailLevel: v > 0 ? 1 : 0, rudder: 0, team: s.id, crew: 60, hull: SHIP_CLASSES[shipClass]!.hullPoints });
  set(w.ships[0]!, 0, 0, 0, speed, 'sloop');
  others.forEach(([x, y, h, v, c], i) => set(w.ships[i + 1]!, x, y, h, v, c ?? 'fluyt'));
  return w;
}
const ask = (w: World, want = 0, memory: { dodge?: Dodge } = {}, ignore?: number): ReturnType<typeof clearHeading> => clearHeading(w, w.ships[0]!, sloop, want, [], memory, ignore);

describe('NAV-1: which heading is clear', () => {
  it('open sea, a ship behind, a ship that will be gone: he holds his course', () => {
    expect(ask(sea([]))).toBeNull();
    expect(ask(sea([[-150, 0, Math.PI, 8]]))).toBeNull();
    expect(ask(sea([[120, 0, Math.PI / 2, 14]]))).toBeNull(); // dead ahead now, but far to starboard when we come
  });

  it('a ship that is NOT ahead now but will be: he turns away in time (the old look saw nobody)', () => {
    const w = sea([[130, -130, Math.PI / 2, 14]]);
    const c = ask(w)!;
    expect(c.cornered).toBe(false);
    expect(roomOn(w.ships[0]!, sloop, [w.ships[1]!], 0)).toBeLessThan(0);
    expect(roomOn(w.ships[0]!, sloop, [w.ships[1]!], c.headingRad)).toBeGreaterThanOrEqual(0);
  });

  it('a wreck, a ship to be boarded and the ship he is roped to are no hindrance', () => {
    const w = sea([[90, 0, 0, 0]]);
    expect(ask(w)).not.toBeNull();
    expect(ask(w, 0, {}, w.ships[1]!.id)).toBeNull();
    w.ships[1]!.sunk = true;
    expect(ask(w)).toBeNull();
  });

  it('keeps the side it took for some seconds', () => {
    const w = sea([[110, 2, 0, 0]]);
    const memory: { dodge?: Dodge } = {};
    ask(w, 0, memory);
    const side = memory.dodge!.side;
    w.ships[1]!.y = -2 * side; // a hair to the other side
    expect(ask(w, 0, memory)).not.toBeNull();
    expect(memory.dodge!.side).toBe(side);
  });

  it('ships on every side: the most room, and sail comes in', () => {
    const w = sea([[60, 0, Math.PI, 8], [20, 45, -Math.PI / 2, 8], [20, -45, Math.PI / 2, 8], [-60, 0, 0, 16]]);
    expect(ask(w)!.cornered).toBe(true);
  });
});

/** Sails a route east for a minute; the hull lost in collisions. */
function sail(w: World): number {
  const s = new Simulation(w);
  const me = w.ships[0]!;
  applyCommand(w, { type: 'setRoute', shipId: me.id, points: [{ x: 900, y: 0 }] });
  let lost = 0;
  for (let t = 0; t < 60 * 30; t++) {
    s.update(1 / 30);
    for (const e of s.takeEvents()) if (e.type === 'collision' && (e.shipA === me.id || e.shipB === me.id)) lost += e.shipA === me.id ? e.damageA : e.damageB;
  }
  return lost;
}

describe('NAV-1: under way', () => {
  const cases: [string, [number, number, number, number, string?][]][] = [
    ['a ship lying across the way', [[300, 0, Math.PI / 2, 0]]],
    ['a ship coming head on', [[500, 0, Math.PI, 10]]],
    ['a ship crossing', [[300, -260, Math.PI / 2, 9]]],
    ['a frigate and a brigantine in the way', [[260, 10, Math.PI / 2, 0, 'frigate'], [420, -40, Math.PI, 6, 'brigantine']]],
  ];
  for (const [name, others] of cases) {
    it(name, () => {
      const look = AUTOPILOT.clear.lookSeconds;
      AUTOPILOT.clear.lookSeconds = 0; // the control: as it was before, he sees no ships
      const before = sail(sea(others));
      AUTOPILOT.clear.lookSeconds = look;
      expect(before).toBeGreaterThan(0);
      expect(sail(sea(others))).toBe(0);
    });
  }
});
