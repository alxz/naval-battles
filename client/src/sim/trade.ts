// E1-2: the trade that fills the ports' treasuries. Pure: no Phaser, plain data in the world.
//  - every bot merchant belongs to a home port of her flag;
//  - she carries a load of one good from the port where she took it aboard to a port that does not make that good;
//  - on arrival the port she loaded at earns for what is still in the hold (cargo thrown overboard is money lost),
//    a little goes to her own purse, and she loads again for the way on: home, or from home to a new buyer;
//  - longer ways by sea pay more, and the far ports make the dear goods;
//  - whoever takes cargo from a hold (a warship, a pirate, a person) sells it in the next port that serves her.

import { portsFor } from './bot';
import { isHuman } from './captains';
import { rollCargo } from './condition';
import { BOTS, SHIP_CLASSES } from './data';
import { crownNationOf, crownOf, isColonial, ECONOMY, portServes, purseAt, GUILD } from './economy';
import { RELATIONS, relationOf } from './relations';
import { retellFlag } from './nation';
import { inCaravan, releaseFollower } from './convoy';
import { goldOf } from './boarding';
import { havenAccess } from './nation';
import { planRoute } from './path';
import { PORTS, type Port } from './port';
import { nextRandom } from './random';
import type { BotState, EconomyParams, Island, ShipParams, ShipState, World } from './types';

/** The goods this port makes (a haven makes none: it only buys). */
export function goodsOf(port: Port, p: EconomyParams = ECONOMY): readonly string[] {
  if (port.haven) return [];
  return p.produces[port.name] ?? p.otherGoods;
}

/** Is there a buyer for `good` at this port? Every port buys what it does not make. */
export function buys(port: Port, good: string, p: EconomyParams = ECONOMY): boolean {
  return !goodsOf(port, p).includes(good);
}

/** Gold for `tons` of `good` carried `km` by sea. */
export function freightGold(good: string, tons: number, km: number, p: EconomyParams = ECONOMY): number {
  return Math.round(tons * (p.goods[good] ?? 1) * (1 + p.farBonusPerKm * km) * p.freightMult);
}

const ways = new WeakMap<readonly Island[], Map<string, number>>();
/** Metres by sea between two ports (worked out once per pair). */
export function seaWayM(islands: readonly Island[], a: Port, b: Port): number {
  let byPair = ways.get(islands);
  if (!byPair) ways.set(islands, (byPair = new Map()));
  const key = a.name < b.name ? `${a.name}|${b.name}` : `${b.name}|${a.name}`;
  let way = byPair.get(key);
  if (way === undefined) {
    way = 0;
    let from: { x: number; y: number } = a;
    for (const q of [...(planRoute(islands, a, b) ?? []), b]) {
      way += Math.hypot(q.x - from.x, q.y - from.y);
      from = q;
    }
    byPair.set(key, way);
  }
  return way;
}

/** The ports this merchant can use: big ships keep out of small harbours; a pirate or a smuggler also has the havens. */
function open(ship: ShipState, params: ShipParams, ports: readonly Port[] = PORTS): Port[] {
  const haven = havenAccess(ship, true, BOTS.havenSmugglerShare);
  return portsFor([...ports], params).filter((port) => !port.haven || haven);
}

function pick<T>(world: World, list: readonly T[], weight: (x: T) => number): T | undefined {
  let left = nextRandom(world) * list.reduce((sum, x) => sum + weight(x), 0);
  for (const x of list) {
    left -= weight(x);
    if (left <= 0) return x;
  }
  return list[list.length - 1];
}

/**
 * Takes `good` aboard at port `from` and chooses where it goes: home when home buys it, else a buyer, the better
 * paying ways more often. Null: this ship has nowhere to take anything.
 */
/**
 * E1-4b (your note 15 Dec: with some winds the far ports take for ever): how much a leg is liked given the wind. A way that points
 * into the wind (within `upwindDeg` of where it blows from) has to be beaten up on tacks, so a merchant takes it less often (`upwindWeight`
 * dead to windward, more and more freely as the angle opens); any other way counts 1.
 */
export function windFactor(world: World, from: { x: number; y: number }, to: { x: number; y: number }, p: EconomyParams = ECONOMY): number {
  const bearing = Math.atan2(to.y - from.y, to.x - from.x);
  let off = Math.abs(bearing - world.wind.fromRad) % (2 * Math.PI);
  if (off > Math.PI) off = 2 * Math.PI - off;
  const limit = (p.upwindDeg * Math.PI) / 180;
  return off >= limit ? 1 : p.upwindWeight + ((1 - p.upwindWeight) * off) / limit;
}

