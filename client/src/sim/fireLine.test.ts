// MP-11: bots look before they fire: a friend on the line of fire holds the shot back (unless the bot is bold and careless).
import { describe, expect, it } from 'vitest';
import { newBot, thinkBots } from './bot';
import { applyCommand } from './commands';
import { FRIEND_FIRE, SHIP_CLASSES } from './data';
import { allied, firesThrough, friendOnLine, hash01, recklessness } from './fireLine';
import { stepWorld } from './step';
import { STEP_SECONDS } from './time';
import type { ShipState, SimEvent, World } from './types';

const sloop = SHIP_CLASSES['sloop']!;
const P = FRIEND_FIRE;

function ship(id: number, x: number, y: number, team: number, heading = 0): ShipState {
  return {
    id, shipClass: 'sloop', x, y, headingRad: heading, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: sloop.hullPoints, sunk: false, battleSkill: 4, team, repairing: false, nation: team === 1 ? 'england' : 'spain', // MP-12b: enemy bots are friends only under one flag
  };
}

function world(ships: ShipState[]): World {
  return { tick: 0, rngState: 5, wind: { fromRad: -Math.PI / 2, strength: 0.7, baseFromRad: -Math.PI / 2 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}

describe('friendOnLine', () => {
  const shooter = ship(1, 0, 0, 0);
  const aim = { x: 0, y: 140 };
  it('finds a friend between the gun and the aim point', () => {
    const w = world([shooter, ship(2, 0, 140, 1), ship(3, 5, 70, 0)]);
    expect(friendOnLine(w, shooter, 2, aim, P)?.id).toBe(3);
  });
  it('ignores a friend behind the target, beside the line, too close to the muzzle, sunk, of another team, or the target itself', () => {
    const w = world([shooter, ship(2, 0, 140, 1), ship(3, 0, 200, 0), ship(4, 80, 70, 0), ship(5, 0, 3, 0), ship(6, 0, 60, 1), ship(7, 0, 90, 0)]);
    w.ships[6]!.sunk = true;
    expect(friendOnLine(w, shooter, 2, aim, P)).toBeNull();
    expect(friendOnLine(world([shooter, ship(2, 0, 140, 0)]), shooter, 2, aim, P)).toBeNull(); // the target is never "a friend on the line"
  });
  it('gives the nearest of two friends', () => {
    const w = world([shooter, ship(2, 0, 140, 1), ship(3, 0, 100, 0), ship(4, 0, 50, 0)]);
    expect(friendOnLine(w, shooter, 2, aim, P)?.id).toBe(4);
  });
  it('a long ship covers more of the line than a short one', () => {
    const frigate = ship(3, 0, 70, 0);
    frigate.shipClass = 'frigate';
    const off = P.laneLengthShare * SHIP_CLASSES['sloop']!.length + P.laneExtraM + 2; // just outside a sloop's lane
    frigate.x = off;
    const sloopFriend = ship(4, off, 70, 0);
    expect(friendOnLine(world([shooter, ship(2, 0, 140, 1), frigate]), shooter, 2, aim, P)?.id).toBe(3);
    expect(friendOnLine(world([shooter, ship(2, 0, 140, 1), sloopFriend]), shooter, 2, aim, P)).toBeNull();
  });
});

describe('recklessness and the roll', () => {
  const careful = newBot(1, 0, { rngState: 1 });
  const bold = newBot(1, 0, { rngState: 1 });
  careful.personality.courage = 0.3;
  careful.personality.aimErrorSigmaDeg = P.careSigmaGood;
  bold.personality.courage = 0.95;
  bold.personality.aimErrorSigmaDeg = P.careSigmaBad;
  const s = ship(1, 0, 0, 0);

  it('a bold sloppy bot is far more reckless than a careful skilled one, and never above the cap', () => {
    expect(recklessness(bold, s, P)).toBeGreaterThan(recklessness(careful, s, P) * 4);
    expect(recklessness(bold, s, P)).toBeLessThanOrEqual(P.recklessCap);
    expect(recklessness(careful, s, P)).toBeLessThan(0.2);
  });
  it('the roll is stable, and about the share of the risk over many rolls', () => {
    const w = world([s, ship(2, 100, 0, 0)]);
    let yes = 0;
    for (let k = 0; k < 2000; k++) {
      w.tick = k * 100; // 3.33 s apart: a new roll window each time
      const a = firesThrough(w, bold, s, w.ships[1]!, P);
      expect(firesThrough(w, bold, s, w.ships[1]!, P)).toBe(a);
      if (a) yes++;
    }
    const share = yes / 2000;
    expect(Math.abs(share - recklessness(bold, s, P))).toBeLessThan(0.05);
  });
  it('a human friend halves the chance', () => {
    const w = world([s, ship(2, 100, 0, 0)]);
    applyCommand(w, { type: 'addCaptain', shipId: 2, name: 'ANNA', manualBoarding: false });
    let bot = 0;
    let human = 0;
    const w2 = world([s, ship(2, 100, 0, 0)]);
    for (let k = 0; k < 2000; k++) {
      w.tick = w2.tick = k * 100;
      if (firesThrough(w2, bold, s, w2.ships[1]!, P)) bot++;
      if (firesThrough(w, bold, s, w.ships[1]!, P)) human++;
    }
    expect(human).toBeLessThan(bot * 0.7);
    expect(hash01(1, 2, 3)).toBeGreaterThanOrEqual(0);
    expect(hash01(1, 2, 3)).toBeLessThan(1);
  });
});

/** A bot (id 2, team 1, heading east, its starboard side faces south) with the enemy (id 1, team 0) 140 m south, and its friend (id 3) between. */
function sandwich(courage: number, sigma: number): World {
  const w = world([ship(1, 0, 0, 0, Math.PI / 2), ship(2, 0, -140, 1, 0), ship(3, 0, -70, 1, Math.PI / 2)]);
  const bot = newBot(2, 1, { rngState: 99 });
  bot.personality.courage = courage;
  bot.personality.aimErrorSigmaDeg = sigma;
  w.bots.push(bot);
  return w;
}

/** Runs with every ship held where it is (anchored), so that the friend stays on the line for the whole test. */
function run(w: World, seconds: number): SimEvent[] {
  const events: SimEvent[] = [];
  const at = w.ships.map((x) => ({ x: x.x, y: x.y, h: x.headingRad }));
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    w.events = [];
    for (const c of thinkBots(w, [])) applyCommand(w, c);
    events.push(...w.events); // the events of the think (the game keeps them too: sim/simulation.ts)
    stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false }, []);
    w.ships.forEach((x, k) => {
      x.x = at[k]!.x;
      x.y = at[k]!.y;
      x.headingRad = at[k]!.h;
      x.speed = 0;
    });
    events.push(...w.events);
  }
  return events;
}

