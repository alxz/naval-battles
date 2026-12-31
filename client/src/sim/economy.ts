// E1-1 (your yes 14 Dec): the money of the ports. Pure: no Phaser, plain data in the world.
//  - every port has a treasury;
//  - a ship that comes into a port's safe water pays an entry fee; for `freeSeconds` after paying she goes out
//    and comes back for nothing; everybody pays: people and bots, nations and pirates, the havens too;
//  - with no gold she may still come in, but the port does not repair or refill her; some new hands sign on
//    (up to `unpaidCrewShare` of a full crew).
// Merchants' earnings: sim/trade.ts (E1-2). What the ports and the Dutch guilds pay out: below and sim/payouts.ts (E1-3).

import { STEPS_PER_SECOND } from './time';
import economyJson from '../data/economy.json';
import { goldOf } from './purse';
import { DAMAGE } from './data';
import { isOffenderOf, safePortIndex } from './law';
import { feeFor } from './relations';
import { isEasy } from './easy';
import { isHuman } from './captains';
import { isMate } from './squadList';
import type { Port } from './port';
import type { Economy, EconomyParams, PortCall, ShipState, PortMoney, World } from './types';

export const ECONOMY: EconomyParams = economyJson;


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
  const free = Math.round(p.freeSeconds * STEPS_PER_SECOND);
  for (const ship of world.ships) {
    if (isMate(world, ship.id)) {
      delete eco.calls[ship.id]; // CR-4b2: a companion pays no fee: the port asks her captain (sim/port.ts)
      continue;
    }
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
    if (ship.prizeOf || isEasy(world, ship.id) || (call.until[at] ?? 0) > world.tick) {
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
export function spendTreasury(money: PortMoney, gold: number, into?: 'repairs' | 'upkeep' | 'warrants'): boolean {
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

const MINUTE_STEPS = 60 * STEPS_PER_SECOND;

/**
 * E2-1 (your answers of 16 Dec): once a minute every port earns from its own production (the only gold that is made) and pays
 * its upkeep: the guns and the garrison. The rest of the money goes round: freight, prizes, fees, supplies.
 */
export function stepPortBudget(world: World, ports: readonly Port[], p: EconomyParams = ECONOMY): void {
  const eco = world.economy;
  if (eco) stepDebts(world, p); // E2-3: every step
  if (!eco || world.tick % MINUTE_STEPS !== 0 || world.tick === 0) return;
  stepCrowns(world, ports, p); // E2-3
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


// --- E2-3 (your answers of 16 Dec): the Crown, the price list, credit -----------------------------------------------------------

/** The nation whose Crown stands behind a port: its owner (a pirate haven: the Brethren of the Coast, "pirates"). */
export function crownNationOf(port: Pick<Port, 'owner' | 'haven'>): string | undefined {
  if (port.haven) return 'pirates';
  return port.owner;
}

/** A nation's Crown (made with its start purse on first use; none for the Dutch, who have their guild). */
export function crownOf(world: World, nation: string | undefined, p: EconomyParams = ECONOMY): PortMoney | undefined {
  const eco = world.economy;
  if (!eco || !nation || nation === 'netherlands') return undefined;
  eco.crowns ??= {};
  return (eco.crowns[nation] ??= newMoney(nation === 'pirates' ? p.brethrenStartTreasury ?? 0 : p.crownStartTreasury ?? 0));
}

/** Is this good bought by the Crown for Europe (money that comes into the world)? */
export function isColonial(good: string, p: EconomyParams = ECONOMY): boolean {
  return (p.colonialGoods ?? []).includes(good);
}

/**
 * Once a minute (with the port budget): a port richer than `reserveGold` pays a share of the surplus to its Crown; a port poorer
 * than `poorBelow` is topped up to `aidTo` by its Crown, as far as the Crown has gold.
 */
export function stepCrowns(world: World, ports: readonly Port[], p: EconomyParams = ECONOMY): void {
  const eco = world.economy;
  if (!eco) return;
  ports.forEach((port, k) => {
    const money = eco.ports[k];
    const nation = crownNationOf(port);
    const crown = crownOf(world, nation, p);
    if (!money || !crown || !nation) return;
    const surplus = money.treasury - (p.reserveGold ?? Infinity);
    if (surplus > 0) {
      const tax = Math.floor(surplus * (p.crownTaxShare ?? 0));
      if (tax > 0) {
        money.treasury -= tax;
        money.crownTax = (money.crownTax ?? 0) + tax;
        crown.treasury += tax;
        crown.crownTax = (crown.crownTax ?? 0) + tax;
        world.events.push({ type: 'crownTax', nation, port: k, gold: tax });
      }
    } else if (money.treasury < (p.poorBelow ?? 0)) {
      const aid = Math.min(Math.floor(crown.treasury), Math.max(0, (p.aidTo ?? 0) - money.treasury));
      if (aid > 0) {
        crown.treasury -= aid;
        crown.crownAid = (crown.crownAid ?? 0) + aid;
        money.treasury += aid;
        money.crownAid = (money.crownAid ?? 0) + aid;
        world.events.push({ type: 'crownAid', nation, port: k, gold: aid });
      }
    }
  });
}

/** How much a captain may still borrow from the Crown of his flag (only a person, never a pirate or a renegade). */
export function creditLeft(world: World, ship: ShipState, port: Pick<Port, 'owner' | 'haven'>, value: number, p: EconomyParams = ECONOMY): number {
  if (!isHuman(world, ship.id) || !ship.nation || ship.nation === 'pirates' || port.haven || port.owner !== ship.nation) return 0;
  if (world.bots.some((b) => b.shipId === ship.id && b.renegade)) return 0;
  const crown = crownOf(world, ship.nation, p);
  const limit = Math.floor(value * (p.creditShare ?? 0));
  return Math.max(0, Math.min(limit - (ship.debt ?? 0), Math.floor(crown?.treasury ?? 0)));
}

/**
 * A captain pays `gold` for a service of the port: from his purse, and what he lacks on credit from his Crown when he may.
 * Returns the gold that was covered (all of it, or what he had plus what he could borrow). The port gets what was paid.
 */
export function payForService(world: World, ship: ShipState, port: Pick<Port, 'owner' | 'haven'>, money: PortMoney, gold: number, value: number, p: EconomyParams = ECONOMY): number {
  if (gold <= 0) return 0;
  const have = goldOf(world, ship);
  const own = Math.min(have, gold);
  let borrowed = 0;
  if (own < gold) {
    borrowed = Math.min(gold - own, creditLeft(world, ship, port, value, p));
    if (borrowed > 0) {
      const crown = crownOf(world, ship.nation, p)!;
      crown.treasury -= borrowed;
      crown.lent = (crown.lent ?? 0) + borrowed;
      ship.debt = (ship.debt ?? 0) + borrowed;
      world.events.push({ type: 'debt', shipId: ship.id, nation: ship.nation!, gold: borrowed, total: ship.debt });
    }
  }
  ship.gold = have - own;
  ship.debtSeen = ship.gold;
  money.treasury += own + borrowed;
  return own + borrowed;
}

/** Every step: half of every gain of gold of an indebted captain goes back to his Crown. */
export function stepDebts(world: World, p: EconomyParams = ECONOMY): void {
  for (const ship of world.ships) {
    if (!ship.debt || ship.debt <= 0 || ship.sunk) continue;
    const gold = goldOf(world, ship);
    const seen = ship.debtSeen ?? gold;
    if (gold > seen && ship.nation) {
      const back = Math.min(ship.debt, Math.floor((gold - seen) * (p.repayShare ?? 0.5)));
      if (back > 0) {
        ship.debt -= back;
        ship.gold = gold - back;
        const crown = crownOf(world, ship.nation, p);
        if (crown) {
          crown.treasury += back;
          crown.repaid = (crown.repaid ?? 0) + back;
        }
        world.events.push({ type: 'debtPaid', shipId: ship.id, nation: ship.nation, gold: back, left: ship.debt });
      }
    }
    ship.debtSeen = goldOf(world, ship);
  }
}
