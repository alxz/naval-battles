// The auto-bot arena (M3 step 2): a test mode with no player. Every ship is a bot and fights
// for itself; it picks its own target, sunk ships come back after a while, every win is counted.
// After winsToPeace wins it turns to peace: nobody attacks, hurt bots sail to a port.
// Pure rules, no Phaser: the screen (SeaScene, view/arenaLog.ts) only shows and logs it.

import { onTheSecond } from './time';
import { distanceToLand } from './land';
import { CREDIT } from './credit';
import { crewShare, forgetCaptain, refitShip, rollCargo, sailShare } from './condition';
import { isPirate, nationFor, sameFlag, retellFlag } from './nation';
import { hideSomePirates, rebirthFlag, settleTraderPirates } from './renegade';
import arenaJson from '../data/arena.json';
import { newBot } from './bot';
import { crowdWeight, rollSkills } from './skills';
import { BOTS, ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { inSafeFringe, protectedByPort } from './law';
import { believedShip, contactOf } from './perception';
import { nextRandom } from './random';
import { gridSpot, isOpenWater, openWaterSpot } from './spawn';
import { makeVillages } from './villages';
import { assignConvoys, escortSpares, guardBonus, releaseEscortsOf, stepConvoys } from './convoy';
import { WAR_NATIONS } from './nation';
import { ECONOMY } from './economy';
import { portsCached } from './port';
import { portsFor } from './bot';
import { START_BATTLE_SKILL } from './world';
import { WIND } from './data';
import { bearingDegToHeadingRad } from './angles';
import { isMate } from './squad';
import type { ArenaState, BotState, Island, Pilot, ShipState, World } from './types';

export type ArenaParams = typeof arenaJson;
export const ARENA: ArenaParams = arenaJson;

/** M3 step 7a: the arena score: a win counts 1, getting away alive (hurt) counts half (your rule). */
export function pilotScore(p: Pick<Pilot, 'wins' | 'points' | 'escapes' | 'escapePoints' | 'prizesSold'>): number {
  // M4-4b: a prize that reached a port is worth half a point more (plan M4 2.3).
  // MP-12: `points` = sinkings shared by contribution (absent: whole wins).
  return (p.points ?? p.wins) + (p.escapePoints ?? 0.5 * (p.escapes ?? 0)) + 0.5 * (p.prizesSold ?? 0);
}

/**
 * What getting away is worth (M3 step 7b, your rule): a warship half a win; a trader a whole win
 * when it reaches a port's safe water, a quarter when it only got out of reach at sea.
 */
export function escapeWorth(shipClass: string, how: 'port' | 'away', p: ArenaParams = ARENA): number {
  const trader = SHIP_CLASSES[shipClass]?.trader === true;
  const e = p.escapePoints;
  if (trader) return how === 'port' ? e.traderPort : e.traderAway;
  return how === 'port' ? e.warshipPort : e.warshipAway;
}

/** A trader comes to sea with a random load in her hold (M3 step 7a); a warship with none. */
function loadCargo(world: World, ship: ShipState): void {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params) return;
  const load = rollCargo(params, params.cargoMax === undefined ? 0 : nextRandom(world));
  if (load === undefined) delete ship.cargo;
  else ship.cargo = load;
  delete ship.gold; // M4-2: a new ship brings new gold (rolled when first asked, sim/boarding.ts)
  delete ship.boardCooldown;
}

/** Hurt enough that getting away counts (M3 step 7a): hull, sails or crew below escapeHurtShare. */
export function isHurt(ship: ShipState, p: ArenaParams = ARENA): boolean {
  const full = SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 1;
  return ship.hull / full < p.escapeHurtShare || sailShare(ship) < p.escapeHurtShare || crewShare(ship) < p.escapeHurtShare;
}

/**
 * M3 step 7a: "got away alive". A ship hit by an enemy is under threat from it. She has escaped
 * (half a win) when, hurt, she reaches a port's safe water, or nobody has hit her for
 * escapeQuietSeconds and that enemy is more than escapeRangeM away. A threat ends without
 * credit when she sinks, the enemy sinks, or escapeForgetSeconds pass quietly while she is whole.
 * One half win per pair and life: a wreck dodging in and out of safe water is not counted again.
 */
