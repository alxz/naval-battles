// SO-1: the standing orders of the helmsman, and the slow dark ship.
import { describe, expect, it } from 'vitest';
import { thinkAutopilot } from './autopilot';
import { applyCommand } from './commands';
import { AUTOPILOT, BOTS, ORDERS, SHIP_CLASSES } from './data';
import { DAYLIGHT, darkSpeedFactor } from './daylight';
import { berthHeading, circlesFor, cleanOrders, kindOfShip, ORDER_PRESETS, orderStep, presetOf } from './orders';
import { stepWorld } from './step';
import { STEP_SECONDS } from './time';
import { createWorld } from './world';
import { gunsWorking, makeVillages, sideKey } from './villages';
import { seawardRad } from './villageGuns';
import type { AutoRoute, SimEvent, StandingOrders, World } from './types';

/** You at (0, 0) heading east with a route 3 km on, and one other ship at (x, y); the wind from the north. */
function meeting(x: number, y: number, other: { shipClass: string; nation: string }, orders: Partial<StandingOrders> = {}): { w: World; route: AutoRoute } {
  const w = createWorld(7, 1);
  w.bots = [];
  delete w.sight;
  delete w.daylight;
  const [me, foe] = [w.ships[0]!, w.ships[1]!];
  Object.assign(me, { x: 0, y: 0, headingRad: 0, sailLevel: 1, team: 0, nation: 'england' });
  Object.assign(foe, { x, y, headingRad: Math.PI, speed: 0, sailLevel: 0, team: 1, ...other });
  applyCommand(w, { type: 'setWind', fromRad: -Math.PI / 2, strength: 8 });
  applyCommand(w, { type: 'setOrders', shipId: 1, orders: { ...ORDER_PRESETS.careful, ...orders } });
  applyCommand(w, { type: 'setRoute', shipId: 1, points: [{ x: 2000, y: 0 }] });
  return { w, route: w.routes![0]! };
}
const spain = { shipClass: 'brigantine', nation: 'spain' };
const helm = (w: World): SimEvent[] => w.events.filter((e) => e.type === 'helm');

describe('the table of orders (SO-1)', () => {
  it('the command keeps one entry a ship, and cleans what it is given', () => {
    const { w } = meeting(3000, 0, spain);
    applyCommand(w, { type: 'setOrders', shipId: 1, orders: { warship: 'board', pirate: 'go', village: 7 } as never });
    expect(w.orders).toHaveLength(1);
    expect(w.orders![0]).toEqual({ shipId: 1, ...ORDER_PRESETS.careful, pirate: 'go' });
    expect(cleanOrders('nonsense')).toEqual(ORDER_PRESETS.careful);
    expect(cleanOrders({ merchant: 'stop', warship: 'stop' })).toEqual(ORDER_PRESETS.careful); // stop is for legends only
  });
  it('the ready sets are recognised, a mix is none', () => {
    for (const k of ['careful', 'route', 'hunter'] as const) expect(presetOf(ORDER_PRESETS[k])).toBe(k);
    expect(presetOf({ ...ORDER_PRESETS.careful, legend: 'stop' })).toBeNull();
  });
});

