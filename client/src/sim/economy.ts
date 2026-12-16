// E1-1 (your yes 14 Dec): the money of the ports. Pure: no Phaser, plain data in the world.
//  - every port has a treasury;
//  - a ship that comes into a port's safe water pays an entry fee; for `freeSeconds` after paying she goes out
//    and comes back for nothing; everybody pays: people and bots, nations and pirates, the havens too;
//  - with no gold she may still come in, but the port does not repair or refill her; some new hands sign on
//    (up to `unpaidCrewShare` of a full crew).
// Merchants' earnings: sim/trade.ts (E1-2). What the ports and the Dutch guilds pay out: below and sim/payouts.ts (E1-3).

import economyJson from '../data/economy.json';
import { goldOf } from './boarding';
import { DAMAGE } from './data';
import { isOffenderOf, safePortIndex } from './law';
import { feeFor } from './relations';
import type { Port } from './port';
import type { Economy, EconomyParams, PortCall, ShipState, PortMoney, World } from './types';

export const ECONOMY: EconomyParams = economyJson;

const STEP_HZ = 30; // the fixed step (sim/step.ts; not imported: step.ts imports this file)

export function newMoney(treasury: number): PortMoney {
  return { treasury, fees: 0, paid: 0, unpaid: 0, trade: 0, cargoes: 0, guards: 0, tollsPaid: 0, duties: 0, insurance: 0, prizeMoney: 0 };
}

export function newEconomy(ports: number, p: EconomyParams = ECONOMY): Economy {
  return { ports: Array.from({ length: ports }, () => newMoney(p.startTreasury)), guild: newMoney(p.guildStartTreasury), calls: {} };
}

/** E1-3: the Dutch guilds' purse has this number where a port index is asked for. */
export const GUILD = -1;

/** The purse behind a number: a port's treasury or the guilds' (made on first use in an old save). */
export function purseAt(world: World, index: number): PortMoney | undefined {
  const eco = world.economy;
  if (!eco) return undefined;
  return index === GUILD ? (eco.guild ??= newMoney(ECONOMY.guildStartTreasury)) : eco.ports[index];
}

/** Who pays for this merchant's voyage: the guilds for a Dutch load, else the port she loaded at (undefined: no voyage). */
export function payerOf(ship: ShipState): number | undefined {
  return ship.consign ? (ship.consign.guild ? GUILD : ship.consign.from) : undefined;
}

/** Which port's safe water is she in (-1: none)? Leaving takes `leaveMarginM` more, so a ship on the edge does not flicker. */
function portAt(ship: ShipState, ports: readonly Port[], was: number, p: EconomyParams): number {
  const old = ports[was];
  if (old && Math.hypot(ship.x - old.x, ship.y - old.y) <= DAMAGE.port.safeRange + p.leaveMarginM) return was;
  return safePortIndex(ship.x, ship.y, ports);
}

/**
 * One step: who came into a port, and who pays. A ship seen for the first time inside a port (born there) pays
 * nothing for that stay. A prize under a prize crew pays nothing (the port takes its duty from the sale, E1-3).
 */
export function stepEconomy(world: World, ports: readonly Port[], p: EconomyParams = ECONOMY): void {
  if (ports.length === 0) return;
  const eco = (world.economy ??= newEconomy(ports.length, p));
  const free = Math.round(p.freeSeconds * STEP_HZ);
  for (const ship of world.ships) {
    if (ship.sunk) {
      delete eco.calls[ship.id]; // a new life starts afresh
      continue;
    }
    let call: PortCall | undefined = eco.calls[ship.id];
    if (!call) {
      const at = safePortIndex(ship.x, ship.y, ports);
      eco.calls[ship.id] = { port: at, served: at >= 0, until: at >= 0 ? { [at]: world.tick + free } : {} };
      continue;
    }
    const at = portAt(ship, ports, call.port, p);
    if (at !== call.port) {
      call.port = at;
      call.served = false;
      delete call.noted;
    }
    if (at < 0 || call.served) continue;
    const money = eco.ports[at];
    if (!money || isOffenderOf(ship, at)) continue; // a port does not serve who broke its peace
    if (ship.prizeOf || (call.until[at] ?? 0) > world.tick) {
      call.served = true;
      continue;
    }
    const gold = goldOf(world, ship);
    const fee = feeFor(ship, ports[at]!, p.entryFee); // E1-4: by her class and by how the port sees her flag
    if (gold >= fee) {
      ship.gold = gold - fee;
      money.treasury += fee;
      money.fees += fee;
      money.paid++;
      call.served = true;
      call.until[at] = world.tick + free;
      world.events.push({ type: 'portFee', shipId: ship.id, port: at, gold: fee });
    } else if (!call.noted) {
      // (she is asked again every step: gold that comes to her in port pays the fee at once)
      call.noted = true;
      money.unpaid++;
      world.events.push({ type: 'portUnpaid', shipId: ship.id, port: at });
    }
  }
}

/** Does port `port` repair and refill this ship now? (A world without money, as in old tests: yes.) */
export function portServes(world: World, shipId: number, port: number): boolean {
  const call = world.economy?.calls[shipId];
  return !call || call.port !== port || call.served;
}

/** Would port `port` serve this ship if she went there: she has the fee, or her free time there still runs. */
export function canPayPort(world: World, ship: ShipState, port: number, p: EconomyParams = ECONOMY, fee: number = p.entryFee): boolean {
  const call = world.economy?.calls[ship.id];
  if (call && ((call.port === port && call.served) || (call.until[port] ?? 0) > world.tick)) return true;
  return ship.gold === undefined || ship.gold >= fee; // (gold not rolled yet: every class brings more than the fee)
}

/**
 * E2-1: the treasury pays a small cost (repair work of a port's own warship, upkeep). Gold is counted in whole pieces: the
 * fraction waits in `pending`. False when the port has none left (a poor port does no work).
 */
export function spendTreasury(money: PortMoney, gold: number, into?: 'repairs' | 'upkeep'): boolean {
  if (gold <= 0) return true;
  if (money.treasury < 1) return false;
  const total = (money.pending ?? 0) + gold;
  const whole = Math.floor(total);
  money.pending = total - whole;
  const paid = Math.min(whole, money.treasury);
  money.treasury -= paid;
  if (into) money[into] = (money[into] ?? 0) + paid;
  return true;
}

/** E2-1: a poor port keeps its guns weaker (they reload slower) and does no repair work for its fleet. */
export function isPoor(world: World, port: number, p: EconomyParams = ECONOMY): boolean {
  const money = world.economy?.ports[port];
  return !!money && money.treasury < (p.poorBelow ?? 0);
}

const MINUTE_STEPS = 60 * STEP_HZ;

/**
 * E2-1 (your answers of 16 Dec): once a minute every port earns from its own production (the only gold that is made) and pays
 * its upkeep: the guns and the garrison. The rest of the money goes round: freight, prizes, fees, supplies.
 */
export function stepPortBudget(world: World, ports: readonly Port[], p: EconomyParams = ECONOMY): void {
  const eco = world.economy;
  if (!eco || world.tick % MINUTE_STEPS !== 0 || world.tick === 0) return;
  ports.forEach((port, k) => {
    const money = eco.ports[k];
    if (!money) return;
    const made = p.productionPerMinute ?? 0;
    money.treasury += made;
    money.produced = (money.produced ?? 0) + made;
    const upkeep = (port.guns?.length ?? 0) * (p.gunUpkeepPerMinute ?? 0) + (p.garrisonUpkeepPerMinute ?? 0);
    spendTreasury(money, upkeep, 'upkeep');
  });
}
