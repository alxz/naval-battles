// MP 19 (your arena log 14 Dec 12:15: traders attacked other ships). The rule of the living sea: a trader is peaceful. She
// fights only a ship that has fired on her (hit or near miss). The exception is the rare pirate on a merchant hull, always
// met under a false flag (sim/renegade.ts `settleTraderPirates`). Running away needs no provocation.

import { BOTS, SHIP_CLASSES } from './data';
import { isPirate } from './nation';
import { STEP_SECONDS } from './step';
import type { BotParams, BotState, ShipState, World } from './types';

/** A shot at this trader: she remembers who fired. Friends (the same team) are forgiven; a shore gun is no ship. */
export function noteFoe(world: World, shipId: number, byShipId: number, p: BotParams = BOTS): void {
  const ship = world.ships.find((s) => s.id === shipId);
  const by = world.ships.find((s) => s.id === byShipId);
  if (!ship || !by || by.id === ship.id || by.team === ship.team || !SHIP_CLASSES[ship.shipClass]?.trader) return;
  const bot = world.bots.find((b) => b.shipId === shipId);
  if (!bot) return;
  const untilTick = world.tick + Math.round(p.traderGrudgeSeconds / STEP_SECONDS);
  const foes = (bot.foes ?? []).filter((f) => f.id !== byShipId && f.untilTick > world.tick);
  foes.push({ id: byShipId, untilTick });
  bot.foes = foes;
}

/** May this bot's ship fight that enemy? Warships and pirates always; an honest trader only the one who fired on her. */
export function mayFight(world: World, bot: BotState, ship: ShipState, enemyId: number): boolean {
  if (!SHIP_CLASSES[ship.shipClass]?.trader || isPirate(ship)) return true;
  return !!bot.foes?.some((f) => f.id === enemyId && f.untilTick > world.tick);
}
