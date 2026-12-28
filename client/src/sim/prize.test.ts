// M4-3 (D94): prizes.
import { ABANDONED } from './causes';
import { describe, expect, it } from 'vitest';
import { newBot, thinkBot } from './bot';
import { applyCommand } from './commands';
import { canBoard } from './boarding';
import { PRIZE, SHIP_CLASSES } from './data';
import { applyPrizeChoice, auctionHeading, notePrizeHits, oldShipPlan, prizeChoiceFor, prizeBounty, prizeCrewFor, prizeSaleGold, prizeValue, stepPrizes } from './prize';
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

/** M4-12: a prize in port water is first auctioned: run the whole bidding. */
function sell(w: World): void {
  for (let i = 0; i < PRIZE.auctionArriveSeconds + PRIZE.auctionSeconds + 2; i++) stepPrizes(w, 1);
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
    sell(w);
    expect(sloop.gold).toBe(prizeValue('fluyt'));
    expect(fluyt.prizeOf).toBeUndefined();
    expect(w.events.some((e) => e.type === 'prizeSold' && e.shipId === 2)).toBe(true);
    const v = world2('sloop', 'fluyt');
    applyPrizeChoice(v, v.ships[0]!, v.ships[1]!, 'prize');
    stepPrizes(v, PRIZE.seconds + 1);
    expect(v.events.some((e) => e.type === 'prizeLost' && e.shipId === 2)).toBe(true);
  });
  it('M4g-2: the voyage clock stops while the prize comes nearer to a port; it runs while it makes no way', () => {
    const v = world2('sloop', 'fluyt');
    applyPrizeChoice(v, v.ships[0]!, v.ships[1]!, 'prize');
    const f = v.ships[1]!;
    f.x = PORTS[0]!.x + 3000;
    f.y = PORTS[0]!.y;
    stepPrizes(v, 10); // the first look: the clock runs
    expect(f.prizeOf!.seconds).toBe(10);
    f.x -= 20;
    stepPrizes(v, 10); // nearer: no time
    expect(f.prizeOf!.seconds).toBe(10);
    stepPrizes(v, 10); // no way made
    expect(f.prizeOf!.seconds).toBe(20);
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
    sloop.gold = 0; // (his purse is known: its dice would come before the buyer's)
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.x = PORTS[0]!.x;
    fluyt.y = PORTS[0]!.y;
    sell(w);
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
    sell(a);
    expect(a.ships[1]!.nation).toBe('pirates');
  });
  it('M4-7: a sold prize shows the port flag everywhere: contacts forget the pirate flag, no black sails', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    w.bots.find((b) => b.shipId === 2)!.renegade = true;
    w.sight = [{ shipId: 1, contacts: [{ id: 2, level: 3, levelNow: 3, visible: true, x: 0, y: 0, nation: 'pirates', seenTick: 0, firstTick: 0 }] }];
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.x = PORTS[0]!.x;
    fluyt.y = PORTS[0]!.y;
    sell(w);
    expect(w.bots.find((b) => b.shipId === 2)!.renegade).toBeUndefined();
    expect(w.sight[0]!.contacts[0]!.nation).toBe(fluyt.nation);
    expect(fluyt.nation).not.toBe('pirates');
  });
  it('M4-7: shelling your own prize: two hits in 10 s are free, each further one cuts the price by 10%', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    const hit = (): void => {
      w.events = [{ type: 'hit', shipId: 2, byShipId: 1, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 1, sailsLost: 0, crewLost: 0 }];
      notePrizeHits(w);
    };
    hit();
    hit();
    expect(fluyt.prizeOf!.shelled ?? 0).toBe(0);
    hit();
    hit();
    expect(fluyt.prizeOf!.shelled).toBe(2);
    expect(prizeSaleGold(fluyt.prizeOf!)).toBe(Math.round(fluyt.prizeOf!.valueGold * 0.8));
    fluyt.prizeOf!.seconds += 30; // later hits count again from the free ones
    hit();
    expect(fluyt.prizeOf!.shelled).toBe(2);
    // an enemy's hit does not count
    w.events = [{ type: 'hit', shipId: 2, byShipId: 3, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 1, sailsLost: 0, crewLost: 0 }];
    w.ships.push(shipOf(3, 'sloop'));
    notePrizeHits(w);
    expect(fluyt.prizeOf!.shelled).toBe(2);
  });
  it('M4-7: sinking a beaten ship still pays: 5% of its value and 1% of its crew (at least one man)', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    sloop.crew = (SHIP_CLASSES['sloop']!.crew ?? 10) - 3;
    const before = (sloop.gold = 0);
    applyPrizeChoice(w, sloop, fluyt, 'sink');
    const ev = w.events.find((e) => e.type === 'salvage');
    expect(ev).toBeDefined();
    expect(sloop.gold).toBe(before + Math.round(SHIP_CLASSES['fluyt']!.valueGold! * PRIZE.salvageGoldShare));
    expect(sloop.crew).toBe((SHIP_CLASSES['sloop']!.crew ?? 10) - 2);
  });
  it('M4e-5b: taking a prize with men enough sends the old ship to port as a prize; the gold comes when it is sold', () => {
    const w = world2('sloop', 'fluyt');
    const me = w.ships[0]!;
    me.gold = 10;
    me.crew = 40; // fluyt sail crew 10 + a sloop prize crew 10 = 20 needed
    expect(oldShipPlan(me, w.ships[1]!).send).toBe(true);
    applyPrizeChoice(w, me, w.ships[1]!, 'take');
    const old = w.ships[1]!;
    expect(me.gold).toBe(10);
    expect(old.sunk).toBe(false);
    expect(old.shipClass).toBe('sloop');
    expect(old.prizeOf?.captorId).toBe(1);
    expect(old.prizeOf?.valueGold).toBe(prizeValue('sloop'));
    expect(old.team).toBe(me.team);
    expect(old.crew).toBeGreaterThanOrEqual(prizeCrewFor('sloop'));
    expect(me.crew! + old.crew!).toBe(40);
    expect(w.bots.find((b) => b.shipId === 2)?.mode).toBe('port');
    expect(w.events.some((e) => e.type === 'oldShipSent' && e.gold === prizeValue('sloop'))).toBe(true);
    old.x = PORTS[0]!.x;
    old.y = PORTS[0]!.y;
    sell(w);
    expect(me.gold).toBe(10 + prizeValue('sloop'));
  });
  it('M4e-5b: with too few men the old ship is scuttled, nobody sank it, no gold', () => {
    const w = world2('sloop', 'frigate');
    const me = w.ships[0]!;
    me.gold = 10;
    me.crew = 19; // the frigate needs 30 to sail
    expect(oldShipPlan(me, w.ships[1]!).send).toBe(false);
    applyPrizeChoice(w, me, w.ships[1]!, 'take');
    expect(me.crew).toBe(19);
    expect(me.gold).toBe(10);
    expect(w.ships[1]!.sunk).toBe(true);
    expect(w.events.some((e) => e.type === 'oldShipScuttled')).toBe(true);
    expect(w.events.some((e) => e.type === 'sunk' && e.byShipId === ABANDONED)).toBe(true);
  });
});

