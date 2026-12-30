// LIFE-1 (your test 22 Dec: one ship of nine fired in 80 minutes): the living sea of Solo and LAN.
//   - every nation is a side of its own: the bots choose their enemies by the flag they see and the war table (data/relations.json);
//     pirates take anybody but each other, renegades anybody at all, the Dutch are left alone by the nations;
//   - the line-up is made by shares (merchants, pirates, warships of the three nations) and spread over the map: merchants in port,
//     warships off their own ports, pirates on the trade lanes, a part of each near the captain;
//   - a lost ship is replaced for nothing: after `respawnSeconds` a new one of the same class and flag sails from the port of her
//     nation nearest to the place of the loss, with a new name (data/shipNames.json).
// Friends of the captains are team 0 as before; the other teams are numbers of nations. The arena keeps its own rules (sim/arena.ts).
// Pure and seeded: no Phaser, no Math.random. The numbers are in data/fleet.json.
import { onTheSecond } from './time';
import fleetJson from '../data/fleet.json';
import namesJson from '../data/shipNames.json';
import { chooseTargets, noteHits, portSpot } from './arena';
import { newBot, portsFor } from './bot';
import { captainOf, sideOfCaptain, humanIds, isHuman } from './captains';
import { atPeace, factionOf, isFree } from './career';
import { carriesNews } from './witnesses';
import { setAgainst } from './missions';
import { applyCommand } from './commands';
import { forgetCaptain } from './condition';
import { releaseEscortsOf } from './convoy';
import { ISLANDS, SHIP_CLASSES } from './data';
import { falseFlagFor, isPirate, merchantNationFor, WAR_NATIONS } from './nation';
import type { Nation } from './nation';
import { PORTS } from './port';
import type { Port } from './port';
import { nextRandom } from './random';
import { atWar } from './relations';
import { RENEGADE, startsHidden } from './renegade';
import { isFriendOf } from './sides';
import { captainOfMate, isEnemyOf, isMate, mateFights } from './squad';
import type { PlayerSide } from './sides';
import { rollSkills } from './skills';
import { openWaterSpot } from './spawn';
import type { BotState, Island, ShipState, World } from './types';

export type FleetParams = typeof fleetJson;
export const FLEET: FleetParams = fleetJson;
const NAMES: Readonly<Record<string, readonly string[]>> = namesJson;

const TEAM_OF: Readonly<Record<string, number>> = { england: 1, spain: 2, france: 3, netherlands: 4, pirates: 5 };
/** A renegade bot is a side of its own: this plus its ship's number. */
const RENEGADE_TEAM = 1000;

const isTrader = (shipClass: string): boolean => !!SHIP_CLASSES[shipClass]?.trader;

// --- the line-up --------------------------------------------------------------------------------------------------------

export interface FleetPlace {
  shipClass: string;
  nation: Nation;
  near: boolean; // starts near the captain
}

/**
 * The bots of a battle: merchants, pirates and warships by their shares (at least one pirate and one warship), the warships dealt
 * round the three nations. `weights`: how often each class turns up inside its group. The same seed gives the same line-up.
 */
export function fleetLineup(seed: number, count: number, weights: Readonly<Record<string, number>>, p: FleetParams = FLEET): FleetPlace[] {
  const rng = { rngState: (Math.floor(seed) ^ 0x3c6ef372) >>> 0 || 1 };
  const draw = (trader: boolean): string => {
    const pool = Object.keys(weights).filter((k) => SHIP_CLASSES[k] && isTrader(k) === trader && (weights[k] ?? 0) > 0);
    let r = nextRandom(rng) * pool.reduce((a, k) => a + (weights[k] ?? 0), 0);
    for (const k of pool) {
      r -= weights[k] ?? 0;
      if (r <= 0) return k;
    }
    return pool[pool.length - 1] ?? (trader ? 'caravel' : 'sloop');
  };
  const pirates = Math.max(1, Math.round(count * p.pirateShare));
  const traders = Math.max(0, Math.min(count - pirates - 1, Math.round(count * p.traderShare)));
  const first = Math.floor(nextRandom(rng) * WAR_NATIONS.length) % WAR_NATIONS.length;
  const out: FleetPlace[] = [];
  const seen: Record<string, number> = {};
  for (let i = 0; i < count; i++) {
    const group = i < pirates ? 'pirate' : i < pirates + traders ? 'trader' : 'navy';
    const k = (seen[group] = (seen[group] ?? 0) + 1);
    const near = Math.floor(k * p.nearShare + 0.7) > Math.floor((k - 1) * p.nearShare + 0.7); // (the first of each group, then every third)
    const nation: Nation = group === 'pirate' ? 'pirates' : group === 'navy' ? WAR_NATIONS[(first + k) % WAR_NATIONS.length]! : merchantNationFor(seed, i + 2, p.merchantOtherShare);
    out.push({ shipClass: draw(group === 'trader'), nation, near });
  }
  return out;
}

