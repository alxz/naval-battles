// SO-1 (your idea 22 Dec): the standing orders of the helmsman. While the autopilot follows a route from the chart, the ship meets others:
// your orders say what he does with each kind of meeting, without asking you.
//   go     keep the route (a warship close by still takes a quarter of the sails, F13);
//   evade  full sails and a wide berth: round her at berthM, on toward the next point; if she comes after the ship, straight away from her;
//   stop   furl the sails and ring the bell (legends only); under way again when the danger is gone.
// A village that would fire on you, and a whirlpool, stand still: he plans the way round them (circles closed on his grid, sim/helm.ts).
// Honest: he judges by what your lookout sees (the class, the flag SHOWN), so a false flag fools him too. Your hand on the helm ends the
// route and with it the meeting; a course by a click (HC-1) is your own steering, no order touches it.
//   attack SO-2: he lies broadside on and the bosun fires (sim/attack.ts); below attackHullShare of your hull he breaks off and
//          evades; a struck or beaten ship he brings alongside, the boarding is yours. A village: he silences its guns.
// Pure rules: no Phaser, no randomness.
import { STEPS_PER_SECOND } from './time';
import { nearestHead } from './hydra';
import { sideOfCaptain } from './captains';
import { isFree, neutralTo } from './career';
import { attackPlace, attackShip, isBeaten } from './attack';
import type { AttackMove } from './attack';
import { fleeHeading, landAhead, landBetween } from './bot';
import { boardingOf } from './boarding';
import { distanceToLand } from './land';
import { protectedByPort } from './law';
import { degToRad, normalizeAngle, twaDeg } from './angles';
import { BOTS, DAMAGE, ISLANDS, ORDERS, polarOf, SHIP_CLASSES } from './data';
import { PORTS } from './port';
import { atWar } from './relations';
import { helpWouldCome } from './friends';
import { contactOf } from './perception';
import { gunsWorking, villageGunCount, sideKey } from './villages';
import { seawardRad, villageGunSpots, villageHostile } from './villageGuns';
import type { AutoRoute, Island, MeetKind, OrderAct, OrderParams, ShipState, StandingOrders, VillageAct, Village, World } from './types';

/** What each row of the table may hold today (SO-3 adds the escort). */
export const ORDER_CHOICES: Readonly<Record<MeetKind, readonly OrderAct[]>> = {
  merchant: ['go', 'attack'],
  warship: ['go', 'evade', 'attack'],
  pirate: ['go', 'evade', 'attack'],
  legend: ['go', 'evade', 'stop', 'attack'],
};
export const VILLAGE_CHOICES: readonly VillageAct[] = ['round', 'go', 'silence', 'land'];

export type OrderPreset = 'careful' | 'route' | 'hunter';

/** The three ready sets on top of the table. Careful is the default. */
export const ORDER_PRESETS: Readonly<Record<OrderPreset, Omit<StandingOrders, 'shipId'>>> = {
  careful: { merchant: 'go', warship: 'evade', pirate: 'evade', legend: 'evade', village: 'round', friends: true },
  route: { merchant: 'go', warship: 'go', pirate: 'go', legend: 'go', village: 'round', friends: false },
  hunter: { merchant: 'attack', warship: 'attack', pirate: 'attack', legend: 'attack', village: 'silence', friends: true },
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
    village: VILLAGE_CHOICES.find((a) => a === o['village']) ?? d.village,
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
  if (neutralTo(world, me, o)) return null; // CR-0: at peace with the free captain
  if (flag === 'pirates') return 'pirate';
  if (flag !== undefined && (sideOfCaptain(world, me.id) ?? world.captainSide) === 'navy' && me.nation && me.nation !== 'pirates' && !atWar(me.nation, flag)) return null;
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
  const head = lg.hydra && nearestHead(lg.hydra, me); // HYD-1: the guns want a head, not the water between them
  if (lg.hydra) add(lg.hydra.id, 'THE HYDRA', head?.x ?? lg.hydra.x, head?.y ?? lg.hydra.y);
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
  // (SO-2: an order to silence them: round all the same when your hull is too weak for the fight)
  const weak = me.hull < (SHIP_CLASSES[me.shipClass]?.hullPoints ?? 0) * p.attackHullShare;
  if (o.village === 'round' || (o.village !== 'go' && weak)) for (const v of hostileVillages(world, me)) add({ x: v.x, y: v.y, r: p.villageRoundM, name: v.name });
  if (o.legend === 'evade') for (const w of world.legends?.whirlpools ?? []) if (Math.hypot(w.x - me.x, w.y - me.y) <= p.whirlpoolSeeM) add({ x: w.x, y: w.y, r: p.whirlpoolRoundM, name: 'THE WHIRLPOOL' });
  return list;
}