describe('whom he meets', () => {
  it('a merchant, a warship, a pirate; no friend, no struck ship, nobody out of sight', () => {
    const kind = (o: { shipClass: string; nation: string }): string | null => {
      const { w } = meeting(500, 0, o);
      return kindOfShip(w, w.ships[0]!, w.ships[1]!, 500);
    };
    expect(kind({ shipClass: 'fluyt', nation: 'spain' })).toBe('merchant');
    expect(kind(spain)).toBe('warship');
    expect(kind({ shipClass: 'sloop', nation: 'pirates' })).toBe('pirate');
    const { w } = meeting(500, 0, spain);
    w.ships[1]!.team = 0;
    expect(kindOfShip(w, w.ships[0]!, w.ships[1]!, 500)).toBeNull();
    w.ships[1]!.team = 1;
    w.sight = [{ shipId: 1, contacts: [] }] as unknown as NonNullable<World['sight']>;
    expect(kindOfShip(w, w.ships[0]!, w.ships[1]!, 500)).toBeNull();
  });
  it('he goes by the flag SHOWN, and a shape nobody can read counts as a warship only when close', () => {
    const { w } = meeting(400, 0, { shipClass: 'sloop', nation: 'pirates' });
    const c = { id: 2, level: 3, levelNow: 3, visible: true, x: 400, y: 0, shipClass: 'sloop', nation: 'france', seenTick: 0, firstTick: 0 };
    w.sight = [{ shipId: 1, contacts: [c] }] as unknown as NonNullable<World['sight']>;
    expect(kindOfShip(w, w.ships[0]!, w.ships[1]!, 400)).toBe('warship');
    w.sight = [{ shipId: 1, contacts: [{ id: 2, level: 1, levelNow: 1, visible: true, x: 400, y: 0, seenTick: 0, firstTick: 0 }] }] as unknown as NonNullable<World['sight']>;
    expect(kindOfShip(w, w.ships[0]!, w.ships[1]!, 400)).toBe('warship');
    expect(kindOfShip(w, w.ships[0]!, w.ships[1]!, ORDERS.unknownM + 10)).toBeNull();
  });
});

