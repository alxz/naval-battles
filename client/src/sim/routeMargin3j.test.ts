// M3b 3j: a route keeps routeMarginM beyond the hull's reach where it can, and falls back to the plain clearance where it cannot.
import { describe, expect, it } from 'vitest';
import { headingVia, newBot } from './bot';
import { BOTS, SHIP_CLASSES } from './data';
import { routeClearanceM } from './path';
import type { Island, ShipState } from './types';

const sloop = SHIP_CLASSES['sloop']!;
const ship: ShipState = {
  id: 1, shipClass: 'sloop', x: 0, y: 0, headingRad: 0, speed: 3, rudder: 0, sailLevel: 1,
  aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: sloop.hullPoints, sunk: false, battleSkill: 4, team: 1, repairing: false,
};
/** A wall of land across the way east (x 500..520, y -400..400). */
const wall: Island = { name: 'wall', points: [{ x: 500, y: -400 }, { x: 520, y: -400 }, { x: 520, y: 400 }, { x: 500, y: 400 }] };

describe('route margin (M3b 3j)', () => {
  it('the way round the wall is planned on the widened clearance', () => {
    const bot = newBot(1, 2, { rngState: 5 });
    headingVia(bot, ship, [wall], { x: 1000, y: 0 }, BOTS);
    expect(bot.route?.wide).toBe(true);
  });

  it('with no margin the way is planned on the plain clearance (the old behaviour)', () => {
    const bot = newBot(1, 2, { rngState: 5 });
    headingVia(bot, ship, [wall], { x: 1000, y: 0 }, { ...BOTS, routeMarginM: 0 });
    expect(bot.route?.wide).toBe(false);
  });

  it('a ship already inside the margin (close to a shore) still gets a way: it falls back to the plain clearance', () => {
    const near: Island = { name: 'near', points: [{ x: -3000, y: 60 }, { x: 3000, y: 60 }, { x: 3000, y: 3000 }, { x: -3000, y: 3000 }] };
    const close = { ...ship, y: 60 - routeClearanceM(sloop.length, sloop.beam) - 2 }; // 2 m outside the plain clearance, inside the margin
    const bot = newBot(1, 2, { rngState: 5 });
    const h = headingVia(bot, close, [near, { ...wall, name: 'wall2' }], { x: 1000, y: close.y }, BOTS);
    expect(Number.isFinite(h)).toBe(true);
  });
});