export function stepEscapes(world: World, dt: number, p: ArenaParams = ARENA): void {
  const arena = world.arena;
  if (!arena) return;
  const threats = (arena.threats ??= []);
  const done = (arena.escapedFrom ??= []);
  for (const e of world.events) {
    if (e.type === 'sunk') arena.escapedFrom = (arena.escapedFrom ?? done).filter((d) => d.shipId !== e.shipId); // a new life, a new count (AUD-1b: from the list as it is now: two may sink in one step)
    if (e.type === 'hit' && e.byShipId !== e.shipId && e.byShipId >= 0 && !(arena.escapedFrom ?? done).some((d) => d.shipId === e.shipId && d.byShipId === e.byShipId)) {
      const old = threats.find((t) => t.shipId === e.shipId);
      if (old) {
        old.byShipId = e.byShipId;
        old.quietSeconds = 0;
      } else threats.push({ shipId: e.shipId, byShipId: e.byShipId, quietSeconds: 0 });
    }
  }
  const keep: typeof threats = [];
  for (const t of threats) {
    const ship = world.ships.find((s) => s.id === t.shipId);
    const enemy = world.ships.find((s) => s.id === t.byShipId);
    if (!ship || ship.sunk || !enemy || enemy.sunk) continue;
    t.quietSeconds += dt;
    const hurt = isHurt(ship, p);
    let how: 'port' | 'away' | null = null;
    if (hurt && protectedByPort(ship)) how = 'port';
    else if (hurt && t.quietSeconds >= p.escapeQuietSeconds && Math.hypot(enemy.x - ship.x, enemy.y - ship.y) > p.escapeRangeM) how = 'away';
    if (how) {
      const pilot = arena.pilots.find((x) => x.shipId === ship.id);
      const points = escapeWorth(ship.shipClass, how, p);
      if (pilot) {
        pilot.escapes = (pilot.escapes ?? 0) + 1;
        pilot.escapePoints = (pilot.escapePoints ?? 0) + points;
      }
      arena.escapedFrom!.push({ shipId: ship.id, byShipId: enemy.id });
      world.events.push({ type: 'escaped', shipId: ship.id, byShipId: enemy.id, how, points });
      continue;
    }
    if (t.quietSeconds < p.escapeForgetSeconds) keep.push(t);
  }
  arena.threats = keep;
}

/** A random open-water spot anywhere in the sea, away from the other ships. */
function anywhere(world: World, islands: readonly Island[], shipClass: string, others: readonly ShipState[]): { x: number; y: number } | null {
  const params = SHIP_CLASSES[shipClass];
  if (!params) return null;
  for (let i = 0; i < ARENA.spawnTries; i++) {
    // Anywhere in the sea except the storm band (M3b: the map's bounds, not a fixed rectangle).
    const m = (WORLD.stormBandM ?? 0) + 100;
    const near = { x: WORLD.minX + m + (WORLD.maxX - WORLD.minX - 2 * m) * nextRandom(world), y: WORLD.minY + m + (WORLD.maxY - WORLD.minY - 2 * m) * nextRandom(world) };
    const spot = openWaterSpot(world, islands, near, 0, 200, params, others);
    if (spot && others.every((o) => o.sunk || Math.hypot(o.x - spot.x, o.y - spot.y) > 400)) return spot;
  }
  // Random tries failed (a crowded sea, or an island map with little open water): look over the
  // whole sea in a grid. Never a fixed place: a fixed place can be on an island.
  return gridSpot(world, islands, params, others.filter((o) => !o.sunk), 400);
}

/**
 * Squadrons 2: a trader's new life begins in a port (a random one her ship can use, never the pirate haven), so a caravan can form
 * there. A free place within 300 m of the anchorage, 90 m from every other ship. Null: no port has room (then anywhere).
 */
