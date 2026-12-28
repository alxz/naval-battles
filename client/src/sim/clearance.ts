// NAV-1 (developer, 25 Dec): "the autopilot goes round islands but keeps running into other ships". A helmsman looks not at where a ship IS
// but at where both ships WILL BE: for the next lookSeconds he moves the two hulls on, second by second, and sees how close they come.
// If too close, he tries the headings to both sides of his course and takes the nearest one that is clear of ships and land. Bots use it too.
import { touchesLand } from './land';
import { degToRad, normalizeAngle, twaDeg } from './angles';
import { landAhead } from './bot';
import { hullGap } from './collide';
import { AUTOPILOT, polarOf, SHIP_CLASSES } from './data';
import { steerShare } from './step';
import { STEP_SECONDS } from './time';
import type { ClearParams, Dodge, Island, ShipParams, ShipState, World } from './types';

/** How a heading does: the least room (m) it leaves beyond what is asked; 0 or more is clear. */
export function roomOn(ship: ShipState, params: ShipParams, others: readonly ShipState[], headingRad: number, p: ClearParams = AUTOPILOT.clear): number {
  const me = { ...ship };
  const turn = params.turnRate * steerShare(ship, params) * p.stepSeconds;
  const them = others.map((o) => ({ ...o }));
  const gaps = them.map((o) => hullGap(me, params, o, SHIP_CLASSES[o.shipClass]!));
  let least = Infinity;
  for (let t = p.stepSeconds; t <= p.lookSeconds; t += p.stepSeconds) {
    const off = normalizeAngle(headingRad - me.headingRad);
    me.headingRad = normalizeAngle(me.headingRad + Math.max(-turn, Math.min(turn, off)));
    me.x += Math.cos(me.headingRad) * me.speed * p.stepSeconds;
    me.y += Math.sin(me.headingRad) * me.speed * p.stepSeconds;
    them.forEach((o, i) => {
      o.x += Math.cos(o.headingRad) * o.speed * p.stepSeconds;
      o.y += Math.sin(o.headingRad) * o.speed * p.stepSeconds;
      // Hulls that are closer than roomM already need not jump apart: the gap must open by openMps.
      const asked = Math.min(p.roomM, gaps[i]! + p.openMps * t);
      least = Math.min(least, hullGap(me, params, o, SHIP_CLASSES[o.shipClass]!) - asked);
    });
  }
  return least;
}

/** Does the turn itself onto this heading touch a shore? (A long ship swings wide: looking straight ahead from here is not enough.) */
function turnsAshore(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, p: ClearParams): boolean {
  if (islands.length === 0) return false;
  const me = { ...ship };
  const fat: ShipParams = { ...params, length: params.length + 2 * p.landRoomM, beam: params.beam + 2 * p.landRoomM };
  const turn = params.turnRate * steerShare(ship, params) * p.stepSeconds;
  for (let t = p.stepSeconds; t <= p.landLookSeconds; t += p.stepSeconds) {
    const off = normalizeAngle(headingRad - me.headingRad);
    me.headingRad = normalizeAngle(me.headingRad + Math.max(-turn, Math.min(turn, off)));
    me.x += Math.cos(me.headingRad) * me.speed * p.stepSeconds;
    me.y += Math.sin(me.headingRad) * me.speed * p.stepSeconds;
    if (touchesLand(me, fat, islands)) return true;
  }
  return false;
}

/** The ships that can come close within the look. */
function near(ship: ShipState, params: ShipParams, world: World, ignoreId: number | undefined, p: ClearParams): ShipState[] {
  return world.ships.filter((o) => {
    const op = SHIP_CLASSES[o.shipClass];
    if (!op || o.id === ship.id || o.id === ignoreId || o.sunk) return false;
    if (world.boardings?.some((b) => (b.attackerId === ship.id && b.defenderId === o.id) || (b.attackerId === o.id && b.defenderId === ship.id))) return false; // roped together
    return Math.hypot(o.x - ship.x, o.y - ship.y) <= (ship.speed + o.speed) * p.lookSeconds + (params.length + op.length) / 2 + p.roomM;
  });
}

/**
 * The heading nearest to `wantRad` that runs into nobody; null when the wanted one is clear. `memory` keeps the side he took for a while, so that he does
 * not dither. `cornered`: no heading is clear: the one with the most room, and it is time to take sail in.
 */
export function clearHeading(world: World, ship: ShipState, params: ShipParams, wantRad: number, islands: readonly Island[], memory: { dodge?: Dodge }, ignoreId?: number, p: ClearParams = AUTOPILOT.clear): { headingRad: number; cornered: boolean } | null {
  const others = near(ship, params, world, ignoreId, p);
  if (memory.dodge && memory.dodge.untilTick <= world.tick) delete memory.dodge;
  if (others.length === 0 || roomOn(ship, params, others, wantRad, p) >= 0) return null;
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  const look = Math.max(p.landLookM, ship.speed * p.landLookSeconds);
  let best: { headingRad: number; side: 1 | -1 } | null = null;
  let bestCost = Infinity;
  let last: { headingRad: number; side: 1 | -1 } | null = null;
  let mostRoom = -Infinity;
  for (let off = p.stepDeg; off <= p.maxOffDeg; off += p.stepDeg) {
    for (const side of [1, -1] as const) {
      const headingRad = normalizeAngle(wantRad + side * degToRad(off));
      const irons = twaDeg(headingRad, world.wind.fromRad) < noGo;
      const cost = off + (irons ? p.ironsCostDeg : 0) + (memory.dodge && memory.dodge.side !== side ? p.otherSideCostDeg : 0);
      if (best && cost >= bestCost) continue;
      if (landAhead(ship, params, islands, headingRad, look) || turnsAshore(ship, params, islands, headingRad, p)) continue;
      const room = roomOn(ship, params, others, headingRad, p);
      if (room >= 0) {
        best = { headingRad, side };
        bestCost = cost;
      } else if (room > mostRoom) {
        mostRoom = room;
        last = { headingRad, side };
      }
    }
  }
  const way = best ?? last;
  if (!way) return { headingRad: wantRad, cornered: true }; // land on every side: only the sails help
  memory.dodge = { side: way.side, untilTick: world.tick + Math.round(p.holdSeconds / STEP_SECONDS) };
  return { headingRad: way.headingRad, cornered: best === null };
}
