// SO-2: the attack of the standing orders. The helmsman lays the ship broadside on at the distance the bots fight at, the bosun fires
// every gun that bears once the guns have settled, with the ammunition you loaded. A struck or beaten ship he brings alongside: the
// boarding stays yours. He fights by the rules the bots follow: no shot into port water, into a hill or through a friend.
// Pure rules: no Phaser, no randomness.
import { aimBearingRel, batteryOrigin, planAimedFire, settleStep } from './aim';
import { normalizeAngle } from './angles';
import { avoidShips, aimPoint, broadsideHeading, headingVia, interceptBearing, landBetween, sailsForSpeed, shotClear } from './bot';
import { hullGap } from './collide';
import { BOARDING, BOTS, FRIEND_FIRE, SHIP_CLASSES } from './data';
import { friendOnLine } from './fireLine';
import { gunsOn, predictLanding } from './guns';
import { brokenOn } from './parts';
import { protectedByPort } from './law';
import { STEP_SECONDS } from './time';
import type { AutoRoute, BotParams, Command, Island, OrderParams, ShipState, World } from './types';

type Meet = NonNullable<AutoRoute['meet']>;
/** What the steering remembers between two thinks (a meeting, or a manoeuvre of ST-3). */
export type SteerMemory = Pick<Meet, 'way' | 'board'>;
/** ... and with the gunners' part (CR-5a: a companion keeps it too). */
export type WorkMemory = Pick<Meet, 'way' | 'board' | 'settle' | 'rel'>;

export interface AttackMove {
  headingRad: number;
  /** The sails he wants, 0..1. */
  sails: number;
  fire?: Command;
}

/** Where to steer for a point: straight, or round the land that lies between. */
export function toward(meet: SteerMemory, me: ShipState, islands: readonly Island[], goal: { x: number; y: number }, p: BotParams): number {
  if (!landBetween(me, islands, goal, p)) {
    delete meet.way;
    return Math.atan2(goal.y - me.y, goal.x - me.x);
  }
  const bot = { route: meet.way } as Parameters<typeof headingVia>[0];
  const h = headingVia(bot, me, islands, goal, p);
  meet.way = bot.route;
  return h;
}

/** The guns: settle on the target while it stays in the arc (GN-3), then a salvo of the guns that bear. */
function gunner(world: World, meet: WorkMemory, me: ShipState, at: { x: number; y: number }, foe: ShipState | undefined, dt: number, islands: readonly Island[] | null): Command | undefined {
  const params = SHIP_CLASSES[me.shipClass];
  if (!params || me.struck || protectedByPort(me) || (foe && protectedByPort(foe))) return undefined;
  const plan = planAimedFire(me, at.x, at.y, foe);
  if (!plan.side || plan.reason === 'arc' || plan.reason === 'range') {
    meet.settle = 0;
    delete meet.rel;
    return undefined;
  }
  const rel = aimBearingRel(me, batteryOrigin(me, params, plan.side), at.x, at.y);
  meet.settle = settleStep(meet.settle ?? 0, dt, meet.rel === undefined ? 0 : rel - meet.rel, me);
  meet.rel = rel;
  if (plan.reason !== 'ok' || meet.settle < 1 || plan.guns.length < Math.ceil((gunsOn(params, plan.side) - brokenOn(me, plan.side)) / 2)) return undefined;
  const lead = foe ? aimPoint(me, foe, predictLanding(me, params, plan.side, STEP_SECONDS).seconds) : at;
  const first = plan.guns[0];
  if (islands && first && !shotClear(me, lead, first.elevDeg, islands)) return undefined;
  if (friendOnLine(world, me, foe?.id ?? -1, lead, FRIEND_FIRE)) return undefined;
  return { type: 'fireAt', shipId: me.id, x: at.x, y: at.y, ...(foe ? { targetId: foe.id } : {}), settle: 1 };
}

/** Lie broadside on to `at`, about `rangeM` off; far off, close in bow first. */
export function broadside(world: World, meet: SteerMemory, me: ShipState, at: { x: number; y: number }, foeSpeed: number, rangeM: number, islands: readonly Island[], p: BotParams): { headingRad: number; sails: number } {
  const params = SHIP_CLASSES[me.shipClass]!;
  const distance = Math.hypot(at.x - me.x, at.y - me.y);
  const bearing = Math.atan2(at.y - me.y, at.x - me.x);
  if (distance > rangeM + 2 * p.rangeBand || landBetween(me, islands, at, p)) return { headingRad: toward(meet, me, islands, at, p), sails: 1 };
  // the side that needs the smaller turn; once chosen it is kept while it stays the better half
  const turn = (s: 'port' | 'starboard'): number => Math.abs(normalizeAngle(broadsideHeading(bearing, distance, s, { ...p, preferredRange: rangeM }) - me.headingRad));
  if (!meet.board || turn(meet.board) > turn(meet.board === 'port' ? 'starboard' : 'port') + Math.PI / 3) meet.board = turn('port') <= turn('starboard') ? 'port' : 'starboard';
  const headingRad = broadsideHeading(bearing, distance, meet.board, { ...p, preferredRange: rangeM });
  return { headingRad, sails: sailsForSpeed(me, params, world, Math.max(p.fightSpeed * 0.6, foeSpeed + p.chaseSpeedMargin), p.minSails) };
}