describe('M4-12 the auction', () => {
  it('M4d-8 (A4): the voyage clock stops in port water, so a prize waiting for the bidding is never lost; the ship stops dead', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.prizeOf!.seconds = PRIZE.seconds - 1;
    fluyt.x = PORTS[0]!.x + 200;
    fluyt.y = PORTS[0]!.y;
    fluyt.speed = 3;
    for (let i = 0; i < 10; i++) stepPrizes(w, 1);
    expect(w.events.some((e) => e.type === 'prizeLost')).toBe(false);
    fluyt.x = PORTS[0]!.x;
    stepPrizes(w, 1);
    expect(fluyt.speed).toBe(0);
    expect(Math.abs(fluyt.headingRad)).toBeLessThanOrEqual(Math.PI);
  });
  it('a prize far from the centre circle waits for the bidding: it must reach the centre (or sit a minute in the harbour)', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.x = PORTS[0]!.x + 200;
    fluyt.y = PORTS[0]!.y;
    for (let i = 0; i < PRIZE.auctionArriveSeconds - 5; i++) stepPrizes(w, 1);
    expect(w.events.some((e) => e.type === 'auction')).toBe(false);
    fluyt.x = PORTS[0]!.x + PRIZE.auctionCentreM - 1; // now at the centre circle
    stepPrizes(w, 1);
    expect(w.events.some((e) => e.type === 'auction')).toBe(true);
  });
  it('the bidding starts once in port water, the ship waits, the sale comes after auctionSeconds', () => {
    const w = world2('sloop', 'fluyt');
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    sloop.gold = 0;
    applyPrizeChoice(w, sloop, fluyt, 'prize');
    fluyt.x = PORTS[0]!.x;
    fluyt.y = PORTS[0]!.y;
    stepPrizes(w, 1);
    stepPrizes(w, 1);
    expect(w.events.filter((e) => e.type === 'auction')).toHaveLength(1);
    expect(w.events.some((e) => e.type === 'prizeSold')).toBe(false);
    expect(sloop.gold).toBe(0);
    expect(fluyt.sailLevel).toBe(0);
    for (let i = 0; i < PRIZE.auctionSeconds; i++) stepPrizes(w, 1);
    expect(w.events.some((e) => e.type === 'prizeSold')).toBe(true);
    expect(sloop.gold).toBe(prizeValue('fluyt'));
  });
  it('the ship rests, turns clockwise three times and back, then rests', () => {
    const base = 1;
    expect(auctionHeading(base, 0)).toBeCloseTo(base);
    expect(auctionHeading(base, PRIZE.auctionSettleSeconds + PRIZE.auctionTurnSeconds)).toBeCloseTo(base + 2 * Math.PI * PRIZE.auctionTurns);
    expect(auctionHeading(base, PRIZE.auctionSettleSeconds + 2 * PRIZE.auctionTurnSeconds)).toBeCloseTo(base);
    expect(auctionHeading(base, 100)).toBeCloseTo(base);
    expect(auctionHeading(base, PRIZE.auctionSettleSeconds + 1)).toBeGreaterThan(base); // clockwise = growing heading
  });
});

