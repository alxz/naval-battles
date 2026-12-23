// SO-1 (your idea 22 Dec): the standing orders of the helmsman. While the autopilot follows a route from the chart, the ship meets others:
// your orders say what he does with each kind of meeting, without asking you.
//   go     keep the route (a warship close by still takes a quarter of the sails, F13);
//   evade  full sails and a wide berth: round her at berthM, on toward the next point; if she comes after the ship, straight away from her;
//   stop   furl the sails and ring the bell (legends only); under way again when the danger is gone.
// A village that would fire on you, and a whirlpool, stand still: he plans the way round them (circles closed on his grid, sim/helm.ts).
// Honest: he judges by what your lookout sees (the class, the flag SHOWN), so a false flag fools him too. Your hand on the helm ends the
// route and with it the meeting; a course by a click (HC-1) is your own steering, no order touches it. SO-2 adds the attack.
// Pure rules: no Phaser, no randomness.
import { fleeHeading, landAhead } from './bot';
import { degToRad, normalizeAngle, twaDeg } from './angles';
import { DAMAGE, ORDERS, polarOf, SHIP_CLASSES } from './data';
import { PORTS } from './port';
import { atWar } from './relations';
import { helpWouldCome } from './friends';
import { contactOf } from './perception';
import { villageGunCount, sideKey } from './villages';
import { villageHostile } from './villageGuns';
import type { AutoRoute, Island, MeetKind, OrderAct, OrderParams, ShipState, StandingOrders, World } from './types';

/** What each row of the table may hold today (SO-2 adds the attack, SO-3 the escort). */
export const ORDER_CHOICES: Readonly<Record<MeetKind, readonly OrderAct[]>> = {
  merchant: ['go'],
  warship: ['go', 'evade'],
  pirate: ['go', 'evade'],
  legend: ['go', 'evade', 'stop'],
};

export type OrderPreset = 'careful' | 'route' | 'hunter';

/** The three ready sets on top of the table. Careful is the default. */
export const ORDER_PRESETS: Readonly<Record<OrderPreset, Omit<StandingOrders, 'shipId'>>> = {
  careful: { merchant: 'go', warship: 'evade', pirate: 'evade', legend: 'evade', village: 'round', friends: true },
  route: { merchant: 'go', warship: 'go', pirate: 'go', legend: 'go', village: 'round', friends: false },
  hunter: { merchant: 'go', warship: 'go', pirate: 'go', legend: 'go', village: 'go', friends: true },
};

/** Orders from anywhere (a saved text, a LAN client) made safe: an unknown word falls back to the careful set. */
export function cleanOrders(raw: unknown): Omit<StandingOrders, 'shipId'> {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = ORDER_PRESETS.careful;
  const act = (kind: MeetKind): OrderAct => ORDER_CHOICES[kind].find((a) => a === o[kind]) ?? d[kind];
  return {
    merchant: act('merchant'),
    warship: act('warship'),
    pirate: act('pirate'),
    legend: act('legend'),
    village: o['village'] === 'go' || o['village'] === 'round' ? o['village'] : d.village,
    friends: typeof o['friends'] === 'boolean' ? o['friends'] : d.friends,
  };
}

/** Which ready set these orders are, or null when you mixed your own. */
export function presetOf(o: Omit<StandingOrders, 'shipId'>): OrderPreset | null {
  const same = (p: OrderPreset): boolean => {
    const q = ORDER_PRESETS[p];
    return q.merchant === o.merchant && q.warship === o.warship && q.pirate === o.pirate && q.legend === o.legend && q.village === o.village && q.friends === o.friends;
  };
  return (['careful', 'route', 'hunter'] as OrderPreset[]).find(same) ?? null;
}

/** The orders of this ship's helmsman; none given = null (he keeps the route, as before SO-1). */
export function ordersOf(world: World, shipId: number): StandingOrders | null {
  return world.orders?.find((o) => o.shipId === shipId) ?? null;
}

export interface Met {
  kind: MeetKind;
  id: number; // the ship; a legend: her negative number
  name?: string; // the legend's name
  x: number;
  y: number;
  distance: number;
}

