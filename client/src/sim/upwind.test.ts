import { describe, expect, it } from 'vitest';
import { SHIP_CLASSES, UPWIND, polarOf } from './data';
import { targetSpeed } from './step';
import { upwindMps, upwindSkill } from './upwind';
import type { ShipState, WindNow } from './types';

const sloop = SHIP_CLASSES['sloop']!;
const noGo = polarOf(sloop)!.noGoDeg;
const wind: WindNow = { fromRad: -Math.PI / 2, strength: 1 }; // from the north

function ship(headingDeg: number, seamanship?: number): ShipState {
  const s = { id: 1, shipClass: 'sloop', x: 0, y: 0, headingRad: (headingDeg * Math.PI) / 180 - Math.PI / 2, speed: 0, rudder: 0, sailLevel: 1, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: sloop.hullPoints, sunk: false, battleSkill: 4, team: 0, repairing: false } as ShipState;
  if (seamanship !== undefined) s.seamanship = seamanship;
  return s;
}

describe('upwindMps (M4c-2)', () => {
  it('rises in a straight line from minMps (bow into the wind) to edgeMps (no-go angle) for an average crew', () => {
    expect(upwindMps(0, noGo, {})).toBeCloseTo(UPWIND.minMps, 9);
    expect(upwindMps(noGo, noGo, {})).toBeCloseTo(UPWIND.edgeMps, 9);
    expect(upwindMps(noGo / 2, noGo, {})).toBeCloseTo((UPWIND.minMps + UPWIND.edgeMps) / 2, 9);
  });
  it('a skilled crew makes more, never above topMps; a poor one less, never below the floor', () => {
    expect(upwindSkill({ seamanship: 1 })).toBe(1);
    expect(upwindMps(noGo, noGo, { seamanship: 1.2 })).toBeGreaterThan(UPWIND.edgeMps);
    expect(upwindMps(noGo, noGo, { seamanship: 1.2 })).toBeLessThanOrEqual(UPWIND.topMps);
    expect(upwindMps(noGo, noGo, { seamanship: 2 })).toBe(UPWIND.topMps);
    expect(upwindMps(noGo, noGo, { seamanship: 0.85 })).toBeLessThan(UPWIND.edgeMps);
    expect(upwindSkill({ seamanship: 0 })).toBe(UPWIND.minSkillFactor);
  });
  it('the ship crawls in the no-go zone: more than a stop, always slower than on a beam reach or running', () => {
    for (const seam of [0.85, 1, 1.2]) {
      const beam = targetSpeed(ship(90, seam), sloop, wind);
      const run = targetSpeed(ship(180, seam), sloop, wind);
      for (const deg of [0, 10, 20, 30, noGo - 1, noGo + 3]) {
        const v = targetSpeed(ship(deg, seam), sloop, wind);
        expect(v).toBeGreaterThan(0.5);
        expect(v).toBeLessThan(beam);
        expect(v).toBeLessThan(run);
      }
    }
  });
  it('it grows with seamanship in the no-go zone', () => {
    expect(targetSpeed(ship(20, 1.2), sloop, wind)).toBeGreaterThan(targetSpeed(ship(20, 1), sloop, wind));
    expect(targetSpeed(ship(20, 1), sloop, wind)).toBeGreaterThan(targetSpeed(ship(20, 0.85), sloop, wind));
  });
  it('furled sails give no headway even upwind', () => {
    const s = ship(0);
    s.sailLevel = 0;
    expect(targetSpeed(s, sloop, wind)).toBe(0);
  });
});

describe('M4c-3: faster headway (your test 7 Dec)', () => {
  it('a bow into the wind still makes 3 m/s for an average crew, and the best crews reach 8-10 m/s at the edge', () => {
    expect(UPWIND.minMps).toBe(3);
    expect(upwindMps(0, noGo, { seamanship: 1 })).toBeCloseTo(3, 9);
    expect(upwindMps(noGo, noGo, { seamanship: 1.2 })).toBeGreaterThanOrEqual(8);
    expect(upwindMps(noGo, noGo, { seamanship: 1.2 })).toBeLessThanOrEqual(10);
  });
  it('the crawl fades out beyond the no-go angle, so the speed never jumps up and down where the polar takes over', () => {
    let last = targetSpeed(ship(noGo - 1, 1.2), sloop, wind);
    for (let deg = noGo; deg <= noGo + 30; deg++) {
      const v = targetSpeed(ship(deg, 1.2), sloop, wind);
      expect(Math.abs(v - last)).toBeLessThan(2.5);
      last = v;
    }
  });
});