describe('the helmsman obeys', () => {
  it('evade: one word, full sails, away from her; back on the route when she is gone', () => {
    const { w, route } = meeting(600, 0, spain);
    w.ships[0]!.sailLevel = 0.5;
    let cmds = thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(helm(w)).toEqual([{ type: 'helm', shipId: 1, what: 'evade', kind: 'warship', targetId: 2 }]);
    expect(cmds.find((c) => c.type === 'setSails')).toMatchObject({ value: AUTOPILOT.sails, auto: true });
    expect(Math.abs((cmds.find((c) => c.type === 'setRudder') as { value: number }).value)).toBeGreaterThan(0.2);
    expect(w.routes).toHaveLength(1);
    w.ships[1]!.x = 5000;
    w.events = [];
    for (let i = 0; i < (ORDERS.clearSeconds * 30) / AUTOPILOT.thinkEveryTicks + 2; i++) cmds = thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(helm(w).map((e) => (e as { what: string }).what)).toEqual(['resume']);
    expect(route.meet).toBeUndefined();
    expect(route.legs).toEqual([{ x: 2000, y: 0 }]);
  });
  it('she sails past a lying enemy without coming near, and reaches the point', () => {
    const { w } = meeting(900, 60, spain);
    let nearest = Infinity;
    let done = false;
    for (let i = 0; i < 30 * 900 && !done; i++) {
      w.events = [];
      for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, [])) applyCommand(w, c);
      stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false }, []);
      nearest = Math.min(nearest, Math.hypot(w.ships[0]!.x - w.ships[1]!.x, w.ships[0]!.y - w.ships[1]!.y));
      done = !w.routes || w.routes.length === 0;
    }
    expect(done).toBe(true);
    expect(nearest).toBeGreaterThan(ORDERS.berthM - 60);
  });
  it('a wide berth: straight on when the way is clear, else the nearer side, her on the beam when too close', () => {
    expect(berthHeading(0, Math.PI, 700, 650)).toBeNull();
    expect(berthHeading(0, Math.PI, 300, 650)).toBeNull();
    const h = berthHeading(0.1, 0, 1300, 650)!;
    expect(h.side).toBe(1);
    expect(h.headingRad).toBeCloseTo(Math.asin(0.5), 5);
    expect(berthHeading(0.1, 0, 1300, 650, -1)!.headingRad).toBeCloseTo(-Math.asin(0.5), 5);
    expect(berthHeading(0.1, 0, 300, 650)!.headingRad).toBeCloseTo(Math.PI / 2, 5);
  });
  it('she comes after him: he runs, the distance does not fall fast', () => {
    const { w, route } = meeting(600, 0, spain);
    w.ships[1]!.speed = 6;
    for (let i = 0; i < 60; i++) orderStep(w, route, w.ships[0]!, [], 0.1);
    const o = orderStep(w, route, w.ships[0]!, [], 0.1);
    expect(o.act === 'evade' && Math.cos(o.headingRad)).toBeLessThan(0);
  });
  it('go: as before SO-1, the route and a quarter of the sails less', () => {
    const { w, route } = meeting(2500, 0, spain, { warship: 'go' });
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    w.ships[1]!.x = 600;
    const cmds = thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(route.meet).toBeUndefined();
    expect(cmds.find((c) => c.type === 'setSails')).toMatchObject({ value: AUTOPILOT.sails * AUTOPILOT.helm.enemySailsFactor });
  });
  it('your own sail level comes back after the meeting; sails you touch in it stay yours', () => {
    const { w, route } = meeting(600, 0, spain);
    applyCommand(w, { type: 'setSails', shipId: 1, value: 0.4 });
    for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, [])) applyCommand(w, c);
    expect(w.ships[0]!.sailLevel).toBe(1);
    w.ships[1]!.x = 5000;
    for (let i = 0; i < 70; i++) for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, [])) applyCommand(w, c);
    expect(w.ships[0]!.sailLevel).toBeCloseTo(0.4, 5);
    expect(route.handSails).toBe(true);
    const b = meeting(600, 0, spain);
    thinkAutopilot(b.w, AUTOPILOT, BOTS, []);
    applyCommand(b.w, { type: 'setSails', shipId: 1, value: 0.6 });
    expect(thinkAutopilot(b.w, AUTOPILOT, BOTS, []).some((c) => c.type === 'setSails')).toBe(false);
  });
  it('she hangs on: after evadeMaxSeconds he makes for the point under full sail and lets her be', () => {
    const { w, route } = meeting(500, 0, spain);
    w.ships[1]!.speed = 6; // her bow on us
    let act = '';
    for (let s = 0; s <= ORDERS.evadeMaxSeconds + ORDERS.huntedSeconds + 1; s++) act = orderStep(w, route, w.ships[0]!, [], 1).act;
    expect(act).toBe('route');
    expect(helm(w).map((e) => (e as { what: string }).what)).toEqual(['evade', 'persist']);
    expect(orderStep(w, route, w.ships[0]!, [], 1)).toMatchObject({ act: 'route', fullSails: true });
    w.tick += ORDERS.ignoreSeconds * 30 + 1;
    expect(orderStep(w, route, w.ships[0]!, [], 1).act).toBe('evade');
  });
  it('a legend: stop with an alarm furls the sails and keeps the route; gone: under way again', () => {
    const { w } = meeting(9000, 0, spain, { legend: 'stop' });
    w.legends = { rngState: 1, seq: 1, whirlpools: [{ id: 4, x: 600, y: 0, bornTick: 0, activeTick: 0, untilTick: 1e9 }], born: { whirlpool: 0, omen: 0, cursed: 0, kraken: 0 } } as unknown as NonNullable<World['legends']>;
    const cmds = thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(helm(w)).toMatchObject([{ what: 'alarm', kind: 'legend', island: 'A WHIRLPOOL' }]);
    expect(cmds.find((c) => c.type === 'setSails')).toMatchObject({ value: 0 });
    for (const c of cmds) applyCommand(w, c);
    w.legends!.whirlpools = [];
    for (let i = 0; i < 70; i++) for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, [])) applyCommand(w, c);
    expect(w.ships[0]!.sailLevel).toBe(1);
    expect(w.routes).toHaveLength(1);
  });
  it('your hand on the rudder ends the route and the order; a course by a click knows no orders', () => {
    const { w } = meeting(600, 0, spain);
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    applyCommand(w, { type: 'setRudder', shipId: 1, value: 0.5 });
    expect(w.routes).toHaveLength(0);
    applyCommand(w, { type: 'setCourse', shipId: 1, headingRad: 0 });
    w.events = [];
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(helm(w)).toHaveLength(0);
  });
  it('friends: many enemies are one fight; a call only when somebody would come, the next one much later', () => {
    const { w, route } = meeting(600, 0, spain);
    const me = w.ships[0]!;
    const ask = (): boolean => orderStep(w, route, me, [], 0.1).callFriends;
    expect(ask()).toBe(false); // nobody to come
    w.ships.push({ ...w.ships[1]!, id: 3, team: 0, x: -300 });
    w.bots = [{ ...(w.bots[0] ?? ({} as World['bots'][number])), shipId: 3 }];
    w.sight ??= [];
    if (!w.sight.some((v) => v.shipId === 1)) w.sight.push({ shipId: 1, contacts: [] } as unknown as NonNullable<World['sight']>[number]);
    w.sight.push({ shipId: 3, contacts: [] } as unknown as NonNullable<World['sight']>[number]);
    w.sight.find((v) => v.shipId === 1)!.contacts.push({ id: 3, level: 3, levelNow: 3, visible: true, x: -300, y: 0, seenTick: 0, firstTick: 0 }, { id: 2, level: 3, levelNow: 3, visible: true, shipClass: 'brigantine', nation: 'spain', x: 600, y: 0, seenTick: 0, firstTick: 0 });
    expect(ask()).toBe(true);
    w.ships.push({ ...w.ships[1]!, id: 4, x: 400 }); // a second enemy, nearer
    w.sight.find((v) => v.shipId === 1)!.contacts.push({ id: 4, level: 3, levelNow: 3, visible: true, shipClass: 'brigantine', nation: 'spain', x: 400, y: 0, seenTick: 0, firstTick: 0 });
    for (let i = 0; i < 40; i++) {
      w.tick += 30;
      expect(ask()).toBe(false);
    }
    w.tick += (ORDERS.callAgainSeconds - 40) * 30;
    expect(ask()).toBe(true);
  });
});