/** The villages you know to fire on you. */
function hostileVillages(world: World, me: ShipState): Village[] {
  const intel = world.villageIntel?.[sideKey(world, me)] ?? {};
  return (world.villages ?? []).filter((v) => intel[v.id]?.shown === v.owner && villageGunCount(v) > 0 && villageHostile(world, v, me));
}

/** What the orders want of the helmsman now. `route`: nothing special. `callFriends`: send the call for help too. */
export type OrderStep = { act: 'route'; fullSails: boolean; callFriends: boolean } | { act: 'evade'; headingRad: number; callFriends: boolean } | { act: 'stop'; callFriends: boolean } | ({ act: 'attack'; callFriends: boolean } & AttackMove);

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

/** May the bosun fire on her at all? A navy captain leaves the traders of nations at peace alone. */
function lawfulPrey(world: World, me: ShipState, foe: ShipState): boolean {
  if (isFree(world, me.id)) return !neutralTo(world, me, foe); // CR-0: the bosun makes no new enemies for you
  if ((sideOfCaptain(world, me.id) ?? world.captainSide) !== 'navy' || !me.nation || me.nation === 'pirates') return true;
  const flag = world.sight ? contactOf(world, me.id, foe.id)?.nation : foe.nation;
  return flag !== undefined && (flag === 'pirates' || atWar(me.nation, flag));
}

/** What he does at this meeting: an attack he may not (or can no longer) make turns into "evade" (a merchant: "go"). */
function actFor(world: World, me: ShipState, o: StandingOrders, kind: MeetKind, id: number, name: string | undefined, p: OrderParams): OrderAct {
  const order = o[kind];
  if (order !== 'attack') return order;
  const fallback: OrderAct = kind === 'merchant' ? 'go' : 'evade';
  if (me.hull < (SHIP_CLASSES[me.shipClass]?.hullPoints ?? 0) * p.attackHullShare) return fallback;
  if (kind === 'legend') return name === 'A WHIRLPOOL' || (world.legends?.ghost?.kind === 'omen' && id === -1 - world.legends.ghost.id) ? 'evade' : 'attack';
  const foe = world.ships.find((s) => s.id === id);
  return foe && !protectedByPort(foe) && lawfulPrey(world, me, foe) ? 'attack' : fallback;
}