function inPort(world: World, islands: readonly Island[], shipClass: string, others: readonly ShipState[]): { x: number; y: number } | null {
  const params = SHIP_CLASSES[shipClass];
  if (!params) return null;
  const ports = portsFor(portsCached(islands), params).filter((port) => !port.haven);
  if (ports.length === 0) return null;
  const first = Math.floor(nextRandom(world) * ports.length) % ports.length;
  for (let k = 0; k < ports.length; k++) {
    const spot = portSpot(ports[(first + k) % ports.length]!, islands, shipClass, others);
    if (spot) return spot;
  }
  return null;
}

/** A free place for this ship at a port: within 300 m of the anchorage, 90 m from every other ship; null when there is no room. */
export function portSpot(port: { x: number; y: number }, islands: readonly Island[], shipClass: string, others: readonly ShipState[]): { x: number; y: number } | null {
  const params = SHIP_CLASSES[shipClass];
  if (!params) return null;
  for (let r = 0; r <= 300; r += 60) {
    for (let a = 0; a < (r === 0 ? 1 : 12); a++) {
      const x = port.x + Math.cos((a / 12) * Math.PI * 2) * r;
      const y = port.y + Math.sin((a / 12) * Math.PI * 2) * r;
      if (others.some((o) => !o.sunk && Math.hypot(o.x - x, o.y - y) < 90)) continue;
      if (!isOpenWater(x, y, params, islands, WORLD, 10, 20)) continue;
      if (distanceToLand(x, y, islands).distance >= ARENA.traderSpawnLandM) return { x, y }; // MP 19: not right beside a quay ship
    }
  }
  return null;
}

/**
 * The classes of an arena of `count` bots (M3 step 7e/7f): the first `fixedBots` follow the list, the others are
 * random traders and warships (`extraBots`); then, if fewer than minTraderShare of them are traders, the last
 * warships of the list become random traders. count is kept within minBots..maxBots. Seeded.
 */
export function arenaLineup(world: World, count: number, p: ArenaParams = ARENA): string[] {
  const n = Math.max(p.minBots, Math.min(p.maxBots, Math.round(count)));
  const pick = (pool: readonly string[]): string => pool[Math.floor(nextRandom(world) * pool.length) % pool.length] ?? 'sloop';
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    if (i < p.fixedBots) out.push(p.classes[i % p.classes.length] ?? 'sloop');
    else out.push(pick(p.extraBots[(i - p.fixedBots) % p.extraBots.length] === 'trader' ? p.traderClasses : p.warshipClasses));
  }
  const isTrader = (c: string): boolean => p.traderClasses.includes(c);
  const need = Math.ceil(p.minTraderShare * n - 1e-9);
  for (let i = n - 1; i >= 0 && out.filter(isTrader).length < need; i--) {
    if (!isTrader(out[i] ?? '')) out[i] = pick(p.traderClasses);
  }
  return out;
}

/** A new arena: `count` bots of mixed classes at random places, each on its own side. */
export function createArenaWorld(seed: number, count: number = ARENA.bots, islands: readonly Island[] = ISLANDS): World {
  const wind = bearingDegToHeadingRad(WIND.startFromBearingDeg);
  const world: World = {
    tick: 0,
    rngState: seed,
    wind: { fromRad: wind, strength: WIND.startStrength, baseFromRad: wind },
    ships: [],
    balls: [],
    pendingShots: [],
    nextBallId: 1,
    events: [],
    bots: [],
    arena: { pilots: [], totalWins: 0, peace: false, respawns: [], retargetSeconds: 0, seed },
  };
  const lineup = arenaLineup(world, count);
  for (let i = 0; i < lineup.length; i++) {
    const id = i + 1;
    const shipClass = lineup[i] ?? 'sloop';
    const spot = anywhere(world, islands, shipClass, world.ships);
    if (!spot) continue; // no room at all: this bot is left out (the log header lists who came)
    world.ships.push({
      id,
      shipClass,
      x: spot.x,
      y: spot.y,
      headingRad: 2 * Math.PI * nextRandom(world),
      speed: 0,
      rudder: 0,
      sailLevel: 0,
      aground: false,
      elevationDeg: 5,
      reloadPort: 0,
      reloadStarboard: 0,
      hull: SHIP_CLASSES[shipClass]?.hullPoints ?? 1,
      sunk: false,
      battleSkill: START_BATTLE_SKILL,
      team: id, // everybody for himself
      repairing: false,
      nation: nationFor(seed, id), // M3 step 7b: the flag is in the rules now (a black flag frightens traders)
    });
    loadCargo(world, world.ships[world.ships.length - 1]!);
    world.arena!.pilots.push({ shipId: id, number: id, name: ARENA.names[i % ARENA.names.length] ?? `Bot ${id}`, wins: 0, losses: 0, balls: 0, hullHits: 0, sinceSeconds: 0 });
    const bot = newBot(id, -1, world); // no target yet: the first choice comes at once
    rollSkills(world.ships[world.ships.length - 1]!, bot, world); // M3 step 7c
    world.bots.push(bot);
  }
  settleTraderPirates(world, seed); // MP 19: pirate traders are rare and hidden
  hideSomePirates(world, seed); // M4b 5b-2 (D82): some pirates sail under a false flag
  world.villages = makeVillages(seed); // VIL-8: the arena has villages too
  for (const c of assignConvoys(world, islands)) world.events.push({ type: 'convoy', shipId: c.escortId, traderId: c.traderId }); // Squadrons: escorts for some traders
  return world;
}

