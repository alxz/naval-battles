// LS-1 (D110): finds at sea: born near a captain out of sight, seen by lookouts, taken by a ship alongside, sought by bots.
import { describe, expect, it } from 'vitest';
import { SEA_EVENTS, canTakeNow, findToSeek, makeHappening, placeFor, roomFor, seeRangeM, stepHappenings } from './happenings';
import { crewCap, ISLANDS } from './data';
import { distanceToLand } from './land';
import { createWorld } from './world';
import type { Happening, SeaEventParams, World } from './types';

function world(): World {
  const w = createWorld(4242);
  w.events = [];
  return w;
}

function put(w: World, h: Happening): Happening {
  (w.happenings ??= []).push(h);
  return h;
}

describe('LS-1: finds at sea', () => {
  it('a new flotsam lies in open water, between nearMin and nearMax from the anchor, out of every lookout', () => {
    const w = world();
    const me = w.ships[0]!;
    for (const s of w.ships.slice(1)) s.sunk = true;
    let found = 0;
    for (let i = 0; i < 20; i++) {
      const at = placeFor(w, 'flotsam', me);
      if (!at) continue;
      found++;
      const d = Math.hypot(at.x - me.x, at.y - me.y);
      expect(d).toBeGreaterThanOrEqual(SEA_EVENTS.nearMinM - 1);
      expect(d).toBeLessThanOrEqual(SEA_EVENTS.nearMaxM + 1);
      expect(distanceToLand(at.x, at.y, ISLANDS).distance).toBeGreaterThanOrEqual(SEA_EVENTS.kinds.flotsam.minLandM);
      // ahead of the bow, within aheadDeg
      const off = Math.atan2(at.y - me.y, at.x - me.x) - me.headingRad;
      expect((Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * 180) / Math.PI).toBeLessThanOrEqual(SEA_EVENTS.aheadDeg + 0.01);
    }
    expect(found).toBeGreaterThan(0);
  });

  it('castaways are placed just off a beach (40-90 m from land)', () => {
    const w = world();
    for (const s of w.ships.slice(1)) s.sunk = true;
    let found = 0;
    // try from several anchors round the sea (the anchor must have a small island within reach)
    for (let x = -8000; x <= 8000 && found < 3; x += 1000) {
      for (let y = -3000; y <= 2500 && found < 3; y += 1000) {
        const at = placeFor(w, 'castaways', { x, y });
        if (!at) continue;
        found++;
        const land = distanceToLand(at.x, at.y, ISLANDS).distance;
        expect(land).toBeGreaterThanOrEqual(40);
        expect(land).toBeLessThanOrEqual(90);
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it('the same seed gives the same finds (own dice)', () => {
    const a = world();
    const b = world();
    const ha = makeHappening(a, 'castaways', { x: 0, y: 0 });
    const hb = makeHappening(b, 'castaways', { x: 0, y: 0 });
    expect(ha).toEqual(hb);
    expect(a.rngState).toBe(b.rngState); // the world's own dice untouched
  });

  it('a lookout sees a find within its range (masts x fog), and only once', () => {
    const w = world();
    const me = w.ships[0]!;
    const h = put(w, makeHappening(w, 'flotsam', { x: me.x + 200, y: me.y }));
    expect(seeRangeM(w, me, h)).toBeGreaterThan(200);
    w.tick = SEA_EVENTS.everyTicks * 10;
    stepHappenings(w);
    expect(h.seenBy).toContain(me.id);
    const seen = w.events.filter((e) => e.type === 'happeningSeen' && e.shipId === me.id).length;
    expect(seen).toBe(1);
    w.events = [];
    stepHappenings(w);
    expect(w.events.filter((e) => e.type === 'happeningSeen' && e.shipId === me.id).length).toBe(0);
  });

  it('flotsam is taken only alongside and slowly: gold, and a cask of powder if there is room', () => {
    const w = world();
    const me = w.ships[0]!;
    me.gold = 0;
    me.ammoLeft = { chain: 2, grape: 6 };
    const h = put(w, { ...makeHappening(w, 'flotsam', { x: me.x + 10, y: me.y }), gold: 50, item: 'chain' });
    me.speed = 8;
    expect(canTakeNow(me, h)).toBe(false); // too fast
    me.speed = 2;
    expect(canTakeNow(me, h)).toBe(true);
    stepHappenings(w);
    expect(me.gold).toBe(50);
    expect(me.ammoLeft.chain).toBe(3);
    expect(w.happenings).toHaveLength(0);
    const e = w.events.find((x) => x.type === 'happeningTaken');
    expect(e && e.type === 'happeningTaken' && e.item).toBe('chain');
  });

  it('castaways join up to the full crew plus the surplus; old hands raise the veterancy', () => {
    const w = world();
    const me = w.ships[0]!;
    me.speed = 0;
    me.crew = crewCap(me.shipClass) - 2; // room for 2 only
    me.veterancy = 0;
    put(w, { ...makeHappening(w, 'castaways', { x: me.x + 20, y: me.y }), men: 6, vets: 1 });
    stepHappenings(w);
    expect(me.crew).toBe(crewCap(me.shipClass));
    expect(roomFor(me)).toBe(0);
    expect(me.veterancy).toBeCloseTo(SEA_EVENTS.vetGain);
  });

  it('a full ship cannot take castaways (they wait for another)', () => {
    const w = world();
    const me = w.ships[0]!;
    me.speed = 0;
    me.crew = crewCap(me.shipClass);
    const h = put(w, { ...makeHappening(w, 'castaways', { x: me.x + 20, y: me.y }), men: 4 });
    expect(canTakeNow(me, h)).toBe(false);
  });

  it('a letter in a bottle tells of the nearest other find (the reader has "seen" it), else old coins', () => {
    const w = world();
    const me = w.ships[0]!;
    me.speed = 0;
    me.gold = 0;
    const far = put(w, makeHappening(w, 'castaways', { x: me.x + 3000, y: me.y }));
    put(w, { ...makeHappening(w, 'bottle', { x: me.x + 10, y: me.y }), gold: 20 });
    stepHappenings(w);
    expect(far.seenBy).toContain(me.id);
    expect(w.events.some((e) => e.type === 'rumour' && e.targetId === far.id)).toBe(true);
    expect(me.gold).toBe(0);
    // no other find: the coins
    const w2 = world();
    const me2 = w2.ships[0]!;
    me2.speed = 0;
    me2.gold = 0;
    put(w2, { ...makeHappening(w2, 'bottle', { x: me2.x + 10, y: me2.y }), gold: 20 });
    stepHappenings(w2);
    expect(me2.gold).toBe(20);
  });

  it('an old find goes away', () => {
    const w = world();
    const me = w.ships[0]!;
    put(w, { ...makeHappening(w, 'flotsam', { x: me.x + 5000, y: me.y }), untilTick: 0 });
    w.tick = SEA_EVENTS.everyTicks;
    stepHappenings(w);
    expect(w.happenings).toHaveLength(0);
    expect(w.events.some((e) => e.type === 'happeningLost')).toBe(true);
  });

  it('finds are born over time near the captain (no find without a rate)', () => {
    const w = world();
    const p: SeaEventParams = { ...SEA_EVENTS, kinds: { ...SEA_EVENTS.kinds, flotsam: { ...SEA_EVENTS.kinds.flotsam, perHour: 3600 * 2 }, bottle: { ...SEA_EVENTS.kinds.bottle, perHour: 0 }, castaways: { ...SEA_EVENTS.kinds.castaways, perHour: 0 } } };
    for (let t = 0; t < 60; t++) { // (the small test sea: few places fit the rules, so give it time)
      w.tick = t * p.everyTicks;
      stepHappenings(w, ISLANDS, p);
    }
    const kinds = (w.happenings ?? []).map((h) => h.kind);
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds.length).toBeLessThanOrEqual(p.kinds.flotsam.maxAlive);
    expect(kinds.every((k) => k === 'flotsam')).toBe(true);
  });

  it('a bot seeks only what its own lookout saw', () => {
    const w = world();
    const bot = w.ships[1]!;
    const h = put(w, makeHappening(w, 'flotsam', { x: bot.x + 400, y: bot.y }));
    expect(findToSeek(w, bot, SEA_EVENTS.botSeekM)).toBeNull();
    h.seenBy.push(bot.id);
    expect(findToSeek(w, bot, SEA_EVENTS.botSeekM)?.id).toBe(h.id);
    expect(findToSeek(w, bot, 100)).toBeNull(); // too far for this seek range
  });
});

describe('LS-1: the goal "rescue castaways"', () => {
  it('half of the "survive" seeds ask for castaways; each group taken counts', async () => {
    const { chooseGoal, goalLine, noteRescue } = await import('./goals');
    const w = createWorld(7);
    let found = null;
    for (let seed = 0; seed < 200 && !found; seed++) {
      const g = chooseGoal(seed, w.ships, w.ships[0]!.id, 'pirate');
      if (g?.goal.kind === 'rescue') found = g;
    }
    expect(found).not.toBeNull();
    const g = found!;
    expect(goalLine(g, () => '')).toContain('RESCUE CASTAWAYS 0/');
    const need = g.goal.kind === 'rescue' ? g.goal.count : 0;
    for (let i = 1; i < need; i++) expect(noteRescue(g)).toBeNull();
    expect(noteRescue(g)).toBe('done');
    expect(goalLine(g, () => '')).toBe('GOAL DONE: CASTAWAYS RESCUED');
  });
});