/** What kind of meeting a ship in sight is for you, by what the lookout knows of her; null: none (a friend, a nation you are at peace with, too vague). */
export function kindOfShip(world: World, me: ShipState, o: ShipState, distance: number, p: OrderParams = ORDERS): MeetKind | null {
  if (o.id === me.id || o.sunk || o.struck || o.prizeOf || o.team === me.team) return null;
  const c = world.sight ? contactOf(world, me.id, o.id) : undefined;
  if (world.sight && !c?.visible) return null;
  const shipClass = c ? c.shipClass : o.shipClass;
  const flag = c ? c.nation : o.nation;
  if (shipClass === undefined) return distance <= p.unknownM ? 'warship' : null; // a shape in the dark, close: better not to find out
  if (SHIP_CLASSES[shipClass]?.trader) return 'merchant';
  if (flag !== undefined && world.bots.some((b) => b.shipId === o.id && b.renegade)) return 'pirate';
  if (flag === 'pirates') return 'pirate';
  if (flag !== undefined && world.captainSide === 'navy' && me.nation && me.nation !== 'pirates' && !atWar(me.nation, flag)) return null;
  return 'warship';
}

/** The legends in sight, the nearest first: the Dutchman and her likes, the kraken, a whirlpool. */
function legendsInSight(world: World, me: ShipState, reachM: number): Met[] {
  const lg = world.legends;
  if (!lg) return [];
  const list: Met[] = [];
  const add = (id: number, name: string, x: number, y: number): void => {
    const distance = Math.hypot(x - me.x, y - me.y);
    if (distance <= reachM) list.push({ kind: 'legend', id: -1 - id, name, x, y, distance });
  };
  if (lg.dutchman) add(lg.dutchman.id, 'THE FLYING DUTCHMAN', lg.dutchman.x, lg.dutchman.y);
  if (lg.ghost) add(lg.ghost.id, 'A GHOST SHIP', lg.ghost.x, lg.ghost.y);
  if (lg.kraken) add(lg.kraken.id, 'THE KRAKEN', lg.kraken.x, lg.kraken.y);
  for (const w of lg.whirlpools) add(w.id, 'A WHIRLPOOL', w.x, w.y);
  return list.sort((a, b) => a.distance - b.distance);
}

export interface Circle {
  x: number;
  y: number;
  r: number;
  name: string;
}

/**
 * The circles the helmsman plans round: the villages known to fire on you (order "go round"), and the whirlpools in sight (legends: "evade").
 * A place your route goes to is never closed: you mean to go there.
 */
export function circlesFor(world: World, me: ShipState, points: readonly { x: number; y: number }[], p: OrderParams = ORDERS): Circle[] {
  const o = ordersOf(world, me.id);
  if (!o) return [];
  const list: Circle[] = [];
  const add = (c: Circle): void => {
    if (!points.some((pt) => Math.hypot(pt.x - c.x, pt.y - c.y) <= c.r)) list.push(c);
  };
  if (o.village === 'round') {
    const intel = world.villageIntel?.[sideKey(world, me)] ?? {};
    for (const v of world.villages ?? []) if (intel[v.id]?.shown === v.owner && villageGunCount(v) > 0 && villageHostile(world, v, me)) add({ x: v.x, y: v.y, r: p.villageRoundM, name: v.name });
  }
  if (o.legend === 'evade') for (const w of world.legends?.whirlpools ?? []) if (Math.hypot(w.x - me.x, w.y - me.y) <= p.whirlpoolSeeM) add({ x: w.x, y: w.y, r: p.whirlpoolRoundM, name: 'THE WHIRLPOOL' });
  return list;
}

/** What the orders want of the helmsman now. `route`: nothing special. `callFriends`: send the call for help too. */
export type OrderStep = { act: 'route'; fullSails: boolean; callFriends: boolean } | { act: 'evade'; headingRad: number; callFriends: boolean } | { act: 'stop'; callFriends: boolean };

