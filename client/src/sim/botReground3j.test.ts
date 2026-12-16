// M3b 3j (review 30 Nov: a fleeing caravel ran aground 8 times in 30 s on the same spot): a second grounding in the same
// place soon after the first starts working free at once; a grounding elsewhere, or long after, does not.
import { describe, expect, it } from 'vitest';
import { newBot, thinkBots } from './bot';
import { BOTS, SHIP_CLASSES } from './data';
import type { ShipState, World } from './types';

const frigate = SHIP_CLASSES['frigate']!;

function ship(id: number, x: number, y: number): ShipState {
  return {
    id, shipClass: 'frigate', x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 1,
    aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: frigate.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false,
  };
}

function worldWith(): World {
  const bot = newBot(1, 2, { rngState: 5 });
  bot.mode = 'flee';
  const ships = [ship(1, 0, 0), ship(2, 900, 0)];
  return { tick: 2, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [bot] };
}

describe('a second grounding in the same place (M3b 3j)', () => {
  it('the first grounding only notes the place', () => {
    const world = worldWith();
    world.ships[0]!.aground = true;
    thinkBots(world, []);
    expect(world.bots[0]!.lastGround).toBeDefined();
    expect(world.bots[0]!.unstickLeft ?? 0).toBe(0);
  });

  it('the same place within a minute starts working free at once', () => {
    const world = worldWith();
    const bot = world.bots[0]!;
    bot.lastGround = { x: 20, y: 0, ageSeconds: 10 };
    world.ships[0]!.aground = true;
    thinkBots(world, []);
    expect(bot.unstickLeft ?? 0).toBeGreaterThan(0);
    expect(world.events.some((e) => e.type === 'botUnstick')).toBe(true);
  });

  it('far from the last grounding, or after a minute, it is a new incident', () => {
    for (const last of [{ x: 500, y: 0, ageSeconds: 10 }, { x: 20, y: 0, ageSeconds: BOTS.stuckCheckSeconds * 4 }]) {
      const world = worldWith();
      const bot = world.bots[0]!;
      bot.lastGround = last;
      world.ships[0]!.aground = true;
      thinkBots(world, []);
      expect(bot.unstickLeft ?? 0).toBe(0);
    }
  });
});

describe('a prize crew works free too (E1-5c)', () => {
  it('a prize aground twice in the same place starts working free (a log of 16 Dec: 17 groundings on the Cuba coast)', () => {
    const world = worldWith();
    const bot = world.bots[0]!;
    bot.mode = 'port';
    world.ships[0]!.prizeOf = { captorId: 2, seconds: 0 } as never;
    bot.lastGround = { x: 20, y: 0, ageSeconds: 10 };
    world.ships[0]!.aground = true;
    thinkBots(world, []);
    expect(bot.unstickLeft ?? 0).toBeGreaterThan(0);
    expect(world.events.some((e) => e.type === 'botUnstick')).toBe(true);
  });
});
