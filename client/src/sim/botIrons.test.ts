// M3b 3c (your log 29 Nov: a frigate lay 4 minutes in irons among the Pedro Bank rocks; headless seed 777: the same
// on the Cuba shore): the shore turn does not point the bow into the wind, and a repeated working free is longer.
import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { STEP_SECONDS } from './time';
import { stepWorld } from './step';
import { avoidLand, newBot, thinkBots, unstickHeading } from './bot';
import { twaDeg } from './angles';
import { BOTS, polarOf, SHIP_CLASSES } from './data';
import type { Island, ShipState, World } from './types';

const frigate = SHIP_CLASSES['frigate']!;
const noGo = polarOf(frigate)?.noGoDeg ?? 0;

function frigateAt(id: number, x: number, y: number, headingRad: number, speed = 0): ShipState {
  return {
    id, shipClass: 'frigate', x, y, headingRad, speed, rudder: 0, sailLevel: 1,
    aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: frigate.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false,
  };
}

/** Land to the south (y > 60) and a bar of land across the east; open to the west, north and north-west. */
const shore: Island = { name: 'shore', points: [{ x: -2000, y: 60 }, { x: 2000, y: 60 }, { x: 2000, y: 2000 }, { x: -2000, y: 2000 }] };

describe('avoidLand with the wind (M3b 3c)', () => {
  const wind = { fromRad: 0, strength: 0.8 }; // from the east

  it('a turn into the no-go zone is skipped: the free heading the ship can sail is taken', () => {
    const ship = frigateAt(1, 0, 0, 0.3);
    // Wanted: south-east, into the shore. +45 would be 90 degrees = the south (land), -45 = east-north-east (in irons).
    const wanted = Math.PI / 4;
    const without = avoidLand(ship, frigate, [shore], wanted, BOTS);
    const withWind = avoidLand(ship, frigate, [shore], wanted, BOTS, wind);
    expect(withWind).not.toBeNull();
    expect(twaDeg(withWind!, wind.fromRad)).toBeGreaterThanOrEqual(noGo);
    // Sanity: without the wind the first free heading is the one in irons (this is what trapped the frigates).
    expect(without).not.toBeNull();
    expect(twaDeg(without!, wind.fromRad)).toBeLessThan(noGo);
  });

  it('with land on every sailable heading it falls back to any free heading (the old rule)', () => {
    const ship = frigateAt(1, 0, 0, 0);
    // Land all round except to the east, where the wind comes from.
    const pocket: Island = { name: 'pocket', points: [{ x: -300, y: -300 }, { x: -300, y: 300 }, { x: 300, y: 300 }, { x: 300, y: 20 }, { x: 60, y: 20 }, { x: 60, y: -20 }, { x: 300, y: -20 }, { x: 300, y: -300 }] };
    const h = avoidLand(ship, frigate, [pocket], Math.PI, BOTS, wind);
    expect(h).not.toBeNull(); // it still answers (the east, though in irons)
  });

  it('no land ahead: nothing to avoid, wind or not', () => {
    const ship = frigateAt(1, 0, -500, -Math.PI / 2);
    expect(avoidLand(ship, frigate, [shore], -Math.PI / 2, BOTS, wind)).toBeNull();
  });
});

describe('unstickHeading in irons (M3b 3c)', () => {
  const wind = { fromRad: 0, strength: 0.8 };

  it('a heading with no drive does not win the open-water points', () => {
    const ship = frigateAt(1, 0, 0, 0);
    const h = unstickHeading(ship, frigate, [], wind);
    expect(twaDeg(h, wind.fromRad)).toBeGreaterThanOrEqual(noGo);
  });

  it('it does not repeat the heading that was tried last', () => {
    const ship = frigateAt(1, 0, 0, 0);
    const first = unstickHeading(ship, frigate, [], wind);
    const second = unstickHeading(ship, frigate, [], wind, first);
    expect(Math.abs(Math.atan2(Math.sin(second - first), Math.cos(second - first)))).toBeGreaterThan((30 * Math.PI) / 180);
  });
});