describe('M4c-3: men are whole numbers (your test 7 Dec)', () => {
  it('a crew of 38.6 counts as 38 in the plunder options, and what goes over plus what stays is exactly that', async () => {
    const { createWorld } = await import('./world');
    const { prizeOptions, oldShipPlan, prizeCrewFor } = await import('./prize');
    const w = createWorld(3, 2);
    const me = w.ships[0]!;
    const other = w.ships[1]!;
    me.crew = 38.6;
    const opts = prizeOptions(me, other);
    for (const o of opts) expect(Number.isInteger(o.crewAfter)).toBe(true);
    expect(opts.find((o) => o.choice === 'sink')?.crewAfter).toBe(38);
    expect(opts.find((o) => o.choice === 'prize')?.crewAfter).toBe(38 - prizeCrewFor(other.shipClass));
    const plan = oldShipPlan(me, other);
    expect(Number.isInteger(plan.menOver)).toBe(true);
  });
});

describe('M4c-9 (D101): the bounty on a black-flag prize', () => {
  it('a prize that was a pirate brings bountyShare of its value more in a port of a nation; none in a haven or an ownerless port, none for others', () => {
    expect(prizeBounty({ valueGold: 1000, nation: 'pirates' }, 'spain')).toBe(500);
    expect(prizeBounty({ valueGold: 1000, nation: 'pirates' }, 'pirates')).toBe(0);
    expect(prizeBounty({ valueGold: 1000, nation: 'pirates' }, null)).toBe(0);
    expect(prizeBounty({ valueGold: 1000, nation: 'england' }, 'spain')).toBe(0);
    expect(prizeBounty({ valueGold: 1000 }, 'spain')).toBe(0);
  });
});