describe('round the villages that fire', () => {
  const withVillage = (order: 'round' | 'go', to = 2000): World => {
    const { w } = meeting(9000, 0, spain, { village: order });
    w.captainSide = 'renegade';
    w.villages = [{ id: 1, name: 'Nest', x: 900, y: 0, pierX: 900, pierY: 0, room: 60, treasury: 0, owner: 'pirates', flagUp: true, men: 40 }];
    w.villageIntel = { 'renegade:1': { 1: { shown: 'pirates', tick: 0 } }, england: { 1: { shown: 'pirates', tick: 0 } } };
    applyCommand(w, { type: 'setRoute', shipId: 1, points: [{ x: to, y: 0 }] });
    return w;
  };
  it('a known hostile village is a circle; an unknown one, the order "go", or a route to her: none', () => {
    const w = withVillage('round');
    expect(circlesFor(w, w.ships[0]!, w.routes![0]!.points)).toEqual([{ x: 900, y: 0, r: ORDERS.villageRoundM, name: 'Nest' }]);
    expect(circlesFor(w, w.ships[0]!, [{ x: 950, y: 100 }])).toEqual([]);
    w.villageIntel = {};
    expect(circlesFor(w, w.ships[0]!, w.routes![0]!.points)).toEqual([]);
    const g = withVillage('go');
    expect(circlesFor(g, g.ships[0]!, g.routes![0]!.points)).toEqual([]);
  });
  it('the ship passes outside her guns and reaches the point', () => {
    const w = withVillage('round');
    w.ships = w.ships.slice(0, 1);
    let nearest = Infinity;
    let done = false;
    for (let i = 0; i < 30 * 600 && !done; i++) {
      w.events = [];
      for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, [])) applyCommand(w, c);
      stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false }, []);
      nearest = Math.min(nearest, Math.hypot(w.ships[0]!.x - 900, w.ships[0]!.y));
      done = !w.routes || w.routes.length === 0;
    }
    expect(done).toBe(true);
    expect(nearest).toBeGreaterThan(220);
  });
});