/** Nearly home: the route ends in a port's safe water close ahead: run in, do not turn away from the best shelter there is. */
function nearlyHome(route: AutoRoute, me: ShipState, p: OrderParams): boolean {
  const end = route.points[route.points.length - 1];
  if (!end || Math.hypot(end.x - me.x, end.y - me.y) > p.portHomeM) return false;
  return PORTS.some((q) => Math.hypot(q.x - end.x, q.y - end.y) <= DAMAGE.port.safeRange);
}

/** End the meeting: the sails go back to what your hand had set, the way is planned afresh from here. */
function endMeeting(route: AutoRoute): void {
  const m = route.meet;
  delete route.meet;
  delete route.legs;
  route.replanSeconds = Infinity;
  route.tack = 0;
  route.tackSeconds = 0;
  if (m?.hand !== undefined && !route.handSails) {
    route.handSails = true;
    route.sailsBack = m.hand;
  }
}

/** Passing a danger he looks this far ahead for land, at least. */
const ORDER_LOOK_M = 150;

/** Does she come after the ship: under way, her bow on us? */
function bowOnUs(o: ShipState, me: ShipState): boolean {
  return o.speed > 1.5 && Math.abs(normalizeAngle(Math.atan2(me.y - o.y, me.x - o.x) - o.headingRad)) < degToRad(40);
}

/**
 * A wide berth: the heading that passes a danger at `berthM`, the nearest to the way he wants to go (`wantRad`), or null when that way is
 * clear of her already. Inside the berth he comes no nearer (her on the beam), but he does not turn back for a ship that is not after him. `side`: the side taken before (kept, so he does not dither).
 */
export function berthHeading(wantRad: number, bearingRad: number, distance: number, berthM: number, side?: 1 | -1): { headingRad: number; side: 1 | -1 } | null {
  const off = distance > berthM ? Math.asin(berthM / distance) : Math.PI / 2;
  const rel = normalizeAngle(wantRad - bearingRad);
  if (Math.abs(rel) >= off) return null;
  const s = side ?? (rel >= 0 ? 1 : -1);
  return { headingRad: normalizeAngle(bearingRad + s * off), side: s };
}

