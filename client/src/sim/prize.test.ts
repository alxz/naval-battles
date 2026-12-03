// M4-3 (D94): prizes.
import { describe, expect, it } from 'vitest';
import { newBot, thinkBot } from './bot';
import { applyCommand } from './commands';
import { canBoard } from './boarding';
import { PRIZE, SHIP_CLASSES } from './data';
import { applyPrizeChoice, prizeChoiceFor, prizeCrewFor, prizeValue, stepPrizes } from './prize';
import { PORTS } from './port';
import type { ShipState, World } from './types';

const Y = 3500;

function emptyWorld(ships: ShipState[]): World {
  return { tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}

function shipOf(id: number, shipClass: string, x = 0, y = Y): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false,
  };
}

function world2(a: string, b: string): World {
  const w = emptyWorld([shipOf(1, a), shipOf(2, b, 0, Y + 30)]);
  w.ships[0]!.nation = 'pirates';
  w.ships[1]!.nation = 'spain';
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  return w;
}

describe('M4-3 prizes', () => {
  it('prize crew: half the sailing crew, at least crewMin; value share', () => {
    expect(prizeCrewFor('fluyt')).toBe(Math.max(PRIZE.crewMin, Math.round(SHIP_CLASSES['fluyt']!.sailCrew * PRIZE.crewShare)));
    expect(prizeValue('frigate')).toBe(Math.round(SHIP_CLASSES['frigate']!.valueGold! * PRIZE.valueShare));
  });
  it('the bot rule: prize with men to spare; a nation warship short of men releases a trader; else scuttle; the player ship is always lost', () => {
    const w = world2('sloop', 'fluyt');
    expect(prizeChoiceFor(w, w.ships[0]!, w.ships[1]!)).toBe('prize');
    w.ships[0]!.crew = SHIP_CLASSES['sloop']!.sailCrew + 2;
    expect(prizeChoiceFor(w, w.ships[0]!, w.ships[1]!)).toBe('sink');
    w.ships[0]!.nation = 'england';
    expect(prizeChoiceFor(w, w.ships[0]!, w.ships[1]!)).toBe('release');
    w.bots = w.bots.filter((b) => b.shipId !== 2); // ship 2 is the player's
    expect(prizeChoiceFor(w, w.ships[0]!, w.ships[1]!)).toBe('sink');
  });
  it('a prize takes the captor flag and team, a prize crew, and sails for a port; it gives no orders to fight', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    expect(applyPrizeChoice(w, sloop, fluyt, 'prize')).toBe(true);
    expect(fluyt.nation).toBe('pirates');
    expect(fluyt.team).toBe(sloop.team);
    expect(fluyt.crew).toBe(prizeCrewFor('fluyt'));
    expect(fluyt.prizeOf).toMatchObject({ captorId: 1, team: 2, nation: 'spain' });
    const bot = w.bots.find((b) => b.shipId === 2)!;
    w.tick = 0;
    for (let t = 0; t < 10; t++) {
      w.tick = t;
      for (const c of thinkBot(w, bot, [])) expect(c.type).not.toBe('fire');
    }
    expect(bot.mode).toBe('port');
  });
  it('a prize in a port safe water is sold: the captor gets the value; too slow, it is lost', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    sloop.gold = 0;
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.x = PORTS[0]!.x;
    fluyt.y = PORTS[0]!.y;
    stepPrizes(w, 1);
    expect(sloop.gold).toBe(prizeValue('fluyt'));
    expect(fluyt.prizeOf).toBeUndefined();
    expect(w.events.some((e) => e.type === 'prizeSold' && e.shipId === 2)).toBe(true);
    const v = world2('sloop', 'fluyt');
    applyPrizeChoice(v, v.ships[0]!, v.ships[1]!, 'prize');
    stepPrizes(v, PRIZE.seconds + 1);
    expect(v.events.some((e) => e.type === 'prizeLost' && e.shipId === 2)).toBe(true);
  });
  it('nobody boards a ship of its own team: the captor never boards its own prize', () => {
    const w = world2('sloop', 'fluyt');
    applyPrizeChoice(w, w.ships[0]!, w.ships[1]!, 'prize');
    expect(canBoard(w, w.ships[0]!, w.ships[1]!)).toBe(false);
  });
  it('sink scuttles; release lets it go and the captor leaves it alone; take moves the player (M4-4)', () => {
    const w = world2('sloop', 'fluyt');
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: 2, choice: 'sink' });
    expect(w.ships[1]!.sunk).toBe(true);
    const r = world2('sloop', 'fluyt');
    applyPrizeChoice(r, r.ships[0]!, r.ships[1]!, 'release');
    expect(r.ships[1]!.sunk).toBe(false);
    expect(r.bots.find((b) => b.shipId === 1)!.ignore?.enemyId).toBe(2);
    expect(applyPrizeChoice(r, r.ships[0]!, r.ships[1]!, 'take')).toBe(true); // M4-4: the captor moves to the prize (see playerBoarding.test.ts)
  });
  it('M4-4b: a sold prize starts a new life under the port owner (Solo); in the arena it is left to the arena', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.x = PORTS[0]!.x;
    fluyt.y = PORTS[0]!.y;
    stepPrizes(w, 1);
    expect(fluyt.nation).toBe(PORTS[0]!.owner ?? 'netherlands');
    expect(fluyt.team).toBe(1);
    expect(fluyt.crew).toBe(SHIP_CLASSES['fluyt']!.crew);
    expect(fluyt.hull).toBe(SHIP_CLASSES['fluyt']!.hullPoints);
    expect(fluyt.gold).toBeUndefined();
    expect(w.bots.find((b) => b.shipId === 2)!.mode).toBe('trade');
    const a = world2('sloop', 'fluyt');
    a.arena = { taken: [] } as unknown as World['arena'];
    applyPrizeChoice(a, a.ships[0]!, a.ships[1]!, 'prize');
    a.ships[1]!.x = PORTS[0]!.x;
    a.ships[1]!.y = PORTS[0]!.y;
    stepPrizes(a, 1);
    expect(a.ships[1]!.nation).toBe('pirates');
  });
  it('M4-4b: taking a prize sells the old ship for half its value', () => {
    const w = world2('sloop', 'fluyt');
    w.ships[0]!.gold = 10;
    applyPrizeChoice(w, w.ships[0]!, w.ships[1]!, 'take');
    expect(w.ships[0]!.gold).toBe(10 + prizeValue('sloop'));
    expect(w.events.some((e) => e.type === 'oldShipSold' && e.gold === prizeValue('sloop'))).toBe(true);
  });
});