describe('a dark ship is a slow ship', () => {
  const at = (light: 'day' | 'night'): World => {
    const w = createWorld(3, 1);
    w.daylight = { startS: 0 };
    const D = DAYLIGHT.dayLengthS;
    w.tick = Math.round((light === 'day' ? 0.3 : 0.85) * D * 30);
    delete w.lamps;
    Object.assign(w.ships[0]!, { x: 0, y: 0 });
    return w;
  };
  it('at night without lanterns x0.65; lit, by day or in a world without night: no loss', () => {
    const w = at('night');
    const far = { x: 99999, y: 99999 };
    expect(darkSpeedFactor(w, { ...far, lanterns: false })).toBeCloseTo(DAYLIGHT.darkSpeedFactor, 5);
    expect(darkSpeedFactor(w, { ...far, lanterns: true })).toBe(1);
    expect(darkSpeedFactor(at('day'), { ...far, lanterns: false })).toBe(1);
    delete w.daylight;
    expect(darkSpeedFactor(w, { ...far, lanterns: false })).toBe(1);
  });
  it('the ship herself: a minute dark is about two thirds of a minute lit', () => {
    const run = (lanterns: boolean): number => {
      const w = at('night');
      w.bots = [];
      const me = w.ships[0]!;
      Object.assign(me, { x: 0, y: 0, headingRad: 0, sailLevel: 1, lanterns });
      w.wind = { ...w.wind, fromRad: -Math.PI / 2 };
      for (let i = 0; i < 1800; i++) stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false }, []);
      return me.speed;
    };
    expect(run(false) / run(true)).toBeCloseTo(DAYLIGHT.darkSpeedFactor, 1);
  });
});

describe('the attack (SO-2)', () => {
  const what = (w: World): string[] => helm(w).map((e) => (e as { what: string }).what);
  /** Run the whole world, so the ships move and the balls fly. Returns every event kind seen. */
  function run(w: World, seconds: number, each?: () => void): { helm: string[]; shots: number } {
    const seen: string[] = [];
    let shots = 0;
    for (let i = 0; i < seconds * 30; i++) {
      each?.();
      w.events = [];
      for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, [])) applyCommand(w, c);
      for (const e of w.events) if (e.type === 'helm' && e.shipId === 1) seen.push(e.what); // (the step clears them)
      stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false }, []);
      shots = Math.max(shots, w.balls.length);
    }
    return { helm: seen, shots };
  }

  it('the words: attack at sea, silence a village; the hunter takes them all', () => {
    expect(cleanOrders({ merchant: 'attack', warship: 'attack', village: 'land' })).toMatchObject({ merchant: 'attack', warship: 'attack', village: 'land' });
    expect(ORDER_PRESETS.hunter).toMatchObject({ merchant: 'attack', warship: 'attack', pirate: 'attack', village: 'silence' });
  });
  it('he closes with her, lies broadside on and the bosun fires', () => {
    const { w, route } = meeting(600, 0, spain, { warship: 'attack' });
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(what(w)).toEqual(['attack']);
    const r = run(w, 150);
    expect(r.shots).toBeGreaterThan(0);
    expect(w.ships[1]!.hull).toBeLessThan(SHIP_CLASSES['brigantine']!.hullPoints);
    expect(route.meet === undefined || route.meet.act === 'attack').toBe(true);
  });
  it('below 60% of your hull he breaks off and evades; the guns are quiet', () => {
    const { w, route } = meeting(400, 0, spain, { warship: 'attack' });
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    w.ships[0]!.hull = SHIP_CLASSES[w.ships[0]!.shipClass]!.hullPoints * 0.5;
    w.events = [];
    const cmds = thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(what(w)).toEqual(['breakoff']);
    expect(route.meet?.act).toBe('evade');
    expect(cmds.some((c) => c.type === 'fireAt')).toBe(false);
  });
  it('weak from the start: the order to attack is an order to evade', () => {
    const { w, route } = meeting(600, 0, spain, { warship: 'attack' });
    w.ships[0]!.hull = 1;
    for (let i = 0; i < 20; i++) thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(route.meet?.act).toBe('evade');
    expect(what(w)).toEqual(['evade']); // said once, not at every think
  });
  it('a struck ship: he comes alongside and says so, he does not fire and does not board', () => {
    const { w } = meeting(300, 40, { shipClass: 'fluyt', nation: 'spain' }, { merchant: 'attack' });
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    w.ships[1]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    const r = run(w, 80);
    expect(r.helm).toContain('alongside');
    expect(r.shots).toBe(0);
    expect(w.ships[1]!.sunk).toBeFalsy();
    expect(Math.hypot(w.ships[0]!.x - w.ships[1]!.x, w.ships[0]!.y - w.ships[1]!.y)).toBeLessThan(90);
    expect(w.boardings ?? []).toHaveLength(0);
  });
  it('a navy captain leaves a merchant of a nation at peace alone', () => {
    const { w, route } = meeting(400, 0, { shipClass: 'fluyt', nation: 'holland' }, { merchant: 'attack' });
    w.captainSide = 'navy';
    thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(route.meet).toBeUndefined();
  });
});