/**
 * How good a target `other` is for `ship` (lower = better), in metres:
 * its distance, minus a bonus if it is badly hurt (easy to finish off), plus a penalty for
 * every other bot already after it (do not all pile on one ship).
 */
export function targetScore(ship: ShipState, other: ShipState, chasers: number, p: ArenaParams = ARENA, attacker = false): number {
  const full = SHIP_CLASSES[other.shipClass]?.hullPoints ?? 1;
  const hurt = 1 - other.hull / full;
  return Math.hypot(other.x - ship.x, other.y - ship.y) - p.woundedBonusM * hurt + p.crowdPenaltyM * chasers - (attacker ? p.retaliationBonusM : 0);
}

/** M4-6: every step, remember who hit whom (`retaliationSeconds`), so a ship that is shot at can answer. */
export function noteHits(world: World, dt: number, p: ArenaParams = ARENA): void {
  for (const bot of world.bots) {
    if (bot.hitBy) {
      bot.hitBy.left -= dt;
      if (bot.hitBy.left <= 0) delete bot.hitBy;
    }
  }
  for (const e of world.events) {
    if (e.type !== 'hit' || e.byShipId < 0 || e.byShipId === e.shipId) continue;
    const bot = world.bots.find((b) => b.shipId === e.shipId);
    const victim = world.ships.find((s) => s.id === e.shipId);
    if (bot && victim && world.ships.find((s) => s.id === e.byShipId)?.team !== victim.team) bot.hitBy = { id: e.byShipId, left: p.retaliationSeconds };
  }
}

/**
 * Every bot looks round and keeps its target, or takes a clearly better one. LIFE-1: `isFoe` (Solo and LAN) says who is an enemy at
 * all, by what the bot believes (`known`) and by the real ship; without it (the arena) everybody else is.
 */