describe('a bot with a friend on its line', () => {
  it('a careful bot holds its fire and logs it; a reckless one fires through far more often (non-vacuity)', () => {
    const careful = run(sandwich(0.2, P.careSigmaGood), 40);
    const reckless = run(sandwich(0.95, P.careSigmaBad), 40);

    const holds = (ev: SimEvent[]): number => ev.filter((e) => e.type === 'holdFire' && !e.through).length;
    const throughs = (ev: SimEvent[]): number => ev.filter((e) => e.type === 'holdFire' && e.through).length;
    const friendHits = (ev: SimEvent[]): number => ev.filter((e) => e.type === 'hit' && e.shipId === 3 && e.byShipId === 2).length;
    expect(holds(careful)).toBeGreaterThan(0);
    expect(throughs(reckless)).toBeGreaterThan(throughs(careful));
    expect(friendHits(careful)).toBeLessThanOrEqual(friendHits(reckless));
    expect(friendHits(careful)).toBeLessThanOrEqual(4); // GN-2: one broadside that goes through is up to four balls, all aimed
  });
});

describe('MP-12b: allied', () => {
  it('your side (team 0) is one side; enemy bots (team 1) are friends only under one flag; pirates never by flag', () => {
    const w = world([]);
    const a = { id: 1, team: 0, nation: 'spain' };
    expect(allied(w, a, { id: 2, team: 0, nation: 'pirates' })).toBe(true);
    expect(allied(w, { id: 3, team: 1, nation: 'england' }, { id: 4, team: 1, nation: 'netherlands' })).toBe(false);
    expect(allied(w, { id: 3, team: 1, nation: 'england' }, { id: 4, team: 1, nation: 'england' })).toBe(true);
    expect(allied(w, { id: 3, team: 1, nation: 'pirates' }, { id: 4, team: 1, nation: 'pirates' })).toBe(false);
  });
});