describe('the guns of a village (SO-2)', () => {
  /** A Spanish village with guns (Great Inagua), you a navy brigantine passing 350 m off. */
  function passing(village: 'round' | 'silence' | 'land'): { w: World; seen: string[]; v: World['villages'] extends (infer T)[] | undefined ? T : never } {
    const w = createWorld(7, 1);
    w.bots = [];
    delete w.sight;
    delete w.daylight;
    w.ships.length = 1;
    w.captainSide = 'navy';
    const v = { ...makeVillages(7).find((q) => q.id === 2)!, owner: 'spain' as const, flagUp: true, men: 30 };
    w.villages = [v];
    const out = seawardRad(v);
    const at = (o: number, along: number) => ({ x: v.pierX + Math.cos(out) * o - Math.sin(out) * along, y: v.pierY + Math.sin(out) * o + Math.cos(out) * along });
    const me = w.ships[0]!;
    Object.assign(me, { ...at(350, -550), headingRad: out + Math.PI / 2, team: 0, nation: 'england', shipClass: 'brigantine' });
    me.hull = SHIP_CLASSES['brigantine']!.hullPoints;
    applyCommand(w, { type: 'addCaptain', shipId: 1, name: 'x', manualBoarding: true });
    w.villageIntel = { [sideKey(w, me)]: { [v.id]: { shown: 'spain', tick: 0 } } };
    applyCommand(w, { type: 'setOrders', shipId: 1, orders: { ...ORDER_PRESETS.careful, village } });
    applyCommand(w, { type: 'setRoute', shipId: 1, points: [at(350, 900)] });
    const seen: string[] = [];
    for (let i = 0; i < 30 * 200; i++) {
      w.events = [];
      for (const c of thinkAutopilot(w, AUTOPILOT, BOTS)) applyCommand(w, c);
      for (const e of w.events) if (e.type === 'helm') seen.push(e.what);
      stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false });
    }
    return { w, seen, v };
  }

  it('silence: he closes, the bosun wrecks every gun and he goes on', () => {
    const { w, seen, v } = passing('silence');
    expect(seen.slice(0, 2)).toEqual(['attack', 'silenced']);
    expect(gunsWorking(v, w.tick)).toBe(0);
  });
  it('round: not a shot at them', () => {
    const { w, seen, v } = passing('round');
    expect(seen).not.toContain('attack');
    expect(gunsWorking(v, w.tick)).toBeGreaterThan(0);
  });
});