function consign(world: World, ship: ShipState, bot: BotState, params: ShipParams, from: number, p: EconomyParams): boolean {
  const here = PORTS[from];
  if (!here) return false;
  const usable = open(ship, params).filter((port) => port !== here && !bot.blockedPorts?.some((b) => b.port === port.name));
  if (usable.length === 0) return false;
  // (a haven makes nothing: from there she carries what any port makes)
  const made = goodsOf(here, p).length > 0 ? goodsOf(here, p) : p.otherGoods;
  const good = made[Math.floor(nextRandom(world) * made.length) % made.length]!;
  const buyers = usable.filter((port) => buys(port, good, p));
  const dutch = ship.nation === 'netherlands'; // E1-3: the guilds have no home port: she goes where the load pays
  const home = ship.home === undefined || dutch ? undefined : PORTS[ship.home];
  // E1-2b: a smuggler (not every time) takes her load to the nearest haven, where it pays more.
  const havens = here.haven ? [] : usable.filter((port) => port.haven);
  const far = (port: Port): number => Math.hypot(port.x - here.x, port.y - here.y);
  const run = havens.length > 0 && nextRandom(world) < p.smugglerRunShare ? havens.sort((a, b) => far(a) - far(b))[0] : undefined;
  const to =
    run ??
    (home && home !== here && usable.includes(home)
      ? home
      : pick(world, buyers.length > 0 ? buyers : usable, (port) => {
          const price = (p.goods[good] ?? 1) * (1 + (p.farBonusPerKm * Math.hypot(port.x - here.x, port.y - here.y)) / 1000);
          return (price / RELATIONS.dues[relationOf(ship, port)]) * windFactor(world, here, port, p); // E1-4: the cheaper dues draw her; E1-4b: a way against the wind is less liked
        }));
  if (!to) return false;
  ship.consign = { from, to: PORTS.indexOf(to), good, ...(dutch ? { guild: true } : {}) };
  delete ship.tollPaid; // VIL-8: a new voyage pays the posts again
  delete ship.tollOwed;
  return true;
}

/** A home port of her flag (any port she can use if her nation has none). */
function homeFor(world: World, ship: ShipState, params: ShipParams): number {
  const usable = open(ship, params).filter((port) => !port.haven);
  const own = usable.filter((port) => port.owner === ship.nation);
  const list = own.length > 0 ? own : usable;
  const port = list[Math.floor(nextRandom(world) * list.length) % Math.max(1, list.length)];
  return port ? PORTS.indexOf(port) : -1;
}

const near = (ship: ShipState, port: Port, m: number): boolean => Math.hypot(ship.x - port.x, ship.y - port.y) <= m;

/**
 * E1-3 (your answer 14 Dec): a home port with no gold cannot keep its merchants: she moves to the richest port of her
 * flag that has some, else to the richest port of another nation and takes its colours.
 */
export function rehome(world: World, ship: ShipState, params: ShipParams, p: EconomyParams = ECONOMY, ports: readonly Port[] = PORTS): boolean {
  const eco = world.economy;
  const from = ship.home;
  if (!eco || from === undefined || (eco.ports[from]?.treasury ?? p.brokeGold) >= p.brokeGold) return false;
  const gold = (port: Port): number => eco.ports[ports.indexOf(port)]?.treasury ?? 0;
  const solvent = open(ship, params, ports)
    .filter((port) => !port.haven && port.owner !== 'pirates' && gold(port) >= p.brokeGold)
    .sort((a, b) => gold(b) - gold(a));
  const next = solvent.find((port) => port.owner === ship.nation) ?? solvent[0];
  if (!next) return false;
  ship.home = ports.indexOf(next);
  if (next.owner && next.owner !== ship.nation) {
    ship.nation = next.owner;
    retellFlag(world, ship);
  }
  world.events.push({ type: 'rehomed', shipId: ship.id, from, to: ship.home });
  return true;
}

/** A merchant that trades: a bot on a merchant hull that is no open pirate. */
function trades(world: World, ship: ShipState, bot: BotState): boolean {
  return !isHuman(world, ship.id) && !bot.renegade && ship.nation !== 'pirates';
}

