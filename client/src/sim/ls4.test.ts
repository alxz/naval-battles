// LS-4 (D110): treasure maps, digging, secret places. On the real map (the islands and ports are there).
import { describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  vi.stubEnv('VITE_SEA', 'map');
  const t = await import('./treasure');
  const w = await import('./world');
  const c = await import('./captains');
  const d = await import('./data');
  const l = await import('./land');
  const p = await import('./port');
  const g = await import('./goals');
  const bot = await import('./bot');
  const lan = await import('../net/lanBattle');
  const cmd = await import('./commands');
  const st = await import('./step');
  return { ...t, createWorld: w.createWorld, addCaptain: c.addCaptain, ISLANDS: d.ISLANDS, SHIP_CLASSES: d.SHIP_CLASSES, distanceToLand: l.distanceToLand, PORTS: p.PORTS, ...g, newBot: bot.newBot, slimWorld: lan.slimWorld, applyCommand: cmd.applyCommand, stepWorld: st.stepWorld };
}
const done = (): void => {
  vi.unstubAllEnvs();
  vi.resetModules();
};

type M = Awaited<ReturnType<typeof load>>;

/** A world with the captain (ship 1) lying still at the landing of spot `i`, holding a map of it. */
function setup(m: M, spotIdx = 0): ReturnType<M['createWorld']> {
  const w = m.createWorld(5, 1);
  m.addCaptain(w, 1, 'ANNE', false);
  const sp = m.spotsOf()[spotIdx]!;
  const me = w.ships[0]!;
  me.x = sp.landX;
  me.y = sp.landY;
  me.speed = 0;
  // the other ship far away
  w.ships[1]!.x = me.x + 20000;
  w.ships[1]!.y = me.y;
  const t = m.treasureOf(w);
  t.maps.push({ id: 1, shipId: 1, spot: spotIdx, cx: sp.x, cy: sp.y, fuzzM: 300 });
  return w;
}

describe('LS-4: the spots and places of the real map', () => {
  it('12 to 16 spots, each with open water for the landing and far from every port; Santa at the Ice Cove', async () => {
    const m = await load();
    const spots = m.spotsOf();
    expect(spots.length).toBeGreaterThanOrEqual(12);
    expect(spots.length).toBeLessThanOrEqual(16);
    for (const s of spots) {
      if (s.special) continue;
      const d = m.distanceToLand(s.landX, s.landY, m.ISLANDS).distance;
      expect(d, s.island).toBeGreaterThanOrEqual(40);
      expect(d, s.island).toBeLessThanOrEqual(95);
      expect(m.PORTS.every((p) => Math.hypot(p.x - s.x, p.y - s.y) >= 1200), s.island).toBe(true);
    }
    const santa = spots.filter((s) => s.special === 'santa');
    expect(santa.length).toBe(1);
    expect(santa[0]!.island).toBe('Acklins');
    expect(new Set(spots.map((s) => `${Math.round(s.x)},${Math.round(s.y)}`)).size).toBe(spots.length);
    done();
  });
  it('the cove, the wreck and the ice cove exist and lie in the water', async () => {
    const m = await load();
    const places = m.placesOf();
    expect(places.map((q) => q.kind).sort()).toEqual(['cove', 'ice', 'wreck']);
    for (const q of places) expect(m.distanceToLand(q.x, q.y, m.ISLANDS).distance, q.name).toBeGreaterThanOrEqual(40);
    done();
  });
});

