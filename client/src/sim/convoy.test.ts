import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { CONVOY, assignConvoys, caravanMarkOf, numberCaravans, stragglerM, canEscort, escortNear, escorteeOf, guardBonus, releaseEscort, releaseEscortsOf, stationPoint, stepConvoys } from './convoy';
import { portsCached } from './port';
import type { BotState, ShipState, World } from './types';
import { ISLANDS, SHIP_CLASSES } from './data';

const traderIds = (w: ReturnType<typeof createArenaWorld>): number[] => w.ships.filter((s) => SHIP_CLASSES[s.shipClass]?.trader).map((s) => s.id);

describe('convoys (Squadrons 1)', () => {
  it('an arena starts with escorts: a free warship near each convoyed trader, on her side and under her flag', () => {
    const w = createArenaWorld(77, 8);
    const escorts = w.bots.filter((b) => b.escortOf !== undefined);
    expect(escorts.length).toBeGreaterThan(0);
    for (const b of escorts) {
      const e = w.ships.find((s) => s.id === b.shipId)!;
      const t = w.ships.find((s) => s.id === b.escortOf)!;
      expect(SHIP_CLASSES[e.shipClass]?.trader).toBeFalsy();
      expect(e.nation).not.toBe('pirates');
      expect(e.team).toBe(t.team);
      if (t.nation !== 'netherlands') expect(e.nation).toBe(t.nation); // E1-3: a Dutch trader hires a foreign guard
      else expect(e.nation).not.toBe('netherlands');
      expect(Math.hypot(e.x - t.x, e.y - t.y)).toBeLessThan(CONVOY.startGapM + 400);
    }
    expect(new Set(escorts.map((b) => b.escortOf)).size).toBe(escorts.length); // one escort per trader
  });

  it('about `share` of the traders are convoyed, no random numbers are used', () => {
    const w = createArenaWorld(5, 8);
    const before = w.rngState;
    const made = assignConvoys(w, ISLANDS, { ...CONVOY, share: 1 });
    expect(w.rngState).toBe(before);
    expect(made.length).toBeLessThanOrEqual(traderIds(w).length);
    const none = assignConvoys(createArenaWorld(5, 8), ISLANDS, { ...CONVOY, share: 0 });
    expect(none).toHaveLength(0);
  });

  it('the pair breaks when the trader is sunk, struck or taken; the escort has its own side again', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    const e = w.ships.find((s) => s.id === bot.shipId)!;
    const t = w.ships.find((s) => s.id === bot.escortOf)!;
    expect(escorteeOf(w, bot)).toBe(t);
    t.struck = { byShipId: 999, seconds: 0, aloneSeconds: 0 };
    expect(escorteeOf(w, bot)).toBeUndefined();
    stepConvoys(w, ISLANDS); // Squadrons 2: the step repairs the links
    expect(bot.escortOf).toBeUndefined();
    expect(e.team).toBe(e.id);
  });

  it('releaseEscortsOf: a new life of the trader ends the convoy', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    releaseEscortsOf(w, bot.escortOf!);
    expect(bot.escortOf).toBeUndefined();
    releaseEscort(w, bot); // harmless twice
  });

  it('stationPoint lies astern of the trader at about stationM', () => {
    const t = { x: 100, y: 100, headingRad: 0 } as never;
    const s = stationPoint(t, 2);
    expect(s.x).toBeLessThan(100);
    expect(Math.hypot(s.x - 100, s.y - 100)).toBeGreaterThan(CONVOY.stationM * 0.9);
    expect(Math.hypot(s.x - 100, s.y - 100)).toBeLessThan(CONVOY.stationM * 1.2);
  });

  it('guardBonus: an enemy close to the trader is worth more to the escort, a far one nothing', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    const t = w.ships.find((s) => s.id === bot.escortOf)!;
    expect(guardBonus(w, bot, { x: t.x + 300, y: t.y })).toBe(CONVOY.guardBonusM);
    expect(guardBonus(w, bot, { x: t.x + CONVOY.guardRangeM + 500, y: t.y })).toBe(0);
    const lone = w.bots.find((b) => b.escortOf === undefined)!;
    expect(guardBonus(w, lone, { x: t.x, y: t.y })).toBe(0);
  });

  it('escortNear: only an escort within stayM counts', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    const e = w.ships.find((s) => s.id === bot.shipId)!;
    const t = w.ships.find((s) => s.id === bot.escortOf)!;
    e.x = t.x + 100;
    e.y = t.y;
    expect(escortNear(w, t.id)).toBe(true);
    e.x = t.x + CONVOY.stayM + 300;
    expect(escortNear(w, t.id)).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
// Squadrons 2: caravans. A small hand-made world: the arena's ships put where the test wants them.
// ---------------------------------------------------------------------------------------------------------------------------------
const PORT = portsCached(ISLANDS).filter((p) => !p.haven)[0]!;

function field(): { w: World; traders: ShipState[]; warships: ShipState[]; bot: (s: ShipState) => BotState } {
  const w = createArenaWorld(77, 14);
  for (const b of w.bots) {
    delete b.escortOf;
    delete b.caravanOf;
    delete b.wait;
    delete b.waitCooldown;
  }
  for (const s of w.ships) {
    s.team = s.id;
    s.nation = 'england';
  }
  const traders = w.ships.filter((s) => SHIP_CLASSES[s.shipClass]?.trader);
  const warships = w.ships.filter((s) => !SHIP_CLASSES[s.shipClass]?.trader);
  // everybody far away in the corners; tests move the ones they need
  w.ships.forEach((s, i) => {
    s.x = 20000 + i * 7000; // far from everything (nobody is in reach of anybody)
    s.y = 30000;
    s.headingRad = 0;
  });
  for (const b of w.bots) b.enemyId = -1;
  return { w, traders, warships, bot: (s) => w.bots.find((b) => b.shipId === s.id)! };
}

const put = (s: ShipState, x: number, y: number): void => {
  s.x = x;
  s.y = y;
};

describe('caravans (Squadrons 2)', () => {
  it('a trader in port waits when a free warship of her flag is in reach; the escort is sent to her', () => {
    const { w, traders, warships, bot } = field();
    const t = traders[0]!;
    const e = warships[0]!;
    put(t, PORT.x, PORT.y);
    put(e, PORT.x + 3000, PORT.y);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeDefined();
    expect(bot(e).escortOf).toBe(t.id);
    expect(e.team).toBe(t.team);
  });

  it('no wait without a free escort: other flag, too far, busy, or too hurt', () => {
    const { w, traders, warships, bot } = field();
    const t = traders[0]!;
    const e = warships[0]!;
    put(t, PORT.x, PORT.y);
    put(e, PORT.x + 2000, PORT.y);
    e.nation = 'spain';
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined();
    e.nation = 'england';
    put(e, PORT.x + CONVOY.matchRangeM + 500, PORT.y);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined();
    put(e, PORT.x + 2000, PORT.y);
    e.hull = 1;
    expect(canEscort(w, e, bot(e))).toBe(false);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined();
  });

  it('the caravan sails when the escort is within meetM; the cooldown stops a second wait', () => {
    const { w, traders, warships, bot } = field();
    const t = traders[0]!;
    const e = warships[0]!;
    put(t, PORT.x, PORT.y);
    put(e, PORT.x + 3000, PORT.y);
    stepConvoys(w, ISLANDS);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeDefined();
    put(e, PORT.x + CONVOY.meetM - 100, PORT.y);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined();
    expect(bot(t).waitCooldown).toBeGreaterThan(0);
    expect(bot(e).escortOf).toBe(t.id);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined(); // still in port waters, but cooling down
  });

  it('after waitS without an escort the trader sails alone', () => {
    const { w, traders, warships, bot } = field();
    const t = traders[0]!;
    put(t, PORT.x, PORT.y);
    put(warships[0]!, PORT.x + 5000, PORT.y);
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeDefined();
    bot(t).wait!.seconds = CONVOY.waitS;
    put(warships[0]!, PORT.x + 9000, PORT.y + 2000); // gone out of reach meanwhile
    delete bot(warships[0]!).escortOf; // ... and no longer her escort
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined();
  });

  it('VIL-8: with an escort on its way she waits longer, up to waitEscortS', () => {
    const { w, traders, warships, bot } = field();
    const t = traders[0]!;
    put(t, PORT.x, PORT.y);
    put(warships[0]!, PORT.x + 5000, PORT.y);
    stepConvoys(w, ISLANDS);
    bot(t).wait!.seconds = CONVOY.waitS;
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeDefined(); // the escort is coming: she stays
    bot(t).wait!.seconds = CONVOY.waitEscortS;
    stepConvoys(w, ISLANDS);
    expect(bot(t).wait).toBeUndefined();
  });

  it('a second trader of the same flag that comes to the port joins the first (the first leads); another flag does not', () => {
    const { w, traders, warships, bot } = field();
    const [a, b, c] = traders as [ShipState, ShipState, ShipState];
    put(a, PORT.x, PORT.y);
    put(warships[0]!, PORT.x + 3000, PORT.y);
    stepConvoys(w, ISLANDS);
    bot(a).wait!.seconds = 30;
    put(b, PORT.x + 100, PORT.y + 50);
    put(c, PORT.x - 100, PORT.y + 50);
    c.nation = 'spain';
    stepConvoys(w, ISLANDS);
    expect(bot(b).caravanOf).toBe(a.id);
    expect(b.team).toBe(a.team);
    expect(bot(c).caravanOf).toBeUndefined();
    expect(bot(a).caravanOf).toBeUndefined();
  });

  it('the leader sunk: the next trader leads, the escorts follow her; no trader left: the escorts are free', () => {
    const { w, traders, warships, bot } = field();
    const [a, b, c] = traders as [ShipState, ShipState, ShipState];
    const e = warships[0]!;
    bot(b).caravanOf = a.id;
    bot(c).caravanOf = a.id;
    bot(e).escortOf = a.id;
    for (const s of [a, b, c, e]) s.team = a.id;
    a.sunk = true;
    stepConvoys(w, ISLANDS);
    const heir = Math.min(b.id, c.id);
    expect(bot(e).escortOf).toBe(heir);
    expect(bot(b).caravanOf === undefined).toBe(b.id === heir);
    expect(bot(c).caravanOf === undefined).toBe(c.id === heir);
    expect(b.team).toBe(heir);
    expect(e.team).toBe(heir);
    // now the rest go too
    const other = heir === b.id ? c : b;
    for (const s of [b, c]) s.sunk = true;
    stepConvoys(w, ISLANDS);
    expect(other.sunk).toBe(true);
    expect(bot(e).escortOf).toBeUndefined();
    expect(e.team).toBe(e.id);
  });

  it('releaseEscortsOf (a new life of the leader) hands the caravan on', () => {
    const { w, traders, warships, bot } = field();
    const [a, b] = traders as [ShipState, ShipState];
    bot(b).caravanOf = a.id;
    bot(warships[0]!).escortOf = a.id;
    for (const s of [a, b, warships[0]!]) s.team = a.id;
    releaseEscortsOf(w, a.id);
    expect(bot(b).caravanOf).toBeUndefined();
    expect(bot(warships[0]!).escortOf).toBe(b.id);
    expect(warships[0]!.team).toBe(b.id);
  });

  it('the voyage ends in a port: the caravan breaks up, and forms again at once when the escort is free', () => {
    const { w, traders, warships, bot } = field();
    const [a, b] = traders as [ShipState, ShipState];
    const e = warships[0]!;
    bot(b).caravanOf = a.id;
    bot(e).escortOf = a.id;
    for (const s of [a, b, e]) s.team = a.id;
    put(a, PORT.x + 100, PORT.y);
    put(b, PORT.x + 200, PORT.y);
    put(e, PORT.x + 150, PORT.y + 100);
    bot(a).tradeTo = { x: PORT.x, y: PORT.y };
    stepConvoys(w, ISLANDS);
    const notes = w.events.filter((x) => x.type === 'convoyNote').map((x) => (x.type === 'convoyNote' ? x.what : ''));
    expect(notes).toEqual(expect.arrayContaining(['end', 'wait', 'join', 'escort', 'depart'])); // ended, waited, regrouped, left again in the same second
    expect(bot(a).waitCooldown).toBeGreaterThan(0);
    expect(bot(b).caravanOf).toBe(a.id);
    expect(bot(e).escortOf).toBe(a.id);
  });

  it('a lone trader that sails on the same way as another joins it; another way does not', () => {
    const { w, traders, bot } = field();
    const [a, b, c] = traders as [ShipState, ShipState, ShipState];
    put(a, 0, 0);
    put(b, 500, 0);
    put(c, 800, 0);
    bot(a).tradeTo = { x: 3000, y: 3000 };
    bot(b).tradeTo = { x: 3100, y: 3050 };
    bot(c).tradeTo = { x: -3000, y: -3000 };
    stepConvoys(w, ISLANDS);
    const joined = [a, b].filter((s) => bot(s).caravanOf !== undefined);
    expect(joined).toHaveLength(1);
    expect(joined[0]!.id).toBe(b.id); // the lower number keeps the lead
    expect(bot(c).caravanOf).toBeUndefined();
    expect(b.team).toBe(a.team);
  });

  it('a sailing trader without an escort is taken under guard by a free warship in sight, not by one far away', () => {
    const { w, traders, warships, bot } = field();
    const t = traders[0]!;
    put(t, 0, 0);
    put(warships[0]!, CONVOY.adoptM + 300, 0);
    stepConvoys(w, ISLANDS);
    expect(bot(warships[0]!).escortOf).toBeUndefined();
    put(warships[0]!, CONVOY.adoptM - 200, 0);
    stepConvoys(w, ISLANDS);
    expect(bot(warships[0]!).escortOf).toBe(t.id);
  });

  it('at most maxEscortShare of the warships escort at one time', () => {
    const { w, traders, warships } = field();
    traders.forEach((t, i) => put(t, i * 3000 - 6000, 0));
    warships.forEach((e, i) => put(e, i * 3000 - 6000, 300));
    for (let k = 0; k < 3; k++) stepConvoys(w, ISLANDS);
    const n = w.bots.filter((b) => b.escortOf !== undefined).length;
    expect(n).toBeLessThanOrEqual(Math.ceil(CONVOY.maxEscortShare * warships.length));
    expect(n).toBeGreaterThan(0);
  });

  it('an escort that has been out of reach of its caravan for giveUpS is free again', () => {
    const { w, traders, warships, bot } = field();
    put(traders[0]!, 0, 0);
    put(warships[0]!, CONVOY.seekM + 3000, 0);
    bot(warships[0]!).escortOf = traders[0]!.id;
    warships[0]!.team = traders[0]!.team;
    for (let k = 0; k <= CONVOY.giveUpS + 1; k++) stepConvoys(w, ISLANDS);
    expect(bot(warships[0]!).escortOf).toBeUndefined();
  });

  it('a follower takes the stop of the leader; stationPoint of a follower is closer and wider than that of an escort', () => {
    const { w, traders, bot } = field();
    const [a, b] = traders as [ShipState, ShipState];
    bot(b).caravanOf = a.id;
    bot(a).tradeTo = { x: 1234, y: 567 };
    stepConvoys(w, ISLANDS);
    expect(bot(b).tradeTo).toEqual({ x: 1234, y: 567 });
    const f = stationPoint(a, 4, CONVOY, true);
    const g = stationPoint(a, 4, CONVOY, false);
    expect(Math.hypot(f.x - a.x, f.y - a.y)).not.toBeCloseTo(Math.hypot(g.x - a.x, g.y - a.y), 0);
  });
});

describe('caravans: no endless loop in port', () => {
  it('two caravans that arrive in one port break up and do not merge again while in port', () => {
    const { w, traders, bot } = field();
    const [a, b] = traders as [ShipState, ShipState];
    put(a, PORT.x + 100, PORT.y);
    put(b, PORT.x + 150, PORT.y);
    bot(a).tradeTo = { x: PORT.x, y: PORT.y };
    bot(b).tradeTo = { x: PORT.x, y: PORT.y };
    bot(b).caravanOf = a.id;
    b.team = a.id;
    a.team = a.id;
    for (let k = 0; k < 5; k++) stepConvoys(w, ISLANDS);
    const ends = w.events.filter((x) => x.type === 'convoyNote' && x.what === 'end').length;
    const merges = w.events.filter((x) => x.type === 'convoyNote' && x.what === 'merge').length;
    expect(ends).toBeLessThanOrEqual(1);
    expect(merges).toBe(0);
  });
});

describe('caravans in Solo (Squadrons 3)', () => {
  it('no arena: a free warship of the enemy side takes a trader under guard and nobody changes his team', () => {
    const { w, traders, warships, bot } = field();
    delete w.arena;
    for (const s of w.ships) s.team = 1; // the enemy side
    const t = traders[0]!;
    const e = warships[0]!;
    put(t, 0, 0);
    put(e, CONVOY.adoptM - 200, 0);
    stepConvoys(w, ISLANDS);
    expect(bot(e).escortOf).toBe(t.id);
    expect(e.team).toBe(1);
    expect(t.team).toBe(1);
    releaseEscort(w, bot(e));
    expect(e.team).toBe(1); // in the arena a released escort gets its own number
  });

  it('no arena: your friends (team 0) are neither escorts nor convoyed traders', () => {
    const { w, traders, warships, bot } = field();
    delete w.arena;
    for (const s of w.ships) s.team = 0;
    put(traders[0]!, 0, 0);
    put(warships[0]!, 300, 0);
    stepConvoys(w, ISLANDS);
    expect(bot(warships[0]!).escortOf).toBeUndefined();
    expect(canEscort(w, warships[0]!, bot(warships[0]!))).toBe(false);
  });
});

describe('caravan numbers (Squadrons 3)', () => {
  it('a new caravan gets the next number on all its ships; a merge keeps the older number; a lone ship has none', () => {
    const { w, traders, warships, bot } = field();
    bot(traders[1]!).caravanOf = traders[0]!.id;
    bot(warships[0]!).escortOf = traders[0]!.id;
    bot(warships[1]!).escortOf = traders[2]!.id;
    numberCaravans(w);
    const no = (s: ShipState): number | undefined => bot(s).caravanNo;
    expect(no(traders[0]!)).toBe(1);
    expect(no(traders[1]!)).toBe(1);
    expect(no(warships[0]!)).toBe(1);
    expect(no(traders[2]!)).toBe(2);
    expect(no(warships[1]!)).toBe(2);
    expect(no(traders[3]!)).toBeUndefined();
    // the caravan of trader 2 joins the first one: the older number stays
    bot(traders[2]!).caravanOf = traders[0]!.id;
    bot(warships[1]!).escortOf = traders[0]!.id;
    numberCaravans(w);
    expect(no(traders[2]!)).toBe(1);
    expect(no(warships[1]!)).toBe(1);
    // the leader is gone: a follower leads, the number stays
    delete bot(traders[1]!).caravanOf;
    for (const b of w.bots) if (b.caravanOf === traders[0]!.id) b.caravanOf = traders[1]!.id;
    for (const b of w.bots) if (b.escortOf === traders[0]!.id) b.escortOf = traders[1]!.id;
    numberCaravans(w);
    expect(no(traders[1]!)).toBe(1);
    // all links cut: the numbers go
    for (const b of w.bots) {
      delete b.caravanOf;
      delete b.escortOf;
    }
    numberCaravans(w);
    expect(w.bots.every((b) => b.caravanNo === undefined)).toBe(true);
    // the next new caravan does not reuse a number
    bot(warships[0]!).escortOf = traders[0]!.id;
    numberCaravans(w);
    expect(no(traders[0]!)).toBe(3);
  });

  it('caravanMarkOf: the number, "?" while waiting in port, nothing for a lone or a sunk ship', () => {
    const { w, traders, warships, bot } = field();
    bot(warships[0]!).escortOf = traders[0]!.id;
    numberCaravans(w);
    expect(caravanMarkOf(w, traders[0]!.id)).toEqual({ no: 1 });
    bot(traders[0]!).wait = { seconds: 5 };
    expect(caravanMarkOf(w, traders[0]!.id)).toEqual({ wait: true });
    expect(caravanMarkOf(w, traders[3]!.id)).toBeNull();
    bot(traders[0]!).wait = undefined;
    delete bot(traders[0]!).wait;
    traders[0]!.sunk = true;
    expect(caravanMarkOf(w, traders[0]!.id)).toBeNull();
  });
});

describe('caravan cohesion (Squadrons 3c)', () => {
  it('stragglerM: the farthest escort or follower within awaitM; one far beyond it, or in port, is not waited for', () => {
    const { w, traders, warships, bot } = field();
    const l = traders[0]!;
    put(l, 0, 0);
    bot(warships[0]!).escortOf = l.id;
    bot(traders[1]!).caravanOf = l.id;
    put(warships[0]!, 900, 0);
    put(traders[1]!, 0, 300);
    expect(stragglerM(w, l.id)).toBe(900);
    put(warships[0]!, CONVOY.awaitM + 500, 0);
    expect(stragglerM(w, l.id)).toBe(300);
    expect(stragglerM(w, traders[3]!.id)).toBe(0);
  });

  it('a follower that stays beyond awaitM for giveUpS falls out of the caravan', () => {
    const { w, traders, bot } = field();
    const l = traders[0]!;
    put(l, 0, 0);
    bot(traders[1]!).caravanOf = l.id;
    put(traders[1]!, CONVOY.awaitM + 1000, 0);
    for (let i = 0; i < CONVOY.giveUpS + 2; i++) stepConvoys(w, ISLANDS);
    expect(bot(traders[1]!).caravanOf).toBeUndefined();
  });
});