/** One step: loading, arriving, earning; plunder sold. Run it after `stepEconomy`. */
export function stepTrade(world: World, islands: readonly Island[], p: EconomyParams = ECONOMY): void {
  const eco = world.economy;
  if (!eco || PORTS.length < 2) return;
  for (const ship of world.ships) {
    const params = SHIP_CLASSES[ship.shipClass];
    if (!params || ship.sunk || ship.prizeOf || ship.struck) continue;
    const bot = world.bots.find((b) => b.shipId === ship.id);
    const holdT = params.holdT ?? 0;

    if (params.trader && bot && trades(world, ship, bot)) {
      if (ship.home === undefined) {
        ship.home = homeFor(world, ship, params);
        // her first voyage: from the port she lies in, else she is taken to be on her way from home
        const at = PORTS.findIndex((port) => !port.haven && near(ship, port, BOTS.portArriveM));
        const from = at >= 0 ? at : ship.home;
        if (consign(world, ship, bot, params, from, p)) {
          ship.cargo ??= rollCargo(params, nextRandom(world));
          sail(world, ship, bot, holdT);
        }
        continue;
      }
      const load = ship.consign;
      if (!load) continue;
      // A follower of a caravan goes where her leader goes.
      const leader = bot.caravanOf === undefined ? undefined : world.ships.find((s) => s.id === bot.caravanOf);
      if (leader?.consign && leader.consign.to !== load.to && leader.consign.to !== load.from) {
        // E1-4b (your arena log 15 Dec: one ship chose a new port 4000 times in two minutes): a follower that cannot enter her
        // leader's port leaves the caravan and sails her own way, else she took the leader's port and gave it up again every step.
        if (bot.blockedPorts?.some((b) => b.port === PORTS[leader.consign!.to]?.name)) releaseFollower(world, bot);
        else load.to = leader.consign.to;
      }
      const to = PORTS[load.to];
      if (!to) continue;
      if (near(ship, to, BOTS.portArriveM)) {
        const tons = (ship.cargo ?? 0) * holdT;
        const km = seaWayM(islands, PORTS[load.from]!, to) / 1000;
        const owed = freightGold(load.good, tons, km, p) * (to.haven ? p.havenMult : 1);
        // E2-1 (your yes 16 Dec): the port she brings it to pays for the cargo out of its own treasury; a poor one pays what it has.
        let gold: number;
        if (isColonial(load.good, p)) {
          // E2-3 (your yes 16 Dec): colonial goods (sugar, coffee) are bought for Europe: the only money that comes into the world.
          // The Crown of the port she brings them to (the Brethren at a haven) takes its duty; the rest goes to the cargo's owner.
          const nation = crownNationOf(to);
          const crown = crownOf(world, nation, p);
          const duty = crown ? Math.round(owed * (p.crownDutyShare ?? 0)) : 0;
          if (crown && duty > 0) {
            crown.treasury += duty;
            crown.colonial = (crown.colonial ?? 0) + duty;
          }
          gold = Math.round(owed) - duty;
        } else {
          // E2-1: supplies (guns, powder, tobacco) are bought by the port out of its treasury; a poor one pays what it has.
          const buyer = eco.ports[load.to];
          gold = buyer ? Math.min(Math.round(owed), Math.floor(buyer.treasury)) : Math.round(owed);
          if (buyer) {
            buyer.treasury -= gold;
            buyer.freightPaid = (buyer.freightPaid ?? 0) + gold;
          }
        }
        const share = Math.round(gold * p.crewShare);
        const money = eco.ports[load.from];
        const guild = load.guild ? purseAt(world, GUILD) : undefined;
        if (guild && gold > 0) {
          // E1-3: a Dutch load: the ports take their duty (none on contraband), the rest is the guilds'
          const duty = to.haven ? 0 : Math.round(gold * p.portDutyShare);
          const atHome = Math.floor(duty / 2);
          for (const [port, part] of [[money, atHome], [eco.ports[load.to], duty - atHome]] as const) {
            if (!port) continue;
            port.treasury += part;
            port.duties = (port.duties ?? 0) + part;
          }
          guild.treasury += gold - share - duty;
          guild.trade += gold - share - duty;
          guild.cargoes++;
          ship.gold = goldOf(world, ship) + share;
          world.events.push({ type: 'tradeDone', shipId: ship.id, from: load.from, to: load.to, good: load.good, tons: Math.round(tons), gold: gold - share - duty, duty, guild: true });
        } else if (money && gold > 0) {
          money.treasury += gold - share;
          money.trade += gold - share;
          money.cargoes++;
          ship.gold = goldOf(world, ship) + share;
          world.events.push({ type: 'tradeDone', shipId: ship.id, from: load.from, to: load.to, good: load.good, tons: Math.round(tons), gold: gold - share });
        }
        if (!load.guild && !inCaravan(world, bot, ship.id)) rehome(world, ship, params, p);
        const next = rollCargo(params, nextRandom(world));
        if (consign(world, ship, bot, params, load.to, p)) {
          if (next !== undefined) ship.cargo = next;
          sail(world, ship, bot, holdT);
        }
      } else if (bot.blockedPorts?.some((b) => b.port === to.name)) {
        // D74: she cannot get in there: the load goes elsewhere.
        if (consign(world, ship, bot, params, load.from, p)) sail(world, ship, bot, holdT);
      }
      continue;
    }

    // Plunder in a hold is sold in the next port that serves her.
    if ((ship.cargo ?? 0) <= 0 || holdT <= 0) continue;
    const at = eco.calls[ship.id]?.port ?? -1;
    const port = PORTS[at];
    if (!port || !portServes(world, ship.id, at) || !near(ship, port, BOTS.portArriveM)) continue;
    const tons = (ship.cargo ?? 0) * holdT;
    const gold = Math.round(tons * p.plunderPrice * (port.haven ? p.havenMult : 1));
    ship.gold = goldOf(world, ship) + gold;
    ship.cargo = 0;
    if (gold > 0) world.events.push({ type: 'cargoSold', shipId: ship.id, port: at, tons: Math.round(tons), gold });
  }
}

/** The new voyage becomes the merchant's goal, and is told. */
function sail(world: World, ship: ShipState, bot: BotState, holdT: number): void {
  const load = ship.consign!;
  const to = PORTS[load.to]!;
  if (bot.caravanOf === undefined) {
    bot.tradeTo = { x: to.x, y: to.y };
    delete bot.route;
  }
  world.events.push({ type: 'cargoLoaded', shipId: ship.id, from: load.from, to: load.to, good: load.good, tons: Math.round((ship.cargo ?? 0) * holdT) });
}
