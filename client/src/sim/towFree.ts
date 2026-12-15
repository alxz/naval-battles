// E1-4 (arena 5150, 15 Dec: a caravel lay wedged at the pier of Tortuga for 25 minutes): the last resort when a bot's own
// working free (sim/bot.ts) does not work: after `towFreeSeconds` in a row aground the boats of the nearest port tow it to
// the nearest open water. Only bots: a captain frees his own ship. No random numbers.

import { BOTS, ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { nearestOpenWater } from './spawn';
import type { BotParams, World } from './types';

const STEP_HZ = 30;
const TOW_RADIUS_M = 1600;
const TOW_MARGIN_M = 60; // E1-4c: the boats tow her well clear of the quay (arena 1526: towed to 49 m from a quay ship, a fluyt stuck again)

export function stepTowFree(world: World, p: BotParams = BOTS): void {
  const limit = Math.round(p.towFreeSeconds * STEP_HZ);
  for (const ship of world.ships) {
    if (ship.sunk || !ship.aground || !world.bots.some((b) => b.shipId === ship.id)) {
      delete ship.groundedSteps;
      continue;
    }
    ship.groundedSteps = (ship.groundedSteps ?? 0) + 1;
    if (ship.groundedSteps < limit) continue;
    const params = SHIP_CLASSES[ship.shipClass];
    const spot = params ? nearestOpenWater(ship.x, ship.y, params, ISLANDS, WORLD, TOW_RADIUS_M, TOW_MARGIN_M) ?? nearestOpenWater(ship.x, ship.y, params, ISLANDS, WORLD, TOW_RADIUS_M) : null;
    delete ship.groundedSteps;
    if (!spot) continue;
    world.events.push({ type: 'towedFree', shipId: ship.id, x: ship.x, y: ship.y, toX: spot.x, toY: spot.y, seconds: p.towFreeSeconds });
    ship.x = spot.x;
    ship.y = spot.y;
    ship.speed = 0;
    ship.aground = false;
  }
}
