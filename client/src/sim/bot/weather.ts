// AU2-11: a bot in bad weather and near the monsters.
import { legendNear } from '../legends';
import { WEATHER, inSquall, spoutNear } from '../weather';
import { botFurls } from '../elmo';
import type { Command, ShipState, World } from '../types';

/** LS-3 / LS-5: a waterspout, a whirlpool, a cursed Dutchman or a kraken the bot should keep clear of (null if none near). */
function hazardNear(world: World, ship: { x: number; y: number }, p = WEATHER): { x: number; y: number } | null {
  const real = ship as ShipState;
  return spoutNear(world, ship, p.spoutAvoidM * 1.5) ?? legendNear(world, real, undefined, world.bots.find((b) => b.shipId === real.id)?.place?.id);
}

/**
 * LS-3 (D110): good seamen in bad weather. A bot in a squall sets at most botSquallSails (a gust splits canvas over 75%);
 * a bot that sees a waterspout ahead within spoutAvoidM puts the helm hard over away from it. Works on the bots' own commands.
 */
export function weatherSeamanship(world: World, commands: Command[], p = WEATHER): Command[] {
  const out: Command[] = [];
  const steered = new Set<number>();
  for (const c of commands) {
    if (c.type === 'setSails') {
      if (botFurls(world, c.shipId)) continue; // FUN-2: one light on the masts: she furls (below)
      const ship = world.ships.find((s) => s.id === c.shipId);
      if (ship && inSquall(world, ship, p) && c.value > p.botSquallSails) {
        out.push({ ...c, value: p.botSquallSails });
        continue;
      }
    }
    if (c.type === 'setRudder') {
      const ship = world.ships.find((s) => s.id === c.shipId);
      const spout = ship ? hazardNear(world, ship, p) : null;
      if (ship && spout) {
        const off = Math.atan2(spout.y - ship.y, spout.x - ship.x) - ship.headingRad;
        const rel = Math.atan2(Math.sin(off), Math.cos(off));
        if (Math.abs(rel) < Math.PI / 2) {
          out.push({ ...c, value: rel > 0 ? -1 : 1 }); // the spout on the starboard bow: hard to port, and the other way
          steered.add(ship.id);
          continue;
        }
      }
    }
    out.push(c);
  }
  // a bot that gave no order this step still shortens sail in a squall and turns away from a spout ahead
  for (const bot of world.bots) {
    const ship = world.ships.find((s) => s.id === bot.shipId);
    if (!ship || ship.sunk) continue;
    if (botFurls(world, ship.id)) {
      if (ship.sailLevel > 0) out.push({ type: 'setSails', shipId: ship.id, value: 0 });
    } else if (ship.sailLevel > p.botSquallSails && inSquall(world, ship, p) && !commands.some((c) => c.type === 'setSails' && c.shipId === bot.shipId)) out.push({ type: 'setSails', shipId: ship.id, value: p.botSquallSails });
    if (steered.has(bot.shipId) || commands.some((c) => c.type === 'setRudder' && c.shipId === bot.shipId)) continue;
    const spout = hazardNear(world, ship, p);
    if (!spout) continue;
    const off = Math.atan2(spout.y - ship.y, spout.x - ship.x) - ship.headingRad;
    const rel = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(rel) < Math.PI / 2) out.push({ type: 'setRudder', shipId: ship.id, value: rel > 0 ? -1 : 1 });
  }
  return out;
}
