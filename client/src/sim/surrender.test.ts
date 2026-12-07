// M4-1 (D92): striking the colours.
import { describe, expect, it } from 'vitest';
import { newBot, thinkBot } from './bot';
import { applyCommand } from './commands';
import { SHIP_CLASSES, SURRENDER } from './data';
import { PORTS } from './port';
import { canStrike, checkSurrender, stepStruck, strike, strikeIfHopeless, surrenderBase, surrenderChance } from './surrender';
import type { ShipState, World } from './types';

const X = 0;
const Y = 3500; // open sea far from every port's safe water

function emptyWorld(ships: ShipState[], rngState = 7): World {
  return { tick: 0, rngState, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}

function shipOf(id: number, shipClass: string, x = X, y = Y): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 1, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false,
  };
}

const calm = { crew: 1, hull: 1, trader: false, blackFlag: false, odds: 1, afraid: false, boarded: false };

describe('M4-1 surrender: the chance', () => {
  it('the base curve is 0 above 40% crew, 1 at 20% and below, rising between', () => {
    expect(surrenderBase(0.6)).toBe(0);
    expect(surrenderBase(0.4)).toBe(0);
    expect(surrenderBase(0.2)).toBe(1);
    expect(surrenderBase(0.05)).toBe(1);
    expect(surrenderBase(0.3)).toBeCloseTo(0.5 ** SURRENDER.exponent);
  });
  it('a full crew never strikes for its losses, whatever the factors', () => {
    expect(surrenderChance({ ...calm, trader: true, blackFlag: true, odds: 0.1, afraid: true, boarded: true, hull: 0.1 })).toBe(0);
  });
  it('factors: a trader, the black flag, poor odds, fear, boarding raise it; a sound hull lowers it; capped at 1', () => {
    const base = surrenderChance({ ...calm, crew: 0.3, hull: 0.5 });
    expect(base).toBeCloseTo(surrenderBase(0.3));
    expect(surrenderChance({ ...calm, crew: 0.3, hull: 0.5, trader: true })).toBeCloseTo(base * SURRENDER.traderFactor);
    expect(surrenderChance({ ...calm, crew: 0.3, hull: 0.5, blackFlag: true })).toBeCloseTo(base * SURRENDER.blackFlagFactor);
    expect(surrenderChance({ ...calm, crew: 0.3, hull: 0.5, odds: 0.3 })).toBeCloseTo(base * SURRENDER.poorOddsFactor);
    expect(surrenderChance({ ...calm, crew: 0.3, hull: 0.5, afraid: true })).toBeCloseTo(base * SURRENDER.fearFactor);
    expect(surrenderChance({ ...calm, crew: 0.3, hull: 0.5, boarded: true })).toBeCloseTo(base * SURRENDER.boardedFactor);
    expect(surrenderChance({ ...calm, crew: 0.3, hull: 0.9 })).toBeCloseTo(base * SURRENDER.soundHullFactor);
    expect(surrenderChance({ ...calm, crew: 0.1, trader: true, blackFlag: true })).toBe(1);
  });
});

