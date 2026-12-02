// M3b 3o: a fleeing ship that is stuck in a pocket sails to open water first.
import { describe, expect, it } from 'vitest';
import { escapePoint, newBot, thinkBots } from './bot';
import { BOTS, SHIP_CLASSES } from './data';
import { landClearM, waterGridFor, routeClearanceM } from './path';
import type { Island, ShipState, World } from './types';

const fluyt = SHIP_CLASSES['fluyt']!;
/** A wall of land along the south (y > 100) with a notch: the pocket is the strip between the two arms. */
const wall: Island = { name: 'wall', points: [{ x: -3000, y: 100 }, { x: 3000, y: 100 }, { x: 3000, y: 3000 }, { x: -3000, y: 3000 }] };

function ship(id: number, x: number, y: number, headingRad = 0): ShipState {
  return {
    id, shipClass: 'fluyt', x, y, headingRad, speed: 0, rudder: 0, sailLevel: 1,
    aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: fluyt.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false,
  };
}

describe('escapePoint (M3b 3o)', () => {
  it('is open water, clear of the shore, and prefers the side away from the enemy', () => {
    const me = ship(1, 0, 60);
    const enemy = ship(2, 900, 60);
    const spot = escapePoint(me, fluyt, [wall], enemy)!;
    expect(spot).not.toBeNull();
    const grid = waterGridFor([wall], routeClearanceM(fluyt.length, fluyt.beam));
    expect(landClearM(grid, spot.x, spot.y)).toBeGreaterThanOrEqual(150);
    expect(spot.x).toBeLessThan(me.x); // the enemy is east, so west of the ship
  });

  it('null without land', () => {
    expect(escapePoint(ship(1, 0, 0), fluyt, [], undefined)).toBeNull();
  });
});

describe('a second working free in the same trap while running (M3b 3o)', () => {
  function world(): World {
    const bot = newBot(1, 2, { rngState: 5 });
    bot.mode = 'flee';
    const ships = [ship(1, 0, 60), ship(2, 900, 60)];
    return { tick: 2, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [bot] };
  }

  it('sets an escape point; the first time it does not', () => {
    const w = world();
    const bot = w.bots[0]!;
    bot.lastGround = { x: 5, y: 60, ageSeconds: 10 };
    w.ships[0]!.aground = true;
    thinkBots(w, [wall]);
    expect(bot.escape).toBeUndefined(); // count 1
    bot.unstickLeft = 0;
    bot.wasAground = false;
    bot.lastGround = { x: 5, y: 60, ageSeconds: 10 };
    w.ships[0]!.aground = true;
    thinkBots(w, [wall]);
    expect(bot.escape).toBeDefined();
    expect(bot.escape!.seconds).toBeGreaterThan(0);
  });

  it('switched off with escapeSeconds 0', () => {
    const w = world();
    const bot = w.bots[0]!;
    bot.lastUnstick = { x: 5, y: 60, headingRad: 1, count: 1, ageSeconds: 5 };
    bot.lastGround = { x: 5, y: 60, ageSeconds: 10 };
    w.ships[0]!.aground = true;
    thinkBots(w, [wall], { ...BOTS, escapeSeconds: 0 });
    expect(bot.escape).toBeUndefined();
  });
});

describe('unstickHeading when the shore is closer than a hull length (M3c)', () => {
  it('does not turn the bow into the land it is lying against', async () => {
    const { unstickHeading, shoreDirection } = await import('./bot');
    // land to the south (y > 20): a ship 12 m from it, bow towards it, wind from the north (so south is the fastest heading)
    const strip: Island = { name: 'strip', points: [{ x: -3000, y: 20 }, { x: 3000, y: 20 }, { x: 3000, y: 3000 }, { x: -3000, y: 3000 }] };
    const me = ship(1, 0, 8, Math.PI / 2);
    const dir = shoreDirection(me, [strip])!;
    expect(dir).not.toBeNull();
    expect(Math.sin(dir.rad)).toBeLessThan(-0.5); // straight away from the shore: north
    const h = unstickHeading(me, fluyt, [strip], { fromRad: -Math.PI / 2, strength: 0.8 });
    expect(Math.sin(h)).toBeLessThan(0.3); // not into the land (south)
  });
});
