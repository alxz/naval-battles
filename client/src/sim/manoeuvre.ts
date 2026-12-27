// ST-3: orders to the helmsman against ONE enemy: lie broadside on at 80, 140 or 250 m, get astern of her, or run. He steers and trims
// the sails (touch them and they are yours), the guns stay yours. The order goes before the route from the chart; when it ends, the route goes on.
//
// Getting astern (why it is worth it: sim/rake.ts): a ship that follows in her wake cannot fire, her guns look to the sides. So he goes in
// turns: while the guns load he follows her wake; when a side is loaded he turns across the wake, the broadside flies along her deck, and he
// falls in astern again. From ahead he goes round her side first, not across her guns' best place.
//
// Honest: he knows of her what your lookout sees. Bots use the same way (`sternMove`) when a friend fights the same enemy (sim/bot.ts).
// Pure rules: no Phaser, no randomness. Numbers: data/orders.json `man`.
import { degToRad, normalizeAngle } from './angles';
import { broadside, toward } from './attack';
import type { SteerMemory } from './attack';
import { boardingOf } from './boarding';
import { broadsideHeading, fleeHeading, sailsForSpeed } from './bot';
import { BOTS, ORDERS, SHIP_CLASSES } from './data';
import { reloadLeft } from './guns';
import { contactOf } from './perception';
import type { AutoRoute, BotParams, Island, ManParams, Manoeuvre, ShipState, Side, World } from './types';

export const MANOEUVRES: readonly Manoeuvre[] = ['near', 'mid', 'far', 'stern', 'away'];

/** How far off an order wants her (null: it is not about a distance). */
export function stationM(order: Manoeuvre, p: ManParams = ORDERS.man): number | null {
  return order === 'near' ? p.nearM : order === 'mid' ? p.midM : order === 'far' ? p.farM : null;
}

const inSight = (world: World, me: ShipState, foe: ShipState): boolean => !world.sight || !!contactOf(world, me.id, foe.id)?.visible;

/** May the helmsman take an order against her? */
export function canManoeuvre(world: World, me: ShipState, foe: ShipState | undefined, p: ManParams = ORDERS.man): boolean {
  return !!foe && foe.id !== me.id && !me.sunk && !me.struck && !foe.sunk && !foe.struck && !foe.prizeOf && !boardingOf(world, me.id) && Math.hypot(foe.x - me.x, foe.y - me.y) <= p.giveM && inSight(world, me, foe);
}

/** The command: the order takes the helm; a route from the chart waits behind it, a course by a click is over. */
export function startManoeuvre(world: World, me: ShipState, order: Manoeuvre, targetId: number): boolean {
  const foe = world.ships.find((s) => s.id === targetId);
  if (!MANOEUVRES.includes(order) || !foe || !canManoeuvre(world, me, foe)) return false;
  const old = world.routes?.find((r) => r.shipId === me.id);
  const route: AutoRoute = old && old.course === undefined ? old : { shipId: me.id, points: [], tack: 0, tackSeconds: 0, known: old?.known ?? [] };
  delete route.meet;
  delete route.handSails;
  route.man = { order, targetId, x: foe.x, y: foe.y, lost: 0, tack: 0, tackSeconds: 0 };
  world.routes = [...(world.routes ?? []).filter((r) => r.shipId !== me.id), route];
  world.events.push({ type: 'manoeuvre', shipId: me.id, targetId, order, what: 'start' });
  return true;
}

export interface ManMove {
  headingRad: number;
  sails: number;
}

/** Where a ship lies as seen from the stern of another: 0 = right in her wake, PI = right ahead. */
export function offWake(me: Pick<ShipState, 'x' | 'y'>, foe: Pick<ShipState, 'x' | 'y' | 'headingRad'>): number {
  return Math.abs(normalizeAngle(Math.atan2(me.y - foe.y, me.x - foe.x) - foe.headingRad - Math.PI));
}