export function chooseTargets(world: World, p: ArenaParams = ARENA, isFoe?: (ship: ShipState, bot: BotState, known: ShipState, real: ShipState) => boolean): void {
  for (const bot of world.bots) {
    const ship = world.ships.find((s) => s.id === bot.shipId);
    if (!ship || ship.sunk) continue;
    // M3 step 5: a bot in a finishing attack keeps its enemy; and an enemy that has just slipped into
    // safe water close by is kept until the bot has weighed a finishing attack (bot.ts finishPlan).
    if ((bot.finishLeft ?? 0) > 0) continue;
    // M4-6 (your arena log 3 Dec): a ship that is shot at answers. The last hit is remembered for `retaliationSeconds`.
    const shooterId = bot.hitBy?.id;
    // M4b step 2: a bot chooses among the ships it knows (its contacts); a new target must be in view, an old one
    // may be a last known place.
    const old = believedShip(world, ship.id, bot.enemyId, ship.shipClass);
    const ignored = bot.ignore?.enemyId; // 3s: a siege that was given up
    if (
      shooterId === undefined && old && !old.sunk && old.id !== ignored && protectedByPort(old) && bot.finishMemory?.enemyId !== old.id && !old.offender &&
      (bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'idle') &&
      Math.hypot(old.x - ship.x, old.y - ship.y) <= BOTS.engageRange
    ) continue;
    // UI 5 (your arena log 1432: pirates shot pirates): ordinary pirates are brothers; only a renegade (black sails, inverted flag) hunts anyone and is hunted by anyone.
    const renegades = new Set(world.bots.filter((b) => b.renegade).map((b) => b.shipId));
    const brothers = (o: ShipState): boolean => isPirate(ship) && isPirate(o) && !renegades.has(ship.id) && !renegades.has(o.id);
    const mate = isMate(world, ship.id); // CR-4a: a companion flies the neutral flag, and the captain may have enemies under it
    const enemyNow = bot.enemyId >= 0 ? world.ships.find((o) => o.id === bot.enemyId) : undefined;
    if (enemyNow && brothers(enemyNow)) bot.enemyId = -1;
    if (bot.enemyId >= 0 && !mate && sameFlag(ship, believedShip(world, ship.id, bot.enemyId, ship.shipClass))) bot.enemyId = -1; // Squadrons 2 (your arena log 9 Dec): ships of one flag are not enemies
    if (enemyNow && escortSpares(world, ship, bot, believedShip(world, ship.id, enemyNow.id, ship.shipClass) ?? enemyNow)) bot.enemyId = -1; // LS-4b: by what it believes (a false flag fools it) // VIL-9: an escort lets other merchants be
    if (isFoe && enemyNow) {
      const known = believedShip(world, ship.id, enemyNow.id, ship.shipClass);
      if (known && !isFoe(ship, bot, known, enemyNow)) {
        bot.enemyId = -1; // LIFE-1: her flag shows now: no enemy of ours
        if (bot.mode === 'chase' || bot.mode === 'engage') bot.mode = 'idle';
      }
    }
    const candidates: ShipState[] = [];
    for (const o of world.ships) {
      if (o.id === ship.id || o.sunk || o.id === ignored) continue;
      if (world.sight && o.id !== bot.enemyId && !contactOf(world, ship.id, o.id)?.visible) continue;
      const known = believedShip(world, ship.id, o.id, ship.shipClass);
      if (known && (!isFoe || isFoe(ship, bot, known, o)) && !escortSpares(world, ship, bot, known) && o.prizeOf?.captorId !== ship.id && o.team !== ship.team && (mate || !sameFlag(ship, known)) && !brothers(o) && (!known.struck || o.id === bot.enemyId) && !protectedByPort(known) && (o.id === bot.enemyId || !inSafeFringe(known, BOTS.targetFringeM))) candidates.push(known); // M3b 3l: no NEW target in the fringe of a port's safe water
    }
    const chasers = (o: ShipState): number => world.bots.filter((b) => b !== bot && b.enemyId === o.id).length;
    let best: ShipState | undefined;
    let bestScore = Infinity;
    for (const o of candidates) {
      const score = targetScore(ship, o, chasers(o) * crowdWeight(bot), p, o.id === shooterId) - guardBonus(world, bot, o); // M3 step 7c: loners keep apart, packs join in
      if (score < bestScore) {
        bestScore = score;
        best = o;
      }
    }
    const current = candidates.find((o) => o.id === bot.enemyId);
    const keep = current && targetScore(ship, current, chasers(current) * crowdWeight(bot), p, current.id === shooterId) - guardBonus(world, bot, current) <= bestScore + p.switchMarginM;
    if (keep || !best || best.id === bot.enemyId) continue;
    bot.enemyId = best.id;
    // A bot that is running, mending or in port only notes its new enemy: it finishes what it
    // is doing first. (Before, a new target sent a half-mended bot straight back into the fight.)
    // ... except a ship waiting for a berth or lying idle outside a port: under fire it fights back (M4-6).
    const answering = best.id === shooterId && (bot.waitingBerth || bot.mode === 'idle');
    if (!answering && (bot.mode === 'flee' || bot.mode === 'repair' || bot.mode === 'port' || bot.mode === 'outlaw')) continue;
    if (answering) bot.waitingBerth = false;
    bot.mode = 'chase';
    bot.chaseSeconds = 0;
    bot.chaseStartDistance = Math.hypot(best.x - ship.x, best.y - ship.y);
    world.events.push({ type: 'targetChosen', shipId: ship.id, targetId: best.id, distance: bot.chaseStartDistance });
  }
}

