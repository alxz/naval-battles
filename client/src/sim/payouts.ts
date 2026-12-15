// E1-3 (your yes 14 Dec): what the ports and the Dutch guilds pay out when ships are lost. Pure: reads this step's events.
//  - insurance: a merchant sunk or taken out of a caravan (or from beside her escort) gets gold from whoever paid for
//    her voyage, so she can start again;
//  - prize money: a nation's warship that sinks an enemy (a pirate, or another nation's warship) is paid by the nearest
//    port of her flag. A taken ship brings no prize money: she is sold (sim/prize.ts).
// With an empty purse nothing is paid.

import { inCaravan } from './convoy';
import { SHIP_CLASSES } from './data';
import { ECONOMY, payerOf, purseAt } from './economy';
import { isPirate, sameFlag } from './nation';
import { PORTS, type Port } from './port';
import type { EconomyParams, PortMoney, ShipState, World } from './types';

/** Takes up to `gold` out of a purse. */
function take(purse: PortMoney, gold: number): number {
  const paid = Math.max(0, Math.min(gold, purse.treasury));
  purse.treasury -= paid;
  return paid;
}

function insure(world: World, ship: ShipState, p: EconomyParams): void {
  const load = ship.consign;
  const bot = world.bots.find((b) => b.shipId === ship.id);
  if (!load || load.insured || !bot || bot.renegade || !SHIP_CLASSES[ship.shipClass]?.trader || !inCaravan(world, bot, ship.id)) return;
  const payer = payerOf(ship)!;
  const purse = purseAt(world, payer);
  if (!purse) return;
  load.insured = true; // once a voyage (a scuttled prize is not paid for twice)
  const gold = take(purse, p.insuranceGold);
  if (gold <= 0) return;
  purse.insurance = (purse.insurance ?? 0) + gold;
  ship.gold = (ship.gold ?? 0) + gold;
  world.events.push({ type: 'insurance', shipId: ship.id, port: payer, gold });
}

function prizeMoney(world: World, victim: ShipState, byId: number, p: EconomyParams, ports: readonly Port[]): void {
  const winner = world.ships.find((s) => s.id === byId);
  if (!winner || winner.sunk || winner.id === victim.id || !winner.nation || isPirate(winner)) return;
  if (SHIP_CLASSES[winner.shipClass]?.trader || world.bots.some((b) => b.shipId === winner.id && b.renegade)) return;
  const enemy = isPirate(victim) || (!SHIP_CLASSES[victim.shipClass]?.trader && !sameFlag(winner, victim));
  if (!enemy) return;
  let at = -1;
  let best = Infinity;
  ports.forEach((port, k) => {
    const d = Math.hypot(port.x - winner.x, port.y - winner.y);
    if (port.owner === winner.nation && d < best) {
      best = d;
      at = k;
    }
  });
  const purse = at < 0 ? undefined : purseAt(world, at);
  if (!purse) return;
  const gold = take(purse, p.prizeMoneyGold);
  if (gold <= 0) return;
  purse.prizeMoney = (purse.prizeMoney ?? 0) + gold;
  winner.gold = (winner.gold ?? 0) + gold;
  const pilot = world.arena?.pilots.find((x) => x.shipId === winner.id);
  if (pilot) pilot.gold = (pilot.gold ?? 0) + gold;
  world.events.push({ type: 'prizeMoney', shipId: victim.id, byShipId: winner.id, gold, port: at });
}

/** Call once a step, after the guns and the boardings. */
export function stepPayouts(world: World, p: EconomyParams = ECONOMY, ports: readonly Port[] = PORTS): void {
  if (!world.economy) return;
  for (const e of [...world.events]) {
    if (e.type !== 'sunk' && e.type !== 'captured') continue;
    const ship = world.ships.find((s) => s.id === e.shipId);
    if (!ship) continue;
    if (e.type === 'captured') {
      insure(world, ship, p);
      continue;
    }
    // a prize sunk on her way, or scuttled by her captor, is no new loss and no enemy beaten
    if (ship.prizeOf || world.events.some((x) => x.type === 'prizeChoice' && x.shipId === ship.id && x.choice === 'sink')) continue;
    insure(world, ship, p);
    prizeMoney(world, ship, e.byShipId, p, ports);
  }
}