describe('LS-4: maps', () => {
  it('a map is a circle of 300 m around open water near the X; no spot twice; at most 3 maps', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    m.addCaptain(w, 1, 'ANNE', false);
    const spots = m.spotsOf();
    const got = [m.giveMap(w, 1, 'goal'), m.giveMap(w, 1, 'goal'), m.giveMap(w, 1, 'goal'), m.giveMap(w, 1, 'goal')];
    expect(got.filter((x) => x).length).toBe(3);
    expect(got[3]).toBeNull();
    expect(new Set(got.filter((x) => x).map((x) => x!.spot)).size).toBe(3);
    for (const map of got.filter((x) => x)) {
      const s = spots[map!.spot]!;
      expect(Math.hypot(map!.cx - s.x, map!.cy - s.y)).toBeLessThanOrEqual(300);
      expect(s.special).toBeUndefined();
    }
    expect(w.events.filter((e) => e.type === 'treasureMap').length).toBe(3);
    done();
  });
  it('the chances: a bottle, a captured ship and a stormed village can bring a map', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    m.addCaptain(w, 1, 'ANNE', false);
    const p = { ...m.SECRETS, mapChance: { captured: 1, village: 1, bottle: 1 } };
    expect(m.maybeMap(w, 1, 'bottle', m.ISLANDS, p)).not.toBeNull();
    w.events = [{ type: 'captured', shipId: 2, byShipId: 1, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 0, cargoT: 0, joined: 0 }];
    m.stepTreasure(w, m.ISLANDS, p);
    expect(m.mapsOf(w, 1).length).toBe(2);
    const q = { ...m.SECRETS, mapChance: { captured: 0, village: 0, bottle: 0 } };
    expect(m.maybeMap(w, 1, 'bottle', m.ISLANDS, q)).toBeNull();
    done();
  });
  it('a map is lost with the ship that carried it', async () => {
    const m = await load();
    const w = setup(m);
    w.ships[0]!.sunk = true;
    w.tick = 30;
    m.stepTreasure(w);
    expect(m.mapsOf(w, 1).length).toBe(0);
    done();
  });
  it('the X is seen from 150 m of the beach, not from far', async () => {
    const m = await load();
    const w = setup(m);
    const sp = m.spotsOf()[0]!;
    const me = w.ships[0]!;
    me.x = sp.x + 400;
    w.tick = 30;
    m.stepTreasure(w);
    expect(m.mapsOf(w, 1)[0]!.revealed).toBeUndefined();
    me.x = sp.landX;
    me.y = sp.landY;
    w.tick = 60;
    m.stepTreasure(w);
    expect(m.mapsOf(w, 1)[0]!.revealed).toBe(true);
    expect(w.events.some((e) => e.type === 'treasureX')).toBe(true);
    done();
  });
});

describe('LS-4: digging', () => {
  it('the hint: ok at the landing, far elsewhere, fast when moving, enemy when a warship is near', async () => {
    const m = await load();
    const w = setup(m);
    const me = w.ships[0]!;
    expect(m.digHint(w, me).reason).toBe('ok');
    me.speed = 4;
    expect(m.digHint(w, me).reason).toBe('fast');
    me.speed = 0;
    w.ships[1]!.x = me.x + 500;
    w.ships[1]!.y = me.y;
    w.ships[1]!.team = 1;
    expect(m.digHint(w, me).reason).toBe('enemy');
    w.ships[1]!.x = me.x + 20000;
    me.x += 600;
    expect(m.digHint(w, me).reason).toBe('far');
    done();
  });
  it('40 seconds of work bring a chest in the gold range of the spot; the spot is dug once', async () => {
    const m = await load();
    const w = setup(m);
    const sp = m.spotsOf()[0]!;
    const p = { ...m.SECRETS, emptyChance: 0, ambushChance: 0 };
    m.applyCommand(w, { type: 'dig', shipId: 1 });
    const t = m.treasureOf(w);
    expect(t.digs.length).toBe(1);
    const gold0 = w.ships[0]!.gold ?? 0;
    for (let i = 0; i < 40 * 30 + 2; i++) {
      w.tick++;
      m.stepTreasure(w, m.ISLANDS, p);
    }
    const dug = w.events.find((e) => e.type === 'treasureDug');
    expect(dug).toBeTruthy();
    const range = p.gold[sp.rich]!;
    const got = (w.ships[0]!.gold ?? 0) - gold0;
    expect(got).toBeGreaterThanOrEqual(range[0]);
    expect(got).toBeLessThanOrEqual(range[1]);
    expect(t.dug).toContain(0);
    expect(m.mapsOf(w, 1).length).toBe(0);
    expect(m.digHint(w, w.ships[0]!).reason).toBe('nomap');
    done();
  });
  it('moving or an enemy breaks the work off', async () => {
    const m = await load();
    const w = setup(m);
    m.applyCommand(w, { type: 'dig', shipId: 1 });
    w.ships[0]!.speed = 5;
    w.tick++;
    m.stepTreasure(w);
    expect(w.events.some((e) => e.type === 'digStop' && e.why === 'moved')).toBe(true);
    expect(m.treasureOf(w).digs.length).toBe(0);
    w.events = [];
    w.ships[0]!.speed = 0;
    m.applyCommand(w, { type: 'dig', shipId: 1 });
    w.ships[1]!.team = 1;
    w.ships[1]!.x = w.ships[0]!.x + 400;
    w.ships[1]!.y = w.ships[0]!.y;
    w.tick = 30;
    m.stepTreasure(w);
    expect(w.events.some((e) => e.type === 'digStop' && e.why === 'enemy')).toBe(true);
    done();
  });
  it('an empty hole leaves a clue map; a chest may bring an ambush by the nearest enemy warship', async () => {
    const m = await load();
    const w = setup(m);
    m.applyCommand(w, { type: 'dig', shipId: 1 });
    const p = { ...m.SECRETS, emptyChance: 1 };
    for (let i = 0; i < 40 * 30 + 2; i++) {
      w.tick++;
      m.stepTreasure(w, m.ISLANDS, p);
    }
    const e = w.events.find((x) => x.type === 'treasureDug');
    expect(e && e.type === 'treasureDug' && e.empty && e.clue).toBe(true);
    expect(m.mapsOf(w, 1).length).toBe(1);
    // ambush
    const w2 = setup(m);
    w2.bots.push(m.newBot(2, -1, w2));
    w2.ships[1]!.team = 1;
    w2.ships[1]!.x = w2.ships[0]!.x + 2500;
    w2.ships[1]!.y = w2.ships[0]!.y;
    m.applyCommand(w2, { type: 'dig', shipId: 1 });
    w2.ships[1]!.x = w2.ships[0]!.x + 2500; // out of the 700 m
    const q = { ...m.SECRETS, emptyChance: 0, ambushChance: 1 };
    for (let i = 0; i < 40 * 30 + 2; i++) {
      w2.tick++;
      m.stepTreasure(w2, m.ISLANDS, q);
    }
    const d2 = w2.events.find((x) => x.type === 'treasureDug');
    expect(d2 && d2.type === 'treasureDug' ? d2.ambushId : -1).toBe(2);
    expect(w2.bots[0]!.enemyId).toBe(1);
    done();
  });
});