function pilotOf(world: World, shipId: number): Pilot | undefined {
  return world.arena?.pilots.find((p) => p.shipId === shipId);
}

/** M4-3: a win for this pilot (a sinking or a capture); at winsToPeace the arena turns to peace. */
function creditWin(world: World, arena: ArenaState, winnerId: number, p: ArenaParams): void {
  const winner = pilotOf(world, winnerId);
  if (!winner || arena.peace) return;
  winner.points = (winner.points ?? winner.wins) + CREDIT.capturePoints;
  winner.wins++;
  arena.totalWins++;
  if (arena.totalWins >= p.winsToPeace) {
    arena.peace = true;
    world.events.push({ type: 'peace', totalWins: arena.totalWins });
  }
}

/**
 * One arena step, after stepWorld (it reads that step's events):
 * counts balls fired, hits and wins; sinks bring a respawn after respawnSeconds; at winsToPeace
 * the arena turns to peace; every retargetSeconds the bots choose their targets.
 */
export function stepArena(world: World, dt: number, islands: readonly Island[] = ISLANDS, p: ArenaParams = ARENA): void {
  const arena = world.arena;
  if (!arena) return;
  for (const e of [...world.events]) {
    if (e.type === 'gunFired') {
      const pilot = pilotOf(world, e.shipId); // one event per gun (ripple fire)
      if (pilot) pilot.balls += e.balls ?? 1; // grape: every small ball counts, so hits/ball stays honest
    } else if (e.type === 'hit' && e.zone === 'hull') {
      const pilot = pilotOf(world, e.byShipId);
      if (pilot && e.byShipId !== e.shipId) pilot.hullHits++;
    } else if (e.type === 'captured') {
      // M4-3 (D94): a capture is a win, like a sinking; the ship is lost to its pilot the first time it is taken.
      // It comes back (respawn) when its prize voyage ends: sold, lost, sunk; a released ship sails on in the same life.
      const taken = (arena.taken ??= []);
      const first = !taken.includes(e.shipId);
      if (first) {
        taken.push(e.shipId);
        const loser = pilotOf(world, e.shipId);
        if (loser) loser.losses++;
      }
      creditWin(world, arena, e.byShipId, p);
      const taker = pilotOf(world, e.byShipId);
      if (taker) {
        taker.captures = (taker.captures ?? 0) + 1;
        taker.gold = (taker.gold ?? 0) + e.gold;
      }
      arena.retargetSeconds = 0;
    } else if (e.type === 'prizeChoice' && e.choice === 'release') {
      arena.taken = (arena.taken ?? []).filter((id) => id !== e.shipId);
    } else if (e.type === 'prizeSold' || e.type === 'prizeLost') {
      if (e.type === 'prizeSold') {
        const owner = pilotOf(world, e.byShipId);
        if (owner) {
          owner.prizesSold = (owner.prizesSold ?? 0) + 1;
          owner.gold = (owner.gold ?? 0) + e.gold;
        }
      }
      arena.taken = (arena.taken ?? []).filter((id) => id !== e.shipId);
      arena.respawns.push({ shipId: e.shipId, seconds: p.respawnSeconds });
      arena.retargetSeconds = 0;
    } else if (e.type === 'sunk') {
      // M4-3: a ship already taken (a scuttled prize, or one sunk on its prize voyage) is no new loss; scuttling is no new win.
      const wasTaken = (arena.taken ?? []).includes(e.shipId);
      arena.taken = (arena.taken ?? []).filter((id) => id !== e.shipId);
      const scuttled = wasTaken && world.events.some((x) => x.type === 'prizeChoice' && x.shipId === e.shipId && x.choice === 'sink');
      const loser = wasTaken ? undefined : pilotOf(world, e.shipId);
      if (loser) loser.losses++;
      // MP-12: the win goes to the biggest contributor (not always the last ball); everybody who hurt it gets a share of the point.
      const credit = scuttled ? undefined : world.events.find((x) => x.type === 'credit' && x.shipId === e.shipId);
      if (credit && credit.type === 'credit' && !arena.peace) {
        for (const sh of credit.shares) {
          const pl = pilotOf(world, sh.id);
          if (pl) pl.points = (pl.points ?? pl.wins) + sh.share * CREDIT.sinkPoints;
        }
        const winner = pilotOf(world, credit.topId);
        if (winner) {
          winner.wins++;
          arena.totalWins++;
          if (arena.totalWins >= p.winsToPeace) {
            arena.peace = true;
            world.events.push({ type: 'peace', totalWins: arena.totalWins });
          }
        }
      }
      arena.respawns.push({ shipId: e.shipId, seconds: p.respawnSeconds });
      arena.retargetSeconds = 0; // whoever was after it looks for another target now
    }
  }
  for (const pilot of arena.pilots) pilot.sinceSeconds += dt;
  if (onTheSecond(world)) stepConvoys(world, islands); // Squadrons: caravans, once a second
  if (!arena.peace) stepEscapes(world, dt, p);

  // Sunk ships come back: a fresh ship of the same class at a random place.
  for (const r of arena.respawns) r.seconds -= dt;
  for (const r of arena.respawns.filter((x) => x.seconds <= 0)) {
    const ship = world.ships.find((s) => s.id === r.shipId);
    if (!ship) continue;
    const trader = !!SHIP_CLASSES[ship.shipClass]?.trader;
    const spot = (trader ? inPort(world, islands, ship.shipClass, world.ships) : null) ?? anywhere(world, islands, ship.shipClass, world.ships);
    if (!spot) {
      r.seconds = 1; // no room now: try again in a second
      continue;
    }
    Object.assign(ship, {
      x: spot.x,
      y: spot.y,
      headingRad: 2 * Math.PI * nextRandom(world),
      speed: 0,
      rudder: 0,
      sailLevel: 0,
      aground: false,
      reloadPort: 0,
      reloadStarboard: 0,
      hull: SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 1,
      sunk: false,
      repairing: false,
      offender: undefined,
      team: ship.prizeOf?.team ?? ship.id, // M4-3: a prize goes back to its own colours
    });
    refitShip(ship); // full sails and crew, the starting ammunition
    forgetCaptain(ship);
    if (arena.seed !== undefined) rebirthFlag(ship, arena.seed); // M4b 5b-2 (D82): a new crew sails under the birth flag
    if (trader) {
      // E1-3: a new merchant is Dutch, now and then she flies another nation's flag
      const other = nextRandom(world) < ECONOMY.merchantOtherFlagShare;
      ship.nation = other ? WAR_NATIONS[Math.floor(nextRandom(world) * WAR_NATIONS.length) % WAR_NATIONS.length]! : 'netherlands';
    }
    retellFlag(world, ship); // MP 19: whoever still remembers the old life learns the new flag
    loadCargo(world, ship);
    releaseEscortsOf(world, ship.id); // Squadrons: a new life ends the convoy
    const i = world.bots.findIndex((b) => b.shipId === ship.id);
    const fresh = newBot(ship.id, -1, world);
    rollSkills(ship, fresh, world); // M3 step 7c: a new life, a new crew
    if (i >= 0) world.bots[i] = fresh;
    else world.bots.push(fresh);
    const pilot = pilotOf(world, ship.id);
    if (pilot) pilot.sinceSeconds = 0;
    world.events.push({ type: 'respawn', shipId: ship.id, x: spot.x, y: spot.y });
  }
  arena.respawns = arena.respawns.filter((x) => x.seconds > 0);

  // Targets: in peace nobody has one; in war look round every retargetSeconds.
  if (arena.peace) {
    for (const bot of world.bots) bot.enemyId = -1;
    return;
  }
  noteHits(world, dt, p);
  arena.retargetSeconds -= dt;
  if (arena.retargetSeconds <= 0) {
    chooseTargets(world, p);
    arena.retargetSeconds = p.retargetSeconds;
  }
}