describe('M4-1 surrender: in the world', () => {
  it('only a bot strikes; the player (no bot) never does', () => {
    const w = emptyWorld([shipOf(1, 'sloop'), shipOf(2, 'fluyt', X + 200)]);
    expect(canStrike(w, w.ships[1]!)).toBe(false);
    w.bots.push(newBot(2, 1, w));
    expect(canStrike(w, w.ships[1]!)).toBe(true);
  });
  it('no ship strikes in a port safe water', () => {
    const port = PORTS[0]!;
    const w = emptyWorld([shipOf(1, 'sloop'), shipOf(2, 'fluyt', port.x, port.y)]); // at an anchorage
    w.bots.push(newBot(2, 1, w));
    expect(canStrike(w, w.ships[1]!)).toBe(false);
  });
  it('a crew down to 15% after a hit strikes (chance 1) with an event; a full crew does not', () => {
    const w = emptyWorld([shipOf(1, 'sloop'), shipOf(2, 'fluyt', X + 200)]);
    w.bots.push(newBot(2, 1, w));
    expect(checkSurrender(w, w.ships[1]!, 1, 'hit')).toBe(false);
    w.ships[1]!.crew = Math.floor(SHIP_CLASSES['fluyt']!.crew * 0.15);
    expect(checkSurrender(w, w.ships[1]!, 1, 'hit')).toBe(true);
    expect(w.ships[1]!.struck?.byShipId).toBe(1);
    expect(w.ships[1]!.sailLevel).toBe(0);
    expect(w.events.some((e) => e.type === 'struck' && e.shipId === 2 && e.reason === 'hit')).toBe(true);
  });
  it('a struck ship fires no more and its bot gives no orders', () => {
    const w = emptyWorld([shipOf(1, 'sloop'), shipOf(2, 'brigantine', X + 200)]);
    const bot = newBot(2, 1, w);
    w.bots.push(bot);
    strike(w, w.ships[1]!, 1, 'hit', 1);
    applyCommand(w, { type: 'fire', shipId: 2, side: 'port' });
    expect(w.pendingShots).toHaveLength(0);
    for (let t = 0; t < 6; t++) {
      w.tick = t;
      expect(thinkBot(w, bot, [])).toEqual([]);
    }
  });
  it('the sails stay down while struck; left alone for rehoistSeconds it hoists its colours again', () => {
    const w = emptyWorld([shipOf(1, 'sloop', X + 5000), shipOf(2, 'fluyt', X + 200)]);
    w.bots.push(newBot(2, 1, w));
    strike(w, w.ships[1]!, 1, 'hit', 1);
    w.ships[1]!.sailLevel = 1;
    stepStruck(w, 1);
    expect(w.ships[1]!.sailLevel).toBe(0);
    for (let s = 0; s < SURRENDER.rehoistSeconds; s++) stepStruck(w, 1);
    expect(w.ships[1]!.struck).toBeUndefined();
    expect(w.events.some((e) => e.type === 'rehoisted' && e.shipId === 2)).toBe(true);
  });
  it('the captor close by keeps it struck', () => {
    const w = emptyWorld([shipOf(1, 'sloop', X + 100), shipOf(2, 'fluyt')]);
    w.bots.push(newBot(2, 1, w));
    strike(w, w.ships[1]!, 1, 'hit', 1);
    for (let s = 0; s < SURRENDER.rehoistSeconds * 2; s++) stepStruck(w, 1);
    expect(w.ships[1]!.struck).toBeDefined();
  });
  it('M4c-2: a captor that has struck itself does not keep the other ship struck (two ships that struck to each other)', () => {
    const w = emptyWorld([shipOf(1, 'sloop', X + 100), shipOf(2, 'sloop')]);
    strike(w, w.ships[0]!, 2, 'hit', 1);
    strike(w, w.ships[1]!, 1, 'hit', 1);
    for (let s = 0; s < SURRENDER.rehoistSeconds + 2; s++) stepStruck(w, 1);
    expect(w.ships[0]!.struck).toBeUndefined(); // the first to wait out the time is free; the other then has a free captor close by
  });
  it('the hopeless trader: afraid, outmatched, a black flag close by: it may strike with a full crew; never to a nation flag', () => {
    let struck = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const w = emptyWorld([shipOf(1, 'frigate', X + 150), shipOf(2, 'fluyt')], seed);
      w.ships[0]!.nation = 'pirates';
      const bot = newBot(2, 1, w);
      bot.personality.courage = 0.1;
      bot.fear = 1;
      w.bots.push(bot);
      if (strikeIfHopeless(w, w.ships[1]!, w.ships[0]!, 150)) struck++;
      const n = emptyWorld([shipOf(1, 'frigate', X + 150), shipOf(2, 'fluyt')], seed);
      n.ships[0]!.nation = 'spain';
      const nb = newBot(2, 1, n);
      nb.personality.courage = 0.1;
      nb.fear = 1;
      n.bots.push(nb);
      expect(strikeIfHopeless(n, n.ships[1]!, n.ships[0]!, 150)).toBe(false);
    }
    expect(struck / 200).toBeGreaterThan(SURRENDER.hopelessChance - 0.12);
    expect(struck / 200).toBeLessThan(SURRENDER.hopelessChance + 0.12);
  });
  it('the hopeless trader holds on beyond hopelessRangeM, or with no fear', () => {
    const w = emptyWorld([shipOf(1, 'frigate', X + 150), shipOf(2, 'fluyt')]);
    w.ships[0]!.nation = 'pirates';
    const bot = newBot(2, 1, w);
    bot.personality.courage = 0.5;
    w.bots.push(bot);
    for (let i = 0; i < 50; i++) expect(strikeIfHopeless(w, w.ships[1]!, w.ships[0]!, 150)).toBe(false);
    bot.fear = 2;
    for (let i = 0; i < 50; i++) expect(strikeIfHopeless(w, w.ships[1]!, w.ships[0]!, SURRENDER.hopelessRangeM + 1)).toBe(false);
  });
});

describe('M4-9 class factor', () => {
  it('a caravel strikes less often than a fluyt in the same situation', () => {
    const sit = { crew: 0.37, hull: 0.5, trader: true, blackFlag: false, odds: 0.8, afraid: false, boarded: false };
    const fluyt = surrenderChance({ ...sit, shipClass: 'fluyt' });
    const caravel = surrenderChance({ ...sit, shipClass: 'caravel' });
    expect(caravel).toBeLessThan(fluyt);
    expect(caravel).toBeCloseTo(Math.min(1, fluyt * 0.35), 5);
  });
});