/** A ship she has struck, or so beaten that another broadside would sink the prize: bring the boats to her. */
export function isBeaten(o: ShipState, p: OrderParams): boolean {
  return !!o.struck || (!!SHIP_CLASSES[o.shipClass]?.trader && o.hull < SHIP_CLASSES[o.shipClass]!.hullPoints * p.takeHullShare);
}

/** The attack on a ship. `at`: where the lookout has her. */
export function attackShip(world: World, meet: Meet, me: ShipState, foe: ShipState, seen: boolean, islands: readonly Island[], dt: number, p: OrderParams, bp: BotParams = BOTS): AttackMove {
  const params = SHIP_CLASSES[me.shipClass]!;
  const at = seen ? foe : { x: meet.x, y: meet.y };
  if (isBeaten(foe, p)) {
    const other = SHIP_CLASSES[foe.shipClass]!;
    const gap = hullGap(me, params, foe, other);
    const headingRad = gap > 60 ? toward(meet, me, islands, interceptPoint(me, foe), bp) : gap > BOARDING.rangeM ? interceptBearing(me, foe, bp) : foe.headingRad;
    return { headingRad, sails: gap > 90 ? 1 : gap > BOARDING.rangeM ? 0.35 : foe.speed > 1 ? 0.25 : 0 };
  }
  const move = broadside(world, meet, me, at, seen ? foe.speed : 0, bp.preferredRange, islands, bp);
  const clear = avoidShips(me, params, world.ships, move.headingRad, bp, -1);
  if (clear !== null) move.headingRad = clear;
  const fire = seen ? gunner(world, meet, me, foe, foe, dt, islands) : undefined;
  return { ...move, ...(fire ? { fire } : {}) };
}

/** Where a slow ship will be shortly, to cut her off. */
function interceptPoint(me: ShipState, o: ShipState): { x: number; y: number } {
  const lead = Math.min(20, Math.hypot(o.x - me.x, o.y - me.y) / Math.max(3, me.speed));
  return { x: o.x + Math.cos(o.headingRad) * o.speed * lead, y: o.y + Math.sin(o.headingRad) * o.speed * lead };
}

/** A gun on the shore: get to the station to seaward of it, then lie broadside on to it, slow, so that the gunners can settle. */
function offShore(world: World, meet: WorkMemory, me: ShipState, at: { x: number; y: number }, station: { x: number; y: number }, rangeM: number, islands: readonly Island[], p: BotParams): { headingRad: number; sails: number } {
  const off = Math.hypot(station.x - me.x, station.y - me.y);
  // (in at 90 m, out again at 180: otherwise she dithers on the edge)
  if (off > (meet.board ? 180 : 90)) {
    delete meet.board;
    return { headingRad: toward(meet, me, islands, station, p), sails: off > 250 ? 1 : 0.6 };
  }
  const bearing = Math.atan2(at.y - me.y, at.x - me.x);
  const distance = Math.hypot(at.x - me.x, at.y - me.y);
  const turn = (s: 'port' | 'starboard'): number => Math.abs(normalizeAngle(broadsideHeading(bearing, distance, s, { ...p, preferredRange: rangeM }) - me.headingRad));
  meet.board ??= turn('port') <= turn('starboard') ? 'port' : 'starboard';
  const params = SHIP_CLASSES[me.shipClass]!;
  return { headingRad: broadsideHeading(bearing, distance, meet.board, { ...p, preferredRange: rangeM }), sails: sailsForSpeed(me, params, world, p.fightSpeed * 0.3, 0.1) };
}

/** The attack on a legend or a village gun: a place, no lead. `station`: where to lie while firing (a village: to seaward of its pier). */
export function attackPlace(world: World, meet: WorkMemory, me: ShipState, at: { x: number; y: number }, rangeM: number, islands: readonly Island[], dt: number, station?: { x: number; y: number }, bp: BotParams = BOTS): AttackMove {
  const move = station ? offShore(world, meet, me, at, station, rangeM, islands, bp) : broadside(world, meet, me, at, 0, rangeM, islands, bp);
  // (a gun stands on the shore: the land check of a ship target would call every shot blocked)
  const fire = gunner(world, meet, me, at, undefined, dt, null);
  return { ...move, ...(fire ? { fire } : {}) };
}