/** The ports a ship of this flag calls home (the Dutch have none of their own: any port of the nations). */
export function homePorts(nation: string, shipClass: string, ports: readonly Port[] = PORTS): Port[] {
  const params = SHIP_CLASSES[shipClass];
  const open = params ? portsFor(ports, params) : [...ports];
  const own = open.filter((q) => (nation === 'pirates' ? !!q.haven : nation === 'netherlands' ? !q.haven : !q.haven && q.owner === nation));
  return own.length > 0 ? own : open;
}

/** A name nobody afloat bears, from the list of this flag. `turn` moves on with every new ship. */
export function pickName(nation: string, seed: number, turn: number, taken: ReadonlySet<string>): string {
  const list = NAMES[nation] ?? NAMES['pirates']!;
  let h = (Math.floor(seed) ^ Math.imul(turn + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  for (let k = 0; k < list.length; k++) {
    const name = list[(h + k) % list.length]!;
    if (!taken.has(name)) return name;
  }
  return `${list[h % list.length]} II`;
}

/** Give this ship a name of her flag. */
export function christen(world: World, ship: ShipState): void {
  const fleet = world.fleet;
  if (!fleet) return;
  const taken = new Set(world.ships.filter((s) => s.id !== ship.id && s.name).map((s) => s.name!));
  ship.name = pickName(ship.nation ?? 'pirates', fleet.seed, fleet.lives++, taken);
}

export interface FleetOptions {
  seed: number;
  side: PlayerSide;
  navy: Nation;
  /** Where the captain starts: a part of the fleet starts round it, nobody nearer than nearMinM. */
  at: { x: number; y: number };
  weights: Readonly<Record<string, number>>;
  /** All bots of one class (the tuning panel), or undefined for the mix. */
  oneClass?: string;
}

/** Make the ships that are no captains a living fleet: class, flag, name, side, place and a bot at every helm. */
export function launchFleet(world: World, o: FleetOptions, islands: readonly Island[] = ISLANDS, p: FleetParams = FLEET): void {
  world.fleet = { seed: o.seed, navy: o.navy, due: [], lives: 0 };
  world.captainSide = o.side;
  const humans = new Set([...humanIds(world), world.ships[0]?.id ?? 1]);
  const bots = world.ships.filter((s) => !humans.has(s.id));
  const line = fleetLineup(o.seed, bots.length, o.weights, p);
  const placed: ShipState[] = [{ ...world.ships[0]!, x: o.at.x, y: o.at.y, sunk: false }];
  bots.forEach((ship, i) => {
    const plan = line[i]!;
    const shipClass = o.oneClass && SHIP_CLASSES[o.oneClass] ? o.oneClass : plan.shipClass;
    const spot = startSpot(world, plan, shipClass, o.at, placed, islands, p);
    if (spot) {
      applyCommand(world, { type: 'placeShip', shipId: ship.id, x: spot.x, y: spot.y, headingRad: 2 * Math.PI * nextRandom(world), shipClass });
      placed.push({ ...ship });
    }
    ship.nation = plan.nation;
    ship.homeNation = plan.nation;
    ship.homeClass = ship.shipClass;
    delete ship.falseFlag;
    hide(ship, o.seed);
    christen(world, ship);
    ship.team = teamOf(world, ship);
    world.bots = world.bots.filter((b) => b.shipId !== ship.id);
    addBot(world, ship);
  });
}

function hide(ship: ShipState, seed: number): void {
  if (isPirate(ship) && startsHidden(seed, ship.id, RENEGADE.falseFlagShare)) ship.falseFlag = falseFlagFor(seed, ship.id);
}

function addBot(world: World, ship: ShipState): void {
  const bot = newBot(ship.id, -1, world);
  rollSkills(ship, bot, world);
  world.bots.push(bot);
  world.events.push({ type: 'skills', shipId: ship.id });
}

/** Where a ship of the line-up starts. */
function startSpot(world: World, plan: FleetPlace, shipClass: string, at: { x: number; y: number }, others: readonly ShipState[], islands: readonly Island[], p: FleetParams): { x: number; y: number } | null {
  const params = SHIP_CLASSES[shipClass];
  if (!params) return null;
  const near = (): { x: number; y: number } | null => openWaterSpot(world, islands, at, p.nearMinM, p.nearMaxM, params, others);
  if (plan.near) return near();
  const clear = (s: { x: number; y: number } | null): boolean => !!s && Math.hypot(s.x - at.x, s.y - at.y) >= p.nearMinM;
  const trader = isTrader(shipClass);
  // a pirate prowls off the ports of the nations, everybody else starts at home
  const ports = homePorts(plan.nation === 'pirates' ? 'netherlands' : plan.nation, shipClass);
  const first = Math.floor(nextRandom(world) * ports.length) % Math.max(1, ports.length);
  for (let k = 0; k < ports.length; k++) {
    const port = ports[(first + k) % ports.length]!;
    const spot = trader ? portSpot(port, islands, shipClass, others) : openWaterSpot(world, islands, port, p.portRingMinM, p.portRingMaxM, params, others);
    if (clear(spot)) return spot;
  }
  return near();
}

// --- sides --------------------------------------------------------------------------------------------------------------

/**
 * LAN-3: the team of a living captain. Who sails for the side of the world (Solo: always; LAN: the leader's choice) is team 0, with the bots
 * of that side. A captain of another nation gets the number of that nation, so its bots are his friends and every other captain an enemy.
 * Every captain for himself (`renegade`) has a number of his own; only the renegade the world was made for is 0.
 */
export function captainTeam(world: World, shipId: number, side: PlayerSide | undefined, navy: string | undefined): number {
  const main = world.captainSide ?? 'renegade';
  if (side === undefined) return 0;
  if (side === 'renegade') return main === 'renegade' && shipId === 1 ? 0 : RENEGADE_TEAM + shipId;
  const nation = side === 'navy' ? (navy ?? world.fleet?.navy ?? 'spain') : 'pirates';
  if (isFriendOf(main, (world.fleet?.navy ?? 'spain') as Nation, { nation })) return 0;
  return TEAM_OF[nation] ?? RENEGADE_TEAM + shipId;
}

/** The side a ship is on now: 0 with the captains, else a number of her nation; a renegade is alone. */
export function teamOf(world: World, ship: ShipState): number {
  const captain = captainOf(world, ship.id);
  if (captain) return captainTeam(world, ship.id, captain.side, captain.navy);
  if (isMate(world, ship.id)) return 0; // CR-4a: with the free captain
  if (world.bots.some((b) => b.shipId === ship.id && b.renegade)) return RENEGADE_TEAM + ship.id;
  const nation = ship.nation ?? 'pirates';
  if (isFriendOf(world.captainSide ?? 'renegade', (world.fleet?.navy ?? 'spain') as Nation, ship)) return 0;
  return TEAM_OF[nation] ?? RENEGADE_TEAM + ship.id;
}

/**
 * Is `known` (what this bot believes she sees) an enemy? Who fired on it always is. A flag it cannot read yet may be one: a warship goes
 * and looks, a merchant keeps clear. Pirates are brothers, except a renegade; the nations fight pirates and each other by the war table.
 */
export function isFoe(world: World, ship: ShipState, bot: BotState, known: ShipState, real: ShipState): boolean {
  if (isMate(world, ship.id)) return mateFights(world, ship, bot, known, real); // CR-4a: she has the captain's enemies, not those of her flag
  if (bot.hitBy?.id === real.id || bot.foes?.some((f) => f.id === real.id && f.untilTick > world.tick)) return true;
  if (bot.sworn) return false; // MIS-1: he goes for the pier and looks at nobody, until somebody fires on him (above)
  if (bot.beat) return setAgainst(world, ship.id, real.id); // ... on his beat he fights the captain of the job only
  if (setAgainst(world, ship.id, real.id)) return true; // MIS-1: the watch he must run, the raider he must stop
  const flag = known.nation;
  if (flag === undefined) return true;
  const free = isFree(world, real.id) ? real : captainOfMate(world, real.id); // CR-4a: who is at peace with him leaves his companions alone
  if (free) return !!bot.renegade || !atPeace(free, factionOf(world, ship)) || (free === real && carriesNews(world, ship.id)); // CR-0: a free captain has only the enemies he made
  const outcast = world.bots.some((b) => b.shipId === real.id && b.renegade) || sideOfCaptain(world, real.id) === 'renegade';
  if (bot.renegade) return true;
  if (isPirate(ship)) return flag !== 'pirates' || outcast;
  if (flag === 'pirates') return true;
  return !!ship.nation && atWar(ship.nation, flag);
}

/** CR-4b2: would either of the two fire on the other, as things stand between them (their true flags)? */
export function atOdds(world: World, a: ShipState, b: ShipState): boolean {
  const wants = (x: ShipState, y: ShipState): boolean => {
    const bot = world.bots.find((q) => q.shipId === x.id);
    return bot ? isFoe(world, x, bot, y, y) : isHuman(world, x.id) && (isHuman(world, y.id) || (isFree(world, x.id) && isEnemyOf(world, x, y, y)));
  };
  return wants(a, b) || wants(b, a);
}

// --- every step ---------------------------------------------------------------------------------------------------------

/** The port the replacement sails from: her nation's nearest to the loss, but not one with a captain in front of it (unless there is no other). */
export function replacementPorts(world: World, nation: string, shipClass: string, lost: { x: number; y: number }, p: FleetParams = FLEET): Port[] {
  const byWay = homePorts(nation, shipClass).sort((a, b) => Math.hypot(a.x - lost.x, a.y - lost.y) - Math.hypot(b.x - lost.x, b.y - lost.y));
  const captains = humanIds(world).map((id) => world.ships.find((s) => s.id === id)).filter((s): s is ShipState => !!s && !s.sunk);
  const watched = (q: Port): boolean => captains.some((c) => Math.hypot(c.x - q.x, c.y - q.y) < p.clearOfCaptainM);
  return [...byWay.filter((q) => !watched(q)), ...byWay.filter(watched)];
}

function relaunch(world: World, ship: ShipState, lost: { x: number; y: number }, islands: readonly Island[], p: FleetParams): boolean {
  const nation = ship.homeNation ?? ship.nation ?? 'pirates';
  const shipClass = ship.homeClass ?? ship.shipClass;
  for (const port of replacementPorts(world, nation, shipClass, lost, p)) {
    const spot = portSpot(port, islands, shipClass, world.ships);
    if (!spot) continue;
    releaseEscortsOf(world, ship.id);
    applyCommand(world, { type: 'placeShip', shipId: ship.id, x: spot.x, y: spot.y, headingRad: 2 * Math.PI * nextRandom(world), shipClass });
    forgetCaptain(ship); // (the rest of the old life went with placeShip)
    ship.sailLevel = 0;
    ship.nation = nation;
    if (nation === 'pirates' && nextRandom(world) < RENEGADE.falseFlagShare) ship.falseFlag = falseFlagFor(world.fleet!.seed + world.fleet!.lives, ship.id);
    christen(world, ship);
    world.bots = world.bots.filter((b) => b.shipId !== ship.id);
    addBot(world, ship);
    ship.team = teamOf(world, ship);
    // a new ship, a stranger to everybody: nobody remembers the old one's place or flag
    for (const s of world.sight ?? []) s.contacts = s.contacts.filter((c) => c.id !== ship.id);
    for (const b of world.bots) if (b.enemyId === ship.id) b.enemyId = -1;
    world.events.push({ type: 'respawn', shipId: ship.id, x: spot.x, y: spot.y, port: port.name });
    return true;
  }
  return false;
}

/** After the world's step (it reads this step's events). Does nothing without `world.fleet`. */
export function stepFleet(world: World, dt: number, islands: readonly Island[] = ISLANDS, p: FleetParams = FLEET): void {
  const fleet = world.fleet;
  if (!fleet) return;
  for (const e of [...world.events]) {
    if (e.type !== 'sunk' || isHuman(world, e.shipId) || fleet.due.some((d) => d.shipId === e.shipId)) continue;
    const ship = world.ships.find((s) => s.id === e.shipId);
    if (ship) fleet.due.push({ shipId: ship.id, tick: world.tick + Math.round(p.respawnSeconds / dt), x: ship.x, y: ship.y });
  }
  if (onTheSecond(world)) {
    // AU2-1a: a captain sank and left before his new sloop came: his ship is a bot's now and comes back like any other
    for (const ship of world.ships) if (ship.sunk && !isHuman(world, ship.id) && !fleet.due.some((d) => d.shipId === ship.id)) fleet.due.push({ shipId: ship.id, tick: world.tick + Math.round(p.respawnSeconds / dt), x: ship.x, y: ship.y });
  }
  if (fleet.due.some((d) => d.tick <= world.tick) && onTheSecond(world)) {
    const later: typeof fleet.due = [];
    for (const d of fleet.due) {
      const ship = world.ships.find((s) => s.id === d.shipId);
      if (!ship || !ship.sunk || isHuman(world, d.shipId)) continue; // (back already: a test placed it)
      if (d.tick > world.tick || !relaunch(world, ship, d, islands, p)) later.push(d); // no room in any port: again in a second
    }
    fleet.due = later;
  }
  if (onTheSecond(world)) {
    // flags change (a pirate turn, a sale): the side follows; a prize sails with her captor
    for (const ship of world.ships) if (!ship.prizeOf && !isHuman(world, ship.id)) ship.team = teamOf(world, ship);
    for (const ship of world.ships) if (!ship.sunk && !isHuman(world, ship.id) && !world.bots.some((b) => b.shipId === ship.id)) addBot(world, ship); // (a captain left: his ship sails on)
  }
  noteHits(world, dt);
  if (world.tick % Math.max(1, Math.round(p.retargetSeconds / dt)) === 0) chooseTargets(world, undefined, (ship, bot, known, real) => isFoe(world, ship, bot, known, real));
}
