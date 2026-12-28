// E1-3 (your yes 14 Dec): what the ports and the Dutch guilds pay out when ships are lost. Pure: reads this step's events.
//  - insurance: a merchant sunk or taken out of a caravan (or from beside her escort) gets gold from whoever paid for
//    her voyage, so she can start again;
//  - prize money: a nation's warship that sinks an enemy (a pirate, or another nation's warship) is paid by the nearest
//    port of her flag. A taken ship brings no prize money: she is sold (sim/prize.ts).
// With an empty purse nothing is paid.

import { addGold } from './purse';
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
  addGold(world, ship, gold);
  world.events.push({ type: 'insurance', shipId: ship.id, port: payer, gold });
}

/** E2-4: a pirate or a renegade (a price may stand on his head). */
export function isOutlaw(world: World, ship: ShipState): boolean {
  return isPirate(ship) || world.bots.some((b) => b.shipId === ship.id && b.renegade);
}

/**
 * E2-4 (bounties): an outlaw who sinks or takes an honest merchant gets `bountyPerMerchant` more on his head (up to `bountyMax`).
 * The price is paid, from the treasury of the winner's nearest port, to the warship of a nation that sinks or takes him.
 */
function raiseBounty(world: World, killerId: number, victim: ShipState, p: EconomyParams, was: ShipState = victim): void {
  if (!SHIP_CLASSES[victim.shipClass]?.trader || isPirate(was)) return;
  const killer = world.ships.find((s) => s.id === killerId);
  if (!killer || killer.sunk || killer.id === victim.id || !isOutlaw(world, killer)) return;
  const step = p.bountyPerMerchant ?? 0;
  if (step <= 0) return;
  const total = Math.min(p.bountyMax ?? Infinity, (killer.bounty ?? 0) + step);
  if (total === (killer.bounty ?? 0)) return;
  killer.bounty = total;
  world.events.push({ type: 'bountyRaised', shipId: killer.id, victimId: victim.id, gold: total });
}

/** `was` (here and in raiseBounty): the ship as she was when she was beaten. Pays the nation warship that beat `victim`: the prize money (a sinking only) and the bounty on an outlaw's head. */
function prizeMoney(world: World, victim: ShipState, byId: number, p: EconomyParams, ports: readonly Port[], sinking: boolean, was: ShipState = victim): void {
  const winner = world.ships.find((s) => s.id === byId);
  if (!winner || winner.sunk || winner.id === victim.id || !winner.nation || isPirate(winner)) return;
  if (SHIP_CLASSES[winner.shipClass]?.trader || world.bots.some((b) => b.shipId === winner.id && b.renegade)) return;
  const outlaw = isOutlaw(world, was);
  const enemy = outlaw || (!SHIP_CLASSES[victim.shipClass]?.trader && !sameFlag(winner, was));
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
  const bounty = outlaw ? Math.floor(victim.bounty ?? 0) : 0;
  const wanted = (sinking ? p.prizeMoneyGold : 0) + bounty;
  if (wanted <= 0) return;
  const gold = take(purse, wanted);
  if (outlaw) victim.bounty = 0; // (paid once, or lost with the empty purse)
  if (gold <= 0) return;
  const paidBounty = Math.min(bounty, gold);
  if (sinking && gold > paidBounty) purse.prizeMoney = (purse.prizeMoney ?? 0) + (gold - paidBounty);
  if (paidBounty > 0) purse.bounties = (purse.bounties ?? 0) + paidBounty;
  addGold(world, winner, gold);
  const pilot = world.arena?.pilots.find((x) => x.shipId === winner.id);
  if (pilot) pilot.gold = (pilot.gold ?? 0) + gold;
  if (gold - paidBounty > 0) world.events.push({ type: 'prizeMoney', shipId: victim.id, byShipId: winner.id, gold: gold - paidBounty, port: at });
  if (paidBounty > 0) world.events.push({ type: 'bounty', shipId: victim.id, byShipId: winner.id, gold: paidBounty, port: at });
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
      if (!e.retaken) {
        // AUD-1c: a bot decides about its prize at once: by now she may fly the winner's flag. What counts is the flag she was taken under.
        const was = ship.prizeOf ? { ...ship, nation: ship.prizeOf.nation } : ship;
        raiseBounty(world, e.byShipId, ship, p, was);
        prizeMoney(world, ship, e.byShipId, p, ports, false, was); // E2-4: the bounty on a taken outlaw (no prize money: she is sold)
      }
      continue;
    }
    // a prize sunk on her way, or scuttled by her captor, is no new loss and no enemy beaten
    if (ship.prizeOf || world.events.some((x) => x.type === 'prizeChoice' && x.shipId === ship.id && x.choice === 'sink')) continue;
    insure(world, ship, p);
    raiseBounty(world, e.byShipId, ship, p);
    prizeMoney(world, ship, e.byShipId, p, ports, true);
  }
}