/** Get astern of her: round her side, up her wake, and across it with a loaded side. */
export function sternMove(world: World, memory: SteerMemory, me: ShipState, foe: ShipState, islands: readonly Island[], p: ManParams = ORDERS.man, bp: BotParams = BOTS): ManMove {
  const params = SHIP_CLASSES[me.shipClass]!;
  const distance = Math.hypot(foe.x - me.x, foe.y - me.y);
  const bearing = Math.atan2(foe.y - me.y, foe.x - me.x);
  const off = offWake(me, foe);
  const pace = (mps: number): number => sailsForSpeed(me, params, world, mps, bp.minSails);
  if (off <= degToRad(p.sternArcDeg) && distance <= p.sternReachM) {
    const loaded = (['port', 'starboard'] as const).filter((s) => reloadLeft(me, s) <= p.readySeconds);
    if (loaded.length > 0) {
      const own = { ...bp, preferredRange: p.sternM };
      const turn = (s: Side): number => Math.abs(normalizeAngle(broadsideHeading(bearing, distance, s, own) - me.headingRad));
      const board = memory.board && loaded.includes(memory.board) ? memory.board : loaded.reduce((a, b) => (turn(a) <= turn(b) ? a : b));
      memory.board = board;
      return { headingRad: broadsideHeading(bearing, distance, board, own), sails: pace(Math.max(bp.fightSpeed * 0.6, foe.speed)) };
    }
  }
  delete memory.board;
  // the point astern of where she will be; from ahead or abeam first the point on her quarter, on the side he is on
  const lead = Math.min(p.leadMaxSeconds, distance / Math.max(4, me.speed));
  const ux = Math.cos(foe.headingRad);
  const uy = Math.sin(foe.headingRad);
  const across = (me.y - foe.y) * ux - (me.x - foe.x) * uy; // > 0: to starboard of her
  const round = off > Math.PI / 2 - 0.35 ? (across >= 0 ? 1 : -1) * p.sideM : 0;
  const goal = { x: foe.x + ux * (foe.speed * lead - p.sternM) - uy * round, y: foe.y + uy * (foe.speed * lead - p.sternM) + ux * round };
  const left = Math.hypot(goal.x - me.x, goal.y - me.y);
  return { headingRad: toward(memory, me, islands, goal, bp), sails: left > 60 ? 1 : pace(foe.speed + bp.chaseSpeedMargin) };
}

/** One think of the manoeuvre of a route: what the helm and the sails do; null: it is over (the event tells why). */
export function stepManoeuvre(world: World, route: AutoRoute, me: ShipState, islands: readonly Island[], dt: number, p: ManParams = ORDERS.man, bp: BotParams = BOTS): ({ act: 'attack'; callFriends: false; fire?: undefined } & ManMove) | { act: 'evade'; headingRad: number; callFriends: false } | null {
  const man = route.man!;
  const foe = world.ships.find((s) => s.id === man.targetId);
  const params = SHIP_CLASSES[me.shipClass];
  const end = (what: 'lost' | 'free' | 'done' | 'aground'): null => {
    delete route.man;
    delete route.legs; // the way to the next point is planned afresh from here
    route.replanSeconds = Infinity;
    world.events.push({ type: 'manoeuvre', shipId: me.id, targetId: man.targetId, order: man.order, what });
    return null;
  };
  if (!params || me.aground) return end('aground');
  if (!foe || foe.sunk || foe.struck || foe.prizeOf || boardingOf(world, me.id)) return end('done');
  if (inSight(world, me, foe)) Object.assign(man, { x: foe.x, y: foe.y, lost: 0 });
  else man.lost += dt;
  const away = man.order === 'away';
  if (man.lost >= p.lostSeconds) return end(away ? 'free' : 'lost');
  const distance = Math.hypot(man.x - me.x, man.y - me.y);
  if (away) {
    if (distance >= p.freeM) return end('free');
    const fp = SHIP_CLASSES[foe.shipClass];
    return { act: 'evade', headingRad: fleeHeading(me, params, world.wind, Math.atan2(man.y - me.y, man.x - me.x), islands, man.lost === 0 && fp ? { ship: foe, params: fp } : undefined), callFriends: false };
  }
  const seen = man.lost === 0 ? foe : { ...foe, x: man.x, y: man.y, speed: 0 };
  const range = stationM(man.order, p);
  const move = range === null ? sternMove(world, man, me, seen, islands, p, bp) : broadside(world, man, me, seen, seen.speed, range, islands, bp);
  if (range !== null && distance <= range + 2 * bp.rangeBand) {
    // Side by side he holds his place with the sails: she draws ahead (m along her course): more sail; he does: less.
    const ahead = (seen.x - me.x) * Math.cos(seen.headingRad) + (seen.y - me.y) * Math.sin(seen.headingRad);
    const together = Math.cos(me.headingRad - seen.headingRad) > 0.3;
    if (together) move.sails = sailsForSpeed(me, params, world, Math.max(1.5, seen.speed + Math.max(-p.gainMps, Math.min(p.gainMps, ahead / p.gainM))), bp.minSails);
  }
  return { act: 'attack', callFriends: false, ...move };
}
