// E1-4 (arena 5150, 15 Dec: a caravel lay wedged at the pier of Tortuga for 25 minutes): the last resort when a bot's own
// working free (sim/bot.ts) does not work: after `towFreeSeconds` in a row aground the boats of the nearest port tow it to
// the nearest open water. No random numbers.
// AG-1 (your log 24 Dec: 113 s and 145 s aground): a captain gets the same help, but he has to call for it: after
// `offerSeconds` aground the command `callBoats` sets his boats to pull, and `towSeconds` later the ship is in open water.

import { STEPS_PER_SECOND } from './time';
import { boardingOf } from './boarding';
import { isHuman } from './captains';
import { BOTS, DAMAGE, ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { nearestOpenWater } from './spawn';
import type { BotParams, DamageParams, ShipState, World } from './types';

const TOW_RADIUS_M = 1600;
const TOW_MARGIN_M = 60; // E1-4c: the boats tow her well clear of the quay (arena 1526: towed to 49 m from a quay ship, a fluyt stuck again)

type AgroundParams = DamageParams['aground'];

/** The captain's men are on land (a village landing or a dig): the ship must not be moved from under them. */
function partyAshore(world: World, shipId: number): boolean {
  return !!world.landings?.some((l) => l.shipId === shipId) || !!world.treasure?.digs.some((d) => d.shipId === shipId);
}

/** May this captain call his boats now? */
export function boatsOffered(world: World, ship: ShipState, p: AgroundParams = DAMAGE.aground): boolean {
  if (!isHuman(world, ship.id) || ship.sunk || ship.struck || ship.towSteps !== undefined) return false;
  if ((ship.groundedSteps ?? 0) < Math.round(p.offerSeconds * STEPS_PER_SECOND)) return false;
  return !boardingOf(world, ship.id) && !partyAshore(world, ship.id);
}

export function callBoats(world: World, ship: ShipState, p: AgroundParams = DAMAGE.aground): boolean {
  if (!boatsOffered(world, ship, p)) return false;
  ship.towSteps = 0;
  world.events.push({ type: 'boatsCalled', shipId: ship.id, seconds: Math.round((ship.groundedSteps ?? 0) / STEPS_PER_SECOND) });
  return true;
}

/** Whole seconds until the boats have her off, or null when they are not pulling. */
export function boatsLeftSeconds(ship: ShipState, p: AgroundParams = DAMAGE.aground): number | null {
  return ship.towSteps === undefined ? null : Math.max(0, Math.ceil(p.towSeconds - ship.towSteps / STEPS_PER_SECOND));
}

function forget(ship: ShipState): void {
  delete ship.groundedSteps;
  delete ship.clearSteps;
  delete ship.towSteps;
}

/** Move the ship to the nearest open water. False if there is none within reach. */
function towToOpenWater(world: World, ship: ShipState, seconds: number): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  const spot = params ? nearestOpenWater(ship.x, ship.y, params, ISLANDS, WORLD, TOW_RADIUS_M, TOW_MARGIN_M) ?? nearestOpenWater(ship.x, ship.y, params, ISLANDS, WORLD, TOW_RADIUS_M) : null;
  if (!spot) return false;
  world.events.push({ type: 'towedFree', shipId: ship.id, x: ship.x, y: ship.y, toX: spot.x, toY: spot.y, seconds });
  ship.x = spot.x;
  ship.y = spot.y;
  ship.speed = 0;
  ship.aground = false;
  return true;
}

function stepCaptain(world: World, ship: ShipState, p: AgroundParams): void {
  if (ship.sunk || ship.struck) return forget(ship);
  if (!ship.aground) {
    if (ship.groundedSteps === undefined) return;
    ship.clearSteps = (ship.clearSteps ?? 0) + 1;
    if (ship.clearSteps >= Math.round(p.clearSeconds * STEPS_PER_SECOND)) forget(ship);
    return;
  }
  delete ship.clearSteps;
  ship.groundedSteps = (ship.groundedSteps ?? 0) + 1;
  if (ship.towSteps === undefined) return;
  if (boardingOf(world, ship.id) || partyAshore(world, ship.id)) {
    delete ship.towSteps;
    return;
  }
  ship.towSteps++;
  if (ship.towSteps < Math.round(p.towSeconds * STEPS_PER_SECOND)) return;
  const aground = Math.round(ship.groundedSteps / STEPS_PER_SECOND);
  forget(ship);
  if (!towToOpenWater(world, ship, aground)) return;
  // She lies still with her sails in, and no old course drives her back onto the same shore.
  ship.sailLevel = 0;
  if (world.routes) world.routes = world.routes.filter((r) => r.shipId !== ship.id);
}

export function stepTowFree(world: World, p: BotParams = BOTS, a: AgroundParams = DAMAGE.aground): void {
  const limit = Math.round(p.towFreeSeconds * STEPS_PER_SECOND);
  for (const ship of world.ships) {
    if (isHuman(world, ship.id)) {
      stepCaptain(world, ship, a);
      continue;
    }
    if (ship.sunk || !ship.aground || !world.bots.some((b) => b.shipId === ship.id)) {
      forget(ship);
      continue;
    }
    ship.groundedSteps = (ship.groundedSteps ?? 0) + 1;
    if (ship.groundedSteps < limit) continue;
    delete ship.groundedSteps;
    towToOpenWater(world, ship, p.towFreeSeconds);
  }
}