/** The village to silence now: known to fire on you, with a gun still working, close enough. */
function villageToSilence(world: World, me: ShipState, route: AutoRoute, o: StandingOrders, p: OrderParams, islands: readonly Island[]): Village | undefined {
  if (o.village !== 'silence' && o.village !== 'land') return undefined;
  if (me.hull < (SHIP_CLASSES[me.shipClass]?.hullPoints ?? 0) * p.attackHullShare) return undefined;
  // only with open water to the place he would fire from: working round a headland to get there led him miles away
  return hostileVillages(world, me).find((v) => {
    if (-1000 - v.id === route.ignore?.id || gunsWorking(v, world.tick) === 0 || Math.hypot(v.pierX - me.x, v.pierY - me.y) > p.villageSeeM) return false;
    return !landBetween(me, islands, stationOff(villageGunSpots(v)[0]!, seawardRad(v), p, islands));
  });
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
  if (armed && o.friends && (route.calledTick === undefined || world.tick - route.calledTick >= Math.round(p.callAgainSeconds * STEPS_PER_SECOND)) && helpWouldCome(world, me)) {
    route.calledTick = world.tick;
    callFriends = true;
  }

  const finish = (ignoreId?: number): void => {
    if (ignoreId !== undefined) route.ignore = { id: ignoreId, untilTick: world.tick + Math.round(p.ignoreSeconds * STEPS_PER_SECOND) };
    endMeeting(route);
    meet = undefined;
  };
  const tell = (what: 'attack' | 'breakoff' | 'alongside' | 'silenced' | 'giveUp' | 'resume' | 'persist', extra: { island?: string; kind?: MeetKind; targetId?: number } = {}): void => {
    world.events.push({ type: 'helm', shipId: me.id, what, ...extra });
  };
  const weak = me.hull < params.hullPoints * p.attackHullShare;

  // The meeting going on: still there?
  let meet = route.meet;
  if (meet && meet.kind === 'village') {
    const v = world.villages?.find((q) => q.id === -1000 - meet!.id);
    if (!v || (o.village !== 'silence' && o.village !== 'land') || !villageHostile(world, v, me)) finish();
    else if (Math.hypot(v.pierX - me.x, v.pierY - me.y) > p.villageSeeM + 250) {
      tell('giveUp');
      finish(meet.id);
    } else if (weak) {
      tell('breakoff');
      finish(meet.id);
    } else if (gunsWorking(v, world.tick) === 0 && meet.alongside === undefined) {
      tell('silenced', { island: v.name });
      if (o.village === 'silence') finish(meet.id);
      else meet.alongside = 0;
    } else if (meet.alongside === undefined && (meet.seconds = gunsWorking(v, world.tick) < (meet.left ?? 9) ? 0 : meet.seconds + dt, (meet.left = gunsWorking(v, world.tick)), meet.seconds >= p.attackMaxSeconds)) {
      tell('giveUp');
      finish(meet.id);
    } else if ((meet.alongside ?? 0) >= p.alongsideSeconds) finish(meet.id);
  } else if (meet) {
    const there = [...ships, ...legends].find((s) => s.id === meet!.id);
    if (there) Object.assign(meet, { x: there.x, y: there.y, clear: 0 });
    else meet.clear += dt;
    // SO-2: a struck or beaten ship you meant to take stays the meeting, though the lookout lists her as no danger any more
    const prey = meet.act === 'attack' && meet.id > 0 ? world.ships.find((s) => s.id === meet!.id) : undefined;
    const beaten = !!prey && !prey.sunk && !prey.prizeOf && isBeaten(prey, p);
    if (beaten && prey) Object.assign(meet, { x: prey.x, y: prey.y, clear: 0 });
    const order = o[meet.kind as MeetKind];
    // another danger with an order to evade, nearer than the ship he is after: that one first
    const worse = meet.act === 'attack' && !!there && ships.some((s) => s.id !== meet!.id && s.distance < Math.min(p.meetM, there.distance) && o[s.kind] === 'evade');
    if (meet.act === 'attack' && !meet.broke && weak) {
      tell('breakoff');
      meet.broke = true;
      if (meet.kind === 'merchant') finish(meet.id);
      else Object.assign(meet, { act: 'evade', seconds: 0 });
    } else if (meet.act === 'attack' && meet.id > 0 && (!prey || prey.sunk || prey.prizeOf)) {
      tell('resume');
      finish();
    } else if ((!meet.broke && order !== meet.act) || worse || meet.clear >= p.clearSeconds) {
      if (meet.clear >= p.clearSeconds) tell('resume');
      finish();
    } else if (meet.act === 'attack') {
      if (beaten) {
        if (meet.alongside === undefined) {
          meet.alongside = 0;
          tell('alongside', { targetId: meet.id });
        } else if ((meet.alongside += dt) >= p.alongsideSeconds) finish(meet.id);
      } else {
        meet.seconds = Math.hypot(meet.x - me.x, meet.y - me.y) <= p.attackReachM ? 0 : meet.seconds + dt;
        if (meet.seconds >= p.attackMaxSeconds || (prey && protectedByPort(prey))) {
          tell('giveUp');
          finish(meet.id);
        }
      }
    } else if (meet.act === 'evade' && meet.seconds >= p.evadeMaxSeconds) {
      // she hangs on: running for ever leads nowhere; he makes for the next point under full sail and tells you
      tell('persist');
      route.nearEnemy = true; // (no second note for the same ship)
      finish(meet.id);
    }
  }

  // A new one?  The nearest danger with an order other than "go"; then a village to silence.
  if (!meet && !nearlyHome(route, me, p)) {
    const near = [...ships.filter((s) => s.distance <= p.meetM), ...legends.filter((l) => l.distance <= p.legendM && !(l.name === 'A WHIRLPOOL' && o.legend !== 'stop'))]
      .sort((a, b) => a.distance - b.distance)
      .map((s) => ({ ...s, act: actFor(world, me, o, s.kind, s.id, s.name, p) }))
      .find((s) => s.act !== 'go' && s.id !== route.ignore?.id);
    const village = near ? undefined : villageToSilence(world, me, route, o, p, islands);
    if (near || village) {
      meet = { kind: near ? near.kind : 'village', act: near ? near.act : 'attack', id: near ? near.id : -1000 - village!.id, x: near ? near.x : village!.x, y: near ? near.y : village!.y, seconds: 0, clear: 0, tack: 0, tackSeconds: 0, ...(route.handSails ? { hand: me.sailLevel } : {}) };
      if (near && o[near.kind] === 'attack' && near.act !== 'attack') meet.broke = true; // no attack with this hull or on her: the meeting stays an evasion
      route.meet = meet;
      delete route.handSails; // for the meeting the sails are his (touch them and they are yours again)
      route.tack = 0;
      route.tackSeconds = 0;
      const act = meet.act;
      world.events.push({ type: 'helm', shipId: me.id, what: act === 'stop' ? 'alarm' : act === 'attack' ? 'attack' : 'evade', ...(near ? { kind: near.kind } : {}), ...(near?.name ? { island: near.name } : village ? { island: village.name } : {}), ...(near && near.id > 0 ? { targetId: near.id } : {}) });
    }
  }
  if (!meet) return { act: 'route', fullSails: !!route.ignore || (!!armed && o[armed.kind] === 'evade'), callFriends };
  if (meet.act === 'stop') return { act: 'stop', callFriends };
  if (meet.act === 'attack') return { act: 'attack', callFriends, ...attackMove(world, meet, me, islands, dt, p) };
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

/** Where he lies to fire on a gun: open water to seaward of it, straight off if it can be, else a little to one side or nearer. */
export function stationOff(spot: { x: number; y: number }, outRad: number, p: OrderParams = ORDERS, islands: readonly Island[] = ISLANDS): { x: number; y: number } {
  const at = (deg: number, m: number): { x: number; y: number } => ({ x: spot.x + Math.cos(outRad + degToRad(deg)) * m, y: spot.y + Math.sin(outRad + degToRad(deg)) * m });
  let best = at(0, p.villageStandM);
  let room = -Infinity;
  for (const m of [p.villageStandM, p.villageStandM - 40, p.villageStandM + 30]) {
    for (const deg of [0, 30, -30, 55, -55]) {
      const q = at(deg, m);
      const clear = distanceToLand(q.x, q.y, islands).distance;
      if (clear >= p.villageRoomM) return q;
      if (clear > room) [best, room] = [q, clear];
    }
  }
  return best;
}

/** SO-2: the helm and the guns in an attack: a ship, a legend, or the guns of a village. */
function attackMove(world: World, meet: NonNullable<AutoRoute['meet']>, me: ShipState, islands: readonly Island[], dt: number, p: OrderParams): AttackMove {
  if (meet.kind === 'village') {
    const v = world.villages!.find((q) => q.id === -1000 - meet.id)!;
    const out = seawardRad(v);
    if (meet.alongside !== undefined) {
      // the guns are silent and you asked to be told: off the pier, sails furled, the boats are yours to send
      const off = { x: v.pierX + Math.cos(out) * 30, y: v.pierY + Math.sin(out) * 30 };
      const d = Math.hypot(off.x - me.x, off.y - me.y);
      meet.alongside += dt;
      return { headingRad: Math.atan2(off.y - me.y, off.x - me.x), sails: d > 90 ? 0.5 : d > 30 ? 0.2 : 0 };
    }
    const spot = villageGunSpots(v).slice(0, villageGunCount(v)).find((_s, i) => (v.gunDownUntil?.[i] ?? 0) <= world.tick)!;
    const station = stationOff(spot, out, p);
    return attackPlace(world, meet, me, spot, p.villageStandM, islands, dt, station);
  }
  const foe = meet.id > 0 ? world.ships.find((s) => s.id === meet.id) : undefined;
  if (foe && !boardingOf(world, me.id)) return attackShip(world, meet, me, foe, meet.clear === 0, islands, dt, p);
  if (foe) return { headingRad: me.headingRad, sails: 0 }; // grappled: the boarding has the ships
  return attackPlace(world, meet, me, meet, BOTS.preferredRange, islands, dt);
}