describe('LS-4: secret places', () => {
  it('a place is found within 400 m, once; the cove mends a hull to 60% once per 5 minutes', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    m.addCaptain(w, 1, 'ANNE', false);
    const cove = m.placesOf().find((q) => q.kind === 'cove')!;
    const me = w.ships[0]!;
    w.ships[1]!.x = me.x + 30000;
    me.x = cove.x + 900;
    me.y = cove.y;
    w.tick = 30;
    m.stepTreasure(w);
    expect(w.events.some((e) => e.type === 'secretFound')).toBe(false);
    me.x = cove.x + 60;
    me.y = cove.y;
    me.speed = 0;
    const full = m.SHIP_CLASSES[me.shipClass]!.hullPoints;
    me.hull = full * 0.2;
    for (let i = 0; i < 40; i++) {
      w.tick = 60 + i * 30;
      m.stepTreasure(w);
    }
    expect(w.events.filter((e) => e.type === 'secretFound').length).toBe(1);
    expect(me.hull).toBeCloseTo(full * 0.6, 3);
    // hurt again at once: not mended before the cooldown
    me.hull = full * 0.2;
    w.tick += 30;
    m.stepTreasure(w);
    expect(me.hull).toBeCloseTo(full * 0.2, 3);
    done();
  });
  it('the galleon pays 400-900 gold once per captain', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    m.addCaptain(w, 1, 'ANNE', false);
    const wreck = m.placesOf().find((q) => q.kind === 'wreck')!;
    const me = w.ships[0]!;
    w.ships[1]!.x = me.x + 30000;
    me.x = wreck.x + 20;
    me.y = wreck.y;
    me.speed = 0;
    w.tick = 30;
    m.stepTreasure(w); // found
    expect(m.digHint(w, me).reason).toBe('wreck');
    const gold0 = (me.gold = 0);
    m.applyCommand(w, { type: 'dig', shipId: 1 });
    for (let i = 0; i < 60 * 30 + 2; i++) {
      w.tick++;
      m.stepTreasure(w);
    }
    const got = (me.gold ?? 0) - gold0;
    expect(got).toBeGreaterThanOrEqual(400);
    expect(got).toBeLessThanOrEqual(900);
    expect(m.digHint(w, me).reason).toBe('nomap'); // once per captain
    done();
  });
});

describe("LS-4: Santa's lost cargo", () => {
  it('once the Ice Cove is found the chest can be dug without a map; it is never empty', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    m.addCaptain(w, 1, 'ANNE', false);
    const spots = m.spotsOf();
    const santa = spots.findIndex((s) => s.special === 'santa');
    const me = w.ships[0]!;
    w.ships[1]!.x = me.x + 30000;
    me.x = spots[santa]!.landX;
    me.y = spots[santa]!.landY;
    me.speed = 0;
    expect(m.digHint(w, me).reason).toBe('nomap'); // not found yet
    w.tick = 30;
    m.stepTreasure(w);
    expect(m.digHint(w, me)).toMatchObject({ reason: 'ok', name: m.santaName(w) });
    const p = { ...m.SECRETS, emptyChance: 1, ambushChance: 0 };
    m.applyCommand(w, { type: 'dig', shipId: 1 });
    for (let i = 0; i < 40 * 30 + 2; i++) {
      w.tick++;
      m.stepTreasure(w, m.ISLANDS, p);
    }
    const e = w.events.find((x) => x.type === 'treasureDug');
    expect(e && e.type === 'treasureDug' && !e.empty && e.gold >= 900).toBe(true);
    done();
  });
});