/** One think of the orders for a ship on her route: looks who is there, keeps the meeting in `route.meet`, tells you by `helm` events. */
export function orderStep(world: World, route: AutoRoute, me: ShipState, islands: readonly Island[], dt: number, p: OrderParams = ORDERS): OrderStep {
  const o = ordersOf(world, me.id);
  const params = SHIP_CLASSES[me.shipClass];
  if (!o || !params) return { act: 'route', fullSails: false, callFriends: false };
  if (route.ignore && route.ignore.untilTick <= world.tick) delete route.ignore;

  const ships: Met[] = [];
  for (const s of world.ships) {
    const distance = Math.hypot(s.x - me.x, s.y - me.y);
    if (distance > p.clearM) continue;
    const kind = kindOfShip(world, me, s, distance, p);
    if (kind) ships.push({ kind, id: s.id, x: s.x, y: s.y, distance });
  }
  ships.sort((a, b) => a.distance - b.distance);
  const legends = legendsInSight(world, me, p.legendClearM);

  // The friends (the tick beside the table): called when an armed enemy comes close, and only when somebody would come. Many enemies are one
  // fight: no new call for callAgainSeconds, unless the sea round you was clear in between (your test 22 Dec: a call for every new nearest enemy).
  const armed = ships.find((s) => s.kind !== 'merchant' && s.distance <= p.meetM);
  let callFriends = false;
  if (!ships.some((s) => s.kind !== 'merchant')) delete route.calledTick;
  if (armed && o.friends && (route.calledTick === undefined || world.tick - route.calledTick >= Math.round(p.callAgainSeconds * 30)) && helpWouldCome(world, me)) {
    route.calledTick = world.tick;
    callFriends = true;
  }

  // The meeting going on: still there?
  let meet = route.meet;
  if (meet) {
    const there = [...ships, ...legends].find((s) => s.id === meet!.id);
    if (there) Object.assign(meet, { x: there.x, y: there.y, clear: 0 });
    else meet.clear += dt;
    const order = o[meet.kind];
    if (order !== meet.act || meet.clear >= p.clearSeconds) {
      if (meet.clear >= p.clearSeconds) world.events.push({ type: 'helm', shipId: me.id, what: 'resume' });
      endMeeting(route);
      meet = undefined;
    } else if (meet.act === 'evade' && meet.seconds >= p.evadeMaxSeconds) {
      // she hangs on: running for ever leads nowhere; he makes for the next point under full sail and tells you
      world.events.push({ type: 'helm', shipId: me.id, what: 'persist' });
      route.ignore = { id: meet.id, untilTick: world.tick + Math.round(p.ignoreSeconds * 30) };
      route.nearEnemy = true; // (no second note for the same ship)
      endMeeting(route);
      meet = undefined;
    }
  }

  // A new one?  The nearest danger with an order other than "go".
  if (!meet && !nearlyHome(route, me, p)) {
    const near = [...ships.filter((s) => s.distance <= p.meetM), ...legends.filter((l) => l.distance <= p.legendM && !(l.name === 'A WHIRLPOOL' && o.legend !== 'stop'))]
      .sort((a, b) => a.distance - b.distance)
      .find((s) => o[s.kind] !== 'go' && s.id !== route.ignore?.id);
    if (near) {
      const act = o[near.kind];
      meet = { kind: near.kind, act, id: near.id, x: near.x, y: near.y, seconds: 0, clear: 0, tack: 0, tackSeconds: 0, ...(route.handSails ? { hand: me.sailLevel } : {}) };
      route.meet = meet;
      delete route.handSails; // for the meeting the sails are his (touch them and they are yours again)
      route.tack = 0;
      route.tackSeconds = 0;
      world.events.push({ type: 'helm', shipId: me.id, what: act === 'stop' ? 'alarm' : 'evade', kind: near.kind, ...(near.name ? { island: near.name } : {}), ...(near.id > 0 ? { targetId: near.id } : {}) });
    }
  }
  if (!meet) return { act: 'route', fullSails: !!route.ignore || (!!armed && o[armed.kind] === 'evade'), callFriends };
  if (meet.act === 'stop') return { act: 'stop', callFriends };
  const chaser = world.ships.find((s) => s.id === meet!.id);
  const bearing = Math.atan2(meet.y - me.y, meet.x - me.x);
  const distance = Math.hypot(meet.y - me.y, meet.x - me.x);
  meet.hunted = Math.max(0, Math.min(2 * p.huntedSeconds, (meet.hunted ?? 0) + (chaser && meet.clear === 0 && bowOnUs(chaser, me) ? dt : -dt)));
  if (meet.hunted < p.huntedSeconds) {
    // she minds her own business: round her, on toward the next point
    const to = route.legs?.[0] ?? route.points[0];
    const want = to ? Math.atan2(to.y - me.y, to.x - me.x) : null;
    const look = Math.max(ORDER_LOOK_M, me.speed * 15);
    const good = (h: number): boolean => twaDeg(h, world.wind.fromRad) >= (polarOf(params)?.noGoDeg ?? 0) + 5 && !landAhead(me, params, islands, h, look);
    let way = want === null ? null : berthHeading(want, bearing, distance, p.berthM, meet.side);
    if (way && want !== null && !good(way.headingRad)) {
      // land or the wind's eye on that side: the other one; neither: the route itself (she is not after us; if she comes, he runs)
      const other = berthHeading(want, bearing, distance, p.berthM, way.side === 1 ? -1 : 1);
      way = other && good(other.headingRad) ? other : null;
    }
    if (!way) return { act: 'route', fullSails: true, callFriends };
    meet.side = way.side;
    meet.seconds += 2 * dt; // a ship that only lies in the way is worth half the patience
    return { act: 'evade', headingRad: way.headingRad, callFriends };
  }
  meet.seconds += dt;
  const cp = chaser ? SHIP_CLASSES[chaser.shipClass] : undefined;
  const headingRad = fleeHeading(me, params, world.wind, bearing, islands, chaser && cp ? { ship: chaser, params: cp } : undefined);
  return { act: 'evade', headingRad, callFriends };
}