describe('working free again at the same place (M3b 3c)', () => {
  function stuckWorld(): World {
    const bot = newBot(1, 2, { rngState: 5 });
    bot.mode = 'chase';
    const ships = [frigateAt(1, 0, 0, 0), frigateAt(2, 3000, 0, 0)];
    ships[1]!.sailLevel = 0;
    return { tick: 2, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [bot] };
  }

  it('the second try at the same spot lasts twice as long and is remembered', () => {
    const world = stuckWorld();
    const bot = world.bots[0]!;
    bot.progress = { x: 0, y: 0, seconds: BOTS.stuckCheckSeconds };
    thinkBots(world, []);
    expect(bot.unstickLeft).toBeCloseTo(BOTS.unstickSeconds, 5);
    expect(bot.lastUnstick?.count).toBe(1);
    // The try ends, the ship is still there, the next check fails again.
    bot.unstickLeft = 0;
    world.tick += 3;
    bot.progress = { x: 0, y: 0, seconds: BOTS.stuckCheckSeconds };
    thinkBots(world, []);
    expect(bot.lastUnstick?.count).toBe(2);
    expect(bot.unstickLeft).toBeGreaterThan(BOTS.unstickSeconds * 1.9);
  });

  it('far from the last try it is a new trap: count 1 again', () => {
    const world = stuckWorld();
    const bot = world.bots[0]!;
    bot.lastUnstick = { x: 1000, y: 0, headingRad: 1, count: 3, ageSeconds: 10 };
    bot.progress = { x: 0, y: 0, seconds: BOTS.stuckCheckSeconds };
    thinkBots(world, []);
    expect(bot.lastUnstick?.count).toBe(1);
    expect(bot.unstickLeft).toBeCloseTo(BOTS.unstickSeconds, 5);
  });

  it('a try is forgotten after a while', () => {
    const world = stuckWorld();
    const bot = world.bots[0]!;
    bot.lastUnstick = { x: 0, y: 0, headingRad: 1, count: 2, ageSeconds: 149.99 };
    thinkBots(world, []);
    expect(bot.lastUnstick).toBeUndefined();
  });
});

describe('port approach (M3b 3d)', () => {
  const island: Island = { name: 'Cove', points: [{ x: 500, y: 500 }, { x: 510, y: 500 }, { x: 510, y: 510 }], port: { x: 0, y: 0 } };

  function approach(x: number): { world: World; bot: ReturnType<typeof newBot> } {
    const bot = newBot(1, 2, { rngState: 5 });
    bot.mode = 'port';
    const ship: ShipState = { ...frigateAt(1, x, 0, 0), shipClass: 'sloop', hull: 10 };
    const far = frigateAt(2, 9000, 9000, 0);
    far.sunk = true; // no enemy: the bot sails to the port
    const world: World = { tick: 2, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [ship, far], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [bot] };
    return { world, bot };
  }

  it('inside the harbour, with the port dead upwind, it heads straight for it: no tack', () => {
    const { world, bot } = approach(-70);
    bot.tack = 1;
    thinkBots(world, [island]);
    expect(bot.tack).toBe(0);
  });

  it('outside the harbour, with the port dead upwind, it makes for it at full sail and comes nearer (NAV-3: by tacks or straight, whichever is faster)', () => {
    const { world } = approach(-600);
    const ship = world.ships[0]!;
    for (let t = 0; t < 60 * 30; t++) {
      world.events = [];
      if (t % 3 === 0) for (const c of thinkBots(world, [island])) applyCommand(world, c);
      stepWorld(world, STEP_SECONDS, undefined, [island], world.events);
      if (t === 300) expect(ship.sailLevel).toBeGreaterThan(0.9);
    }
    expect(Math.hypot(ship.x, ship.y)).toBeLessThan(600 - 100);
  });
});