describe('LS-4: goal, bots, LAN', () => {
  it('the goal "find the treasure" comes from seed mod 6 = 4 (rest mod 4 = 3) and is done by a chest, not by an empty hole', async () => {
    const m = await load();
    const w = m.createWorld(5, 3);
    const seed = 4 + 6 * 3; // rest 3
    const goal = m.chooseGoal(seed, w.ships, 1, 'pirate');
    expect(goal?.goal.kind).toBe('findTreasure');
    expect(m.noteDug(goal!, 0)).toBeNull();
    expect(m.noteDug(goal!, 500)).toBe('done');
    expect(m.goalLine(goal, () => 'X')).toContain('TREASURE');
    // the rescue and survive goals are still there
    expect(m.chooseGoal(4 + 6 * 1, w.ships, 1, 'pirate')?.goal.kind).toBe('rescue');
    expect(m.chooseGoal(4 + 6 * 0, w.ships, 1, 'pirate')?.goal.kind).toBe('survive');
    done();
  });
  it('a bot digger sails to the circle, then to the landing once it has seen the X; only one bot digs', async () => {
    const m = await load();
    const w = m.createWorld(5, 3);
    const t = m.treasureOf(w);
    const spots = m.spotsOf();
    w.bots.push(m.newBot(2, -1, w), m.newBot(3, -1, w));
    const a = m.giveMap(w, 2, 'captured')!;
    m.giveMap(w, 3, 'captured');
    expect(t.diggers).toEqual([2]); // maxBotDiggers 1
    const ship = w.ships[1]!;
    ship.x = spots[a.spot]!.x - 3000;
    ship.y = spots[a.spot]!.y;
    expect(m.treasureToSeek(w, ship)?.x).toBeCloseTo(a.cx, 3);
    a.revealed = true;
    expect(m.treasureToSeek(w, ship)?.x).toBeCloseTo(spots[a.spot]!.landX, 3);
    expect(m.treasureToSeek(w, w.ships[2]!)).toBeNull();
    done();
  });
  it('a bot lying at the landing starts to dig by itself', async () => {
    const m = await load();
    const w = m.createWorld(5, 2);
    w.bots.push(m.newBot(2, -1, w));
    w.ships[0]!.x = 1e6; // far
    const sp = m.spotsOf()[0]!;
    const bot = w.ships[1]!;
    bot.x = sp.landX;
    bot.y = sp.landY;
    bot.speed = 0;
    const t = m.treasureOf(w);
    t.maps.push({ id: 1, shipId: 2, spot: 0, cx: sp.x, cy: sp.y, fuzzM: 300 });
    t.diggers.push(2);
    w.tick = 30;
    m.stepTreasure(w);
    expect(t.digs.length).toBe(1);
    done();
  });
  it('AU2-1c: a bot under way takes in the sails and brings the dig to its end', async () => {
    const m = await load();
    const w = m.createWorld(5, 2);
    w.ships[0]!.x = 1e6; // far
    const sp = m.spotsOf()[0]!;
    const ship = w.ships[1]!;
    Object.assign(ship, { x: sp.landX, y: sp.landY, speed: 2.5, sailLevel: 0.4, headingRad: Math.atan2(sp.landY - sp.y, sp.landX - sp.x) });
    w.bots.push(m.newBot(2, -1, w));
    const t = m.treasureOf(w);
    t.maps.push({ id: 1, shipId: 2, spot: 0, cx: sp.x, cy: sp.y, fuzzM: 300, revealed: true });
    t.diggers.push(2);
    const { Simulation } = await import('./simulation');
    const sim = new Simulation(w);
    let starts = 0;
    let stops = 0;
    let dug = 0;
    for (let i = 0; i < 60 * 30 && dug === 0; i++) {
      sim.update(1 / 30 + 1e-9);
      for (const e of sim.takeEvents()) {
        if (e.type === 'digStart') starts++;
        if (e.type === 'digStop') stops++;
        if (e.type === 'treasureDug') dug++;
      }
    }
    expect([starts, stops, dug]).toEqual([1, 0, 1]);
    done();
  });
  it('the host keeps the maps and finds of bots back from the captains', async () => {
    const m = await load();
    const w = m.createWorld(5, 2);
    m.addCaptain(w, 1, 'ANNE', false);
    w.bots.push(m.newBot(2, -1, w));
    m.giveMap(w, 1, 'goal');
    m.giveMap(w, 2, 'captured');
    const slim = m.slimWorld(w, false);
    expect(slim.treasure!.maps.map((x) => x.shipId)).toEqual([1]);
    expect(slim.treasure!.diggers).toEqual([]);
    done();
  });
});
