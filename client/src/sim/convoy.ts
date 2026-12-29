/**
 * Squadrons (D54): convoys and caravans.
 *
 * Words: a CARAVAN is a leader (the first trader) with its followers (more traders, the same flag, one destination: the
 * leader's) and its escorts (warships of the same flag that keep a station beside the group and answer threats).
 * Squadrons 1 (9 Dec): a trader and one escort at the start of an arena.
 * Squadrons 2 (9 Dec, the developer's rules):
 *   - a trader in port (a new life, or the end of a voyage) lies there up to `waitS` for an escort; a free warship of her flag
 *     that is not busy sails to the port; when it is near (`meetM`) the group sails, the escort joins on the way;
 *   - a second trader of the same flag that comes to the port meanwhile joins the first one (the first one chooses the way);
 *   - the leader sunk: the next trader leads and the caravan sails on; no trader left: the escorts are free (and look for
 *     traders that wait in a port); after `waitS` without an escort the trader sails alone, and a free warship of her flag
 *     in sight (`adoptM`) takes her under guard on the way;
 *   - a lone trader or another caravan of the same flag on the same way and close (`joinTraderM`) joins: caravans merge;
 *   - the voyage ends in a port: the caravan breaks up and, if a free escort is near, forms again for the next voyage.
 * The numbers are in data/convoy.json. Pure rules, no Phaser; the only random numbers are in the world's generator (none here).
 */
import { isPirate } from './nation';
import { payerOf, purseAt } from './economy';
import { retellFlag } from './nation';
import { noteJoins, openVoyage, stepVoyagePay } from './convoyReward';
import convoyJson from '../data/convoy.json';
import { SHIP_CLASSES } from './data';
import { PORTS, portsCached } from './port';
import { nearestOpenWater } from './spawn';
import { captainOfMate, isMate } from './squad';
import type { BotState, Island, ShipState, World } from './types';

export interface ConvoyParams {
  leashM: number; // VIL-9: an escort farther than this from its caravan sails back
  returnM: number; // VIL-9: ... until it is this close again
  holdFromScale: number; // CV-1: leaders wait only in a sea at least this fast (LAN 1.5; not Solo 1.15, not the arena)
  holdFromM: number; // CV-1: a leader at sea waits when her nearest guard is farther than this
  holdUntilM: number; // ... until the guard is this close
  holdMaxM: number; // ... a guard farther than this is not waited for (she could not come up in time)
  holdSeconds: number; // ... and at most this long for one separation
  holdNearPortM: number; // ... never this close to the port she sails to
  holdSpeedMps: number; // ... the speed she keeps meanwhile (a ship needs a little way on to steer)
  finishHullShare: number; // VIL-9: an enemy with this share of hull left (or struck) may be finished off
  finishRangeM: number; // VIL-9: ... when it is this close
  defendM: number; // VIL-9: an enemy that hit the escort and is this close is fought
  share: number; // the part of the traders that get an escort at the start
  stationM: number; // the escort's place: this far astern of the leader
  joinM: number; // within this distance of its station the ship only matches the leader's course and speed
  seekM: number; // beyond this the escort has lost the caravan (it keeps looking for `giveUpS`)
  startGapM: number; // the escort starts this far from the trader
  guardRangeM: number; // an enemy this close to a trader of the caravan is the escort's business
  guardBonusM: number; // ... worth this many metres of distance more as a target
  catchUpSails: number; // sails when far from the station
  speedMargin: number; // wanted speed = the leader's speed x this
  stayM: number; // a trader with her escort this close keeps her course under threat
  waitS: number; // a trader waits this long in port for an escort
  waitEscortS: number; // VIL-8: ... and this long in all when an escort is already on its way to her
  hireNearerShare: number; // VIL-8: a ship for hire is taken instead of one of her flag when it is nearer than this share of the way
  cooldownS: number; // ... and not again for this long after she left the port
  meetM: number; // a waiting caravan sails when an escort is this close
  groupM: number; // traders of one flag this close in port wait as one group
  portM: number; // this close to an anchorage is "in port"
  matchRangeM: number; // a waiting trader is given a free escort from this far
  adoptM: number; // a sailing trader without an escort is taken by a free warship this close (in sight)
  joinTraderM: number; // traders / caravans this close and on one way go together
  sameDestM: number; // "one way": the stops are this close
  maxEscortShare: number; // at most this share of the warships of the world escort at one time
  escortHullShare: number; // a warship with less hull is not sent to escort
  busyEnemyM: number; // a warship with an enemy this close is busy (no escort)
  regroupM: number; // Squadrons 3c: a leader whose escort or follower is farther than this eases her sails so it can catch up
  slowSails: number; // ... down to this sail level
  paceShare?: number; // E2-1b: a leader with followers sails at this share of her slowest follower's full speed
  stragglerPaceShare?: number; // E2-1b: ... and at this share while a straggler is farther than regroupM
  awaitM: number; // ... but only for members within this distance (a member farther away is lost)
  rewardTraderGold: number; // UI 5: a trader that arrives with her caravan gets this
  rewardEscortGold: number; // ... an escort this
  rewardPerTraderGold: number; // ... and this for every trader that arrived
  rewardFoughtMult: number; // ... times this when it also fought for the caravan
  arriveWindowS: number; // a member is paid when it arrives within this many seconds of the leader (before or after)
  tradersPerEscort: number; // E1-4b: a caravan gets one escort for every this many traders (3 traders: one, 4 to 6: two)
  giveUpS: number; // an escort that has been out of reach of its caravan this long is free again
}

export const CONVOY: ConvoyParams = convoyJson;

const isTrader = (s: ShipState): boolean => !!SHIP_CLASSES[s.shipClass]?.trader;
const alive = (s: ShipState | undefined): s is ShipState => !!s && !s.sunk && !s.struck && !s.prizeOf;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

const shipOf = (world: World, id: number): ShipState | undefined => world.ships.find((s) => s.id === id);
/**
 * Squadrons 3: in the arena a caravan is one team (the leader's number). In Solo the team already says who is your friend
 * (0) and who is the enemy (1), and a caravan has one flag, so one side: the team is never changed there.
 */
function setSide(world: World, ship: ShipState, team: number): void {
  if (world.arena) ship.team = team;
}

/** Solo: your friends (team 0) keep to their own work (sim/friends.ts); only the other side sails in caravans. */
const inCaravans = (world: World, s: ShipState): boolean => !!world.arena || !!world.fleet || s.team !== 0; // LIFE-1: with nations at war your own side has its convoys too

/** LIFE-1: may this warship be hired by that merchant? In the arena any; in Solo and LAN only the neutral Dutch hire a foreign flag. */
const mayHire = (world: World, w: ShipState, t: ShipState): boolean => !!world.arena || (world.fleet ? t.nation === 'netherlands' : w.team === t.team);

const botOf = (world: World, id: number): BotState | undefined => world.bots.find((b) => b.shipId === id);

/** The leader of the caravan this warship guards (undefined when it guards nobody, or she is gone / struck / taken / of another side). */
export function escorteeOf(world: World, bot: BotState): ShipState | undefined {
  if (bot.escortOf === undefined) return undefined;
  const mine = shipOf(world, bot.shipId);
  const t = shipOf(world, bot.escortOf);
  if (!mine || mine.sunk || !alive(t) || (t.team !== mine.team && !(world.fleet && t.nation === 'netherlands'))) return undefined; // LIFE-1: a hired escort keeps her own side
  return t;
}

/** VIL-9 (your test 14 Dec): a warship on escort duty leaves other nations' merchants alone (pirates and renegades are fair game). */
export function escortSpares(world: World, ship: ShipState, bot: BotState, other: ShipState): boolean {
  if (isPirate(ship) || bot.renegade || ship.prizeOf || !escorteeOf(world, bot)) return false;
  if (!isTrader(other) || isPirate(other)) return false;
  return !world.bots.some((b) => b.shipId === other.id && b.renegade);
}

/**
 * VIL-9: the escort's leash. Farther than `leashM` from every trader of its caravan it breaks off and sails back (until within
 * `returnM`). Two exceptions: the enemy is nearly beaten and close (it finishes the fight, but never past twice the leash), or
 * the enemy that hit it is close (it defends itself). Returns true while the escort must sail back.
 */
export function recallEscort(world: World, ship: ShipState, bot: BotState, enemy: ShipState | undefined, p: ConvoyParams = CONVOY): boolean {
  const leader = escorteeOf(world, bot);
  const params = SHIP_CLASSES[ship.shipClass];
  if (!leader || !params || ship.hull < params.hullPoints * 0.5) {
    delete bot.escortRecall;
    return false;
  }
  const far = Math.min(...tradersOfCaravan(world, leader.id).map((t) => dist(t, ship)));
  if (far > p.leashM) bot.escortRecall = true;
  else if (far <= p.returnM) delete bot.escortRecall;
  if (!bot.escortRecall) return false;
  if (!enemy || enemy.sunk) return true;
  const d = dist(enemy, ship);
  if (bot.hitBy?.id === enemy.id && d <= p.defendM) return false;
  const hull = SHIP_CLASSES[enemy.shipClass]?.hullPoints ?? 0;
  const beaten = !!enemy.struck || enemy.hull <= hull * p.finishHullShare;
  return !(beaten && d <= p.finishRangeM && far <= p.leashM * 2);
}

/**
 * CV-1 (your decision 23 Dec): should this leader wait at sea for her guard? Yes when no guard is near and one that can come is not too far
 * off. No close to the port she sails to, and not longer than `holdSeconds`: then she sails on, and waits again only after a guard was with
 * her. A guard that runs, goes for repair or is badly hurt is not waited for. Only on a LAN (`holdFromScale`): at x1 six test arenas had
 * 141 voyages instead of 175, and the guards were no closer. Called once a second; keeps `bot.hold` of the leader.
 */
export function stepHold(world: World, lb: BotState, leader: ShipState, inPort = false, p: ConvoyParams = CONVOY): 'hold' | 'sailOn' | null {
  if ((world.speedScale ?? 1) < p.holdFromScale) {
    delete lb.hold;
    return null;
  }
  let near = Infinity; // the nearest guard of all
  let coming = Infinity; // ... and of those that can come
  for (const b of world.bots) {
    if (b.escortOf !== leader.id) continue;
    const g = shipOf(world, b.shipId);
    if (!alive(g)) continue;
    const d = dist(g, leader);
    near = Math.min(near, d);
    const hull = SHIP_CLASSES[g.shipClass]?.hullPoints ?? 0;
    if (b.mode !== 'port' && b.mode !== 'repair' && b.mode !== 'flee' && g.hull >= hull * 0.5) coming = Math.min(coming, d);
  }
  const was = lb.hold?.on === true;
  if (near <= p.holdUntilM) {
    delete lb.hold;
    return was ? 'sailOn' : null;
  }
  const spent = lb.hold?.seconds ?? 0;
  const toPort = lb.tradeTo ? dist(lb.tradeTo, leader) : Infinity;
  const on =
    !inPort && lb.mode === 'trade' && !lb.wait && lb.caravanOf === undefined && spent < p.holdSeconds && toPort > p.holdNearPortM && coming <= p.holdMaxM && coming > (was ? p.holdUntilM : p.holdFromM) && near > (was ? p.holdUntilM : p.holdFromM);
  if (!on && !lb.hold) return null;
  lb.hold = { seconds: spent + (on ? 1 : 0), on };
  return on === was ? null : on ? 'hold' : 'sailOn';
}

/** The leader a ship keeps station on: for an escort the leader it guards, for a follower her leader. `follower`: true for a trader. */
export function guideOf(world: World, bot: BotState): { leader: ShipState; follower: boolean } | undefined {
  const captain = captainOfMate(world, bot.shipId); // CR-4a: a companion keeps the same place beside the free captain
  if (captain) return { leader: captain, follower: false };
  const e = escorteeOf(world, bot);
  if (e) return { leader: e, follower: false };
  if (bot.caravanOf === undefined) return undefined;
  const mine = shipOf(world, bot.shipId);
  const l = shipOf(world, bot.caravanOf);
  if (!mine || mine.sunk || !alive(l) || l.team !== mine.team) return undefined;
  return { leader: l, follower: true };
}

/** The ships of a caravan that are traders: the leader and its followers (alive). */
export function tradersOfCaravan(world: World, leaderId: number): ShipState[] {
  const out: ShipState[] = [];
  const l = shipOf(world, leaderId);
  if (l && alive(l)) out.push(l);
  for (const b of world.bots) {
    if (b.caravanOf !== leaderId) continue;
    const s = shipOf(world, b.shipId);
    if (s && alive(s)) out.push(s);
  }
  return out;
}

/** The pair breaks up: the escort is on its own again (its own side). */
export function releaseEscort(world: World, bot: BotState): void {
  delete bot.escortAway;
  delete bot.escortRecall;
  if (bot.escortOf === undefined) return;
  delete bot.escortOf;
  const mine = shipOf(world, bot.shipId);
  if (mine && !mine.prizeOf) setSide(world, mine, mine.id);
}

/** A trader leaves the caravan she sailed in (her own side again). */
export function releaseFollower(world: World, bot: BotState): void {
  if (bot.caravanOf === undefined) return;
  delete bot.caravanOf;
  const mine = shipOf(world, bot.shipId);
  if (mine && !mine.prizeOf) setSide(world, mine, mine.id);
}

/** All ships of the caravan of this leader take one side (the leader's number). */
function setTeam(world: World, leaderId: number): void {
  const l = shipOf(world, leaderId);
  if (!l || l.prizeOf) return;
  setSide(world, l, l.id);
  for (const b of world.bots) {
    if (b.escortOf !== leaderId && b.caravanOf !== leaderId) continue;
    const s = shipOf(world, b.shipId);
    if (s && !s.prizeOf) setSide(world, s, l.id);
  }
}

/**
 * The leader is gone (sunk, struck, taken or a new life): a follower takes over (the lowest number) with the other followers and
 * all escorts; with no follower left the escorts are free. Returns the new leader's id, or -1.
 */
/**
 * Squadrons 3c (your question 9 Dec: guards far from the traders): the distance of the farthest member of this leader's caravan that
 * she waits for (an escort or a follower, not one that lies in a port, and within `awaitM`); 0 when there is none.
 */
export function stragglerM(world: World, leaderId: number, p: ConvoyParams = CONVOY): number {
  const l = shipOf(world, leaderId);
  if (!l) return 0;
  let far = 0;
  for (const b of world.bots) {
    if (b.escortOf !== leaderId && b.caravanOf !== leaderId) continue;
    const m = shipOf(world, b.shipId);
    if (!m || !alive(m)) continue;
    const d = dist(m, l);
    if (d <= p.awaitM && d > far) far = d;
  }
  return far;
}

export function dropLeader(world: World, leaderId: number): number {
  const followers = world.bots.filter((b) => b.caravanOf === leaderId && alive(shipOf(world, b.shipId)));
  const escorts = world.bots.filter((b) => b.escortOf === leaderId);
  // followers that are gone themselves lose the link too
  for (const b of world.bots) if (b.caravanOf === leaderId && !alive(shipOf(world, b.shipId))) delete b.caravanOf;
  const next = followers.map((b) => b.shipId).sort((a, b) => a - b)[0];
  if (next === undefined) {
    for (const b of escorts) releaseEscort(world, b);
    return -1;
  }
  const nb = botOf(world, next)!;
  delete nb.caravanOf;
  for (const b of followers) if (b.shipId !== next) b.caravanOf = next;
  for (const b of escorts) b.escortOf = next;
  setTeam(world, next);
  const old = shipOf(world, leaderId);
  if (old && !old.prizeOf) setSide(world, old, old.id);
  world.events.push({ type: 'convoyNote', what: 'leader', shipId: next, otherId: leaderId, n: followers.length, m: escorts.length });
  return next;
}

/** A ship got a new life (or went away): the caravans it led are handed on, its own links are cut (kept for the Squadrons 1 name). */
export function releaseEscortsOf(world: World, shipId: number): void {
  dropLeader(world, shipId);
  const b = botOf(world, shipId);
  if (b) {
    delete b.escortOf;
    delete b.caravanOf;
  }
}

/** The place of the escort / follower: astern of the leader, a little to one side (by the ship's number). */
export function stationPoint(leader: ShipState, shipId: number, p: ConvoyParams = CONVOY, follower = false): { x: number; y: number } {
  const back = leader.headingRad + Math.PI;
  const side = shipId % 2 === 0 ? 1 : -1;
  const lateral = back + (side * Math.PI) / 2;
  const behind = follower ? p.stationM * 0.7 : p.stationM;
  const wide = follower ? p.stationM * (0.55 + 0.3 * ((shipId >> 1) % 2)) : p.stationM * 0.35;
  return { x: leader.x + Math.cos(back) * behind + Math.cos(lateral) * wide, y: leader.y + Math.sin(back) * behind + Math.sin(lateral) * wide };
}

/** Metres the escort takes off the distance of an enemy that threatens a trader of its caravan (0 for any other target). */
export function guardBonus(world: World, bot: BotState, enemy: { x: number; y: number }, p: ConvoyParams = CONVOY): number {
  const t = escorteeOf(world, bot);
  if (!t) return 0;
  return tradersOfCaravan(world, t.id).some((s) => dist(enemy, s) <= p.guardRangeM) ? p.guardBonusM : 0;
}

/**
 * Pairs the traders with warships at the start (no random numbers, so the same world gives the same convoys).
 * Returns the (escort, trader) ids made. Pirates and traders are never escorts.
 */
export function assignConvoys(world: World, islands: readonly Island[], p: ConvoyParams = CONVOY): { escortId: number; traderId: number }[] {
  const made: { escortId: number; traderId: number }[] = [];
  const traders = world.ships.filter((s) => isTrader(s) && !s.sunk);
  const free = world.ships.filter((s) => !isTrader(s) && !s.sunk && s.nation !== 'pirates');
  traders.forEach((trader, k) => {
    if (Math.floor((k + 1) * p.share + 1e-9) <= Math.floor(k * p.share + 1e-9)) return;
    let best: ShipState | undefined;
    let bestD = Infinity;
    for (const w of free) {
      const d = dist(w, trader);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    const bot = best ? botOf(world, best.id) : undefined;
    if (!best || !bot) return;
    free.splice(free.indexOf(best), 1);
    const params = SHIP_CLASSES[best.shipClass];
    const spot = params ? nearestOpenWater(trader.x - Math.cos(trader.headingRad) * p.startGapM, trader.y - Math.sin(trader.headingRad) * p.startGapM, params, islands) : null;
    if (spot) {
      best.x = spot.x;
      best.y = spot.y;
    }
    best.headingRad = trader.headingRad;
    best.team = trader.team;
    if (trader.nation !== 'netherlands') best.nation = trader.nation; // E1-3: a Dutch trader hires her guard under its own flag
    retellFlag(world, best);
    bot.escortOf = trader.id;
    made.push({ escortId: best.id, traderId: trader.id });
  });
  return made;
}

/** UI 3: is this trader part of a caravan: a follower, or a leader with followers or escorts? */
export function inCaravan(world: World, bot: BotState, shipId: number): boolean {
  if (bot.caravanOf !== undefined) return true;
  return world.bots.some((b) => b.caravanOf === shipId || b.escortOf === shipId);
}

/** A trader whose caravan has an escort close (within `nearM`) does not break away from the group: the escort answers the threat. */
export function escortNear(world: World, traderId: number, nearM: number = CONVOY.stayM): boolean {
  const t = shipOf(world, traderId);
  if (!t) return false;
  const leaderId = botOf(world, traderId)?.caravanOf ?? traderId;
  return world.bots.some((b) => {
    if (b.escortOf !== leaderId) return false;
    const e = shipOf(world, b.shipId);
    return !!e && !e.sunk && dist(e, t) <= nearM;
  });
}

/**
 * Squadrons 2: is this escort on duty (keeps its station, or sails to its caravan) instead of hunting its enemy? Yes unless the
 * enemy is near the escort (`busyEnemyM`) or near a trader of the caravan (`guardRangeM`), or the escort is badly hurt.
 */
export function onDuty(world: World, ship: ShipState, leader: ShipState, enemy: { x: number; y: number } | undefined, p: ConvoyParams = CONVOY): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || ship.hull < params.hullPoints * 0.5) return false;
  if (!enemy) return true;
  if (dist(enemy, ship) <= p.busyEnemyM) return false;
  return !tradersOfCaravan(world, leader.id).some((t) => dist(enemy, t) <= p.guardRangeM);
}

/** Is this warship free to escort now: its own side, sound, no enemy close, in no fight, not already escorting. */
export function canEscort(world: World, ship: ShipState, bot: BotState, p: ConvoyParams = CONVOY): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || params.trader || !alive(ship) || ship.offender || ship.aground || ship.repairing || !inCaravans(world, ship)) return false;
  if (ship.nation === 'pirates' || bot.renegade || bot.escortOf !== undefined || isMate(world, ship.id)) return false;
  if (bot.postId !== undefined && bot.villageId === bot.postId) return false; // VIL-8: sent to take a village
  if (ship.hull < params.hullPoints * p.escortHullShare) return false;
  if (['engage', 'ram', 'finish', 'board', 'flee', 'repair', 'port', 'outlaw', 'breakOff'].includes(bot.mode)) return false;
  if (bot.enemyId >= 0) {
    const enemy = shipOf(world, bot.enemyId);
    if (enemy && !enemy.sunk && dist(enemy, ship) < p.busyEnemyM) return false;
  }
  return true;
}

function nearPort(islands: readonly Island[], s: { x: number; y: number }, p: ConvoyParams): { x: number; y: number; name: string } | undefined {
  let best: { x: number; y: number; name: string } | undefined;
  let bestD = p.portM;
  for (const port of portsCached(islands)) {
    if (port.haven) continue;
    const d = dist(port, s);
    if (d <= bestD) {
      bestD = d;
      best = port;
    }
  }
  return best;
}

/**
 * One step of the caravans, once a second: repairs the links, starts and ends the waiting in port, hands escorts to traders,
 * joins and merges caravans, breaks them up at the end of a voyage. Events `convoyNote` tell the log.
 */
export function stepConvoys(world: World, islands: readonly Island[], p: ConvoyParams = CONVOY): void {
  const note = (what: 'wait' | 'escort' | 'join' | 'merge' | 'depart' | 'end' | 'leader' | 'hold' | 'sailOn', shipId: number, extra: { otherId?: number; n?: number; m?: number; text?: string } = {}): void => {
    world.events.push({ type: 'convoyNote', what, shipId, ...extra });
  };
  for (const b of world.bots) {
    if (b.wait) b.wait.seconds += 1;
    if (b.waitCooldown !== undefined) {
      b.waitCooldown -= 1;
      if (b.waitCooldown <= 0) delete b.waitCooldown;
    }
  }

  // --- 1. links: a gone leader is replaced, a gone escort or follower drops out ---
  const leaderIds = new Set<number>();
  for (const b of world.bots) {
    if (b.escortOf !== undefined) leaderIds.add(b.escortOf);
    if (b.caravanOf !== undefined) leaderIds.add(b.caravanOf);
  }
  for (const id of leaderIds) {
    const l = shipOf(world, id);
    const lb = botOf(world, id);
    if (!alive(l) || !lb || lb.caravanOf !== undefined) {
      const heirs = world.bots.filter((b) => b.caravanOf === id && alive(shipOf(world, b.shipId))).length;
      const next = dropLeader(world, id);
      if (next < 0 && heirs === 0) note('end', id, { text: 'the caravan lost its last trader' });
    }
  }
  for (const b of world.bots) {
    const s = shipOf(world, b.shipId);
    if (b.escortOf !== undefined && (!s || s.sunk || s.prizeOf)) delete b.escortOf;
    if (b.caravanOf !== undefined && (!s || s.sunk || s.prizeOf)) delete b.caravanOf;
    // UI 3 (your arena log 10 Dec: a pirate and a Frenchman in one caravan): an escort that turns pirate (hidden under a false flag or
    // a renegade) leaves the caravan at once; it hunts instead of guarding.
    if (s && b.escortOf !== undefined && !s.sunk && (s.nation === 'pirates' || b.renegade)) {
      releaseEscort(world, b);
      note('end', s.id, { text: 'the escort turned pirate and left the caravan' });
    }
    if (s?.struck) {
      if (b.escortOf !== undefined) releaseEscort(world, b);
      if (b.caravanOf !== undefined) releaseFollower(world, b);
    }
  }

  // FIX-1: only ships with a helmsman of ours: a captain (a person) in a taken caravel is no caravan trader. He was counted as one, and the step failed once a second.
  const traders = world.ships.filter((s) => isTrader(s) && alive(s) && s.nation !== 'pirates' && inCaravans(world, s) && botOf(world, s.id) !== undefined && botOf(world, s.id)!.ward === undefined); // CR-3b: not one in the care of a captain
  const warships = world.ships.filter((s) => !isTrader(s) && alive(s));
  const isLeader = (s: ShipState): boolean => botOf(world, s.id)?.caravanOf === undefined;
  const followersOf = (id: number): BotState[] => world.bots.filter((b) => b.caravanOf === id && alive(shipOf(world, b.shipId)));
  const escortsOf = (id: number): BotState[] => world.bots.filter((b) => b.escortOf === id);
  const escortCap = Math.ceil(p.maxEscortShare * warships.filter((w) => w.nation !== 'pirates').length - 1e-9);
  let escorting = world.bots.filter((b) => b.escortOf !== undefined).length;

  // --- 2. the voyage ends in port: the caravan breaks up (it forms again below when a free escort is near) ---
  for (const t of traders) {
    const tb = botOf(world, t.id);
    if (!tb || tb.caravanOf !== undefined || tb.wait || tb.waitCooldown !== undefined) continue;
    const members = followersOf(t.id);
    const guards = escortsOf(t.id);
    if (members.length === 0 && guards.length === 0) continue;
    const port = nearPort(islands, t, p);
    if (!port || !tb.tradeTo || dist(port, tb.tradeTo) > 60) continue;
    openVoyage(world, port, t, members.map((m) => shipOf(world, m.shipId)).filter(alive), guards.map((g) => shipOf(world, g.shipId)).filter(alive), p, payerOf(t)); // UI 5: the members that arrive within a minute are paid
    for (const g of guards) releaseEscort(world, g);
    for (const f of members) releaseFollower(world, f);
    escorting -= guards.length;
    note('end', t.id, { n: members.length + 1, m: guards.length, text: `arrived at ${port.name}` });
  }

  // --- 3. a trader in port waits for an escort (only when there is a chance of one) ---
  const freeFor = (flag: string | undefined, from: { x: number; y: number }, range: number): ShipState | undefined => {
    let best: ShipState | undefined;
    let bestD = range;
    for (const w of warships) {
      const wb = botOf(world, w.id);
      if (!wb || w.nation !== flag || !canEscort(world, w, wb, p)) continue;
      const d = dist(w, from);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  };
  // E1-2b (your yes 14 Dec): no free warship of her flag: the port she loaded at hires one of another flag, and pays it on arrival.
  const hireFor = (t: ShipState): ShipState | undefined => {
    const payer = payerOf(t);
    const money = payer === undefined ? undefined : purseAt(world, payer);
    if (!money || money.treasury < p.rewardEscortGold + p.rewardPerTraderGold) return undefined;
    let best: ShipState | undefined;
    let bestD = p.matchRangeM;
    for (const w of warships) {
      const wb = botOf(world, w.id);
      if (!wb || w.nation === t.nation || !mayHire(world, w, t) || !canEscort(world, w, wb, p)) continue;
      const d = dist(w, t);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  };
  const waiting = (): ShipState[] => traders.filter((t) => botOf(world, t.id)?.wait !== undefined).sort((a, b) => botOf(world, b.id)!.wait!.seconds - botOf(world, a.id)!.wait!.seconds || a.id - b.id);
  for (const t of traders) {
    const tb = botOf(world, t.id);
    if (!tb || tb.wait || tb.waitCooldown !== undefined || tb.caravanOf !== undefined || escortsOf(t.id).length > 0 || followersOf(t.id).length > 0) continue;
    if (tb.hitBy || t.aground || t.repairing) continue;
    const port = nearPort(islands, t, p);
    if (!port) continue;
    const mate = waiting().find((o) => o.id !== t.id && o.nation === t.nation && dist(o, t) <= p.groupM);
    if (!mate && (escorting >= escortCap || !(freeFor(t.nation, t, p.matchRangeM) || hireFor(t)))) continue;
    tb.wait = { seconds: 0 };
    note('wait', t.id, { text: port.name });
  }

  // --- 4. waiting traders of one flag form a group (the one that waited longest leads) ---
  for (const t of waiting()) {
    const tb = botOf(world, t.id)!;
    if (tb.caravanOf !== undefined || followersOf(t.id).length > 0 || escortsOf(t.id).length > 0) continue;
    const lead = waiting().find((o) => o.id !== t.id && o.nation === t.nation && isLeader(o) && dist(o, t) <= p.groupM && botOf(world, o.id)!.wait!.seconds >= tb.wait!.seconds && (botOf(world, o.id)!.wait!.seconds > tb.wait!.seconds || o.id < t.id));
    if (!lead) continue;
    tb.caravanOf = lead.id;
    setTeam(world, lead.id);
    note('join', t.id, { otherId: lead.id, text: 'trader' });
  }

  // --- 5. leaders without an escort get one: a waiting one from far (the escort comes to the port), a sailing one from in sight ---
  for (const t of traders) {
    const tb = botOf(world, t.id);
    if (!tb || tb.caravanOf !== undefined || escortsOf(t.id).length >= Math.max(1, Math.ceil((1 + followersOf(t.id).length) / p.tradersPerEscort - 1e-9)) || escorting >= escortCap) continue;
    if (tb.hitBy) continue;
    let own = freeFor(t.nation, t, tb.wait ? p.matchRangeM : p.adoptM);
    const hired = tb.wait ? hireFor(t) : undefined;
    // VIL-8 (your yes 14 Dec): the nearer one comes: a far ship of her own flag does not beat a near one for hire.
    if (own && hired && dist(hired, t) < dist(own, t) * p.hireNearerShare) own = undefined;
    const w = own ?? hired;
    if (!w) continue;
    const wb = botOf(world, w.id)!;
    wb.escortOf = t.id;
    delete wb.escortAway;
    escorting++;
    setTeam(world, t.id);
    note('escort', w.id, { otherId: t.id, n: Math.round(dist(w, t)), text: !own ? `is hired by ${t.consign!.guild ? 'the Dutch guild' : (PORTS[t.consign!.from]?.name ?? 'the port')} and comes to the side` : tb.wait ? 'comes to the port' : 'takes the caravan under guard' });
  }

  // --- 6. sailing caravans (and lone traders) of one flag on one way merge; a lone trader joins one ---
  const sailing = traders.filter((t) => isLeader(t) && !botOf(world, t.id)!.wait && botOf(world, t.id)!.tradeTo !== undefined && !nearPort(islands, t, p)); // (not in port: a caravan that just broke up there must not merge again at once)
  const size = (t: ShipState): number => 1 + followersOf(t.id).length + escortsOf(t.id).length;
  const merged = new Set<number>();
  for (const a of sailing) {
    if (merged.has(a.id)) continue;
    for (const b of sailing) {
      if (b.id === a.id || merged.has(b.id) || merged.has(a.id)) continue;
      if (a.nation !== b.nation || dist(a, b) > p.joinTraderM) continue;
      const ta = botOf(world, a.id)!.tradeTo!;
      const tb = botOf(world, b.id)!.tradeTo!;
      if (dist(ta, tb) > p.sameDestM) continue;
      // the bigger caravan (then the lower number) keeps its leader
      const [keep, give] = size(a) > size(b) || (size(a) === size(b) && a.id < b.id) ? [a, b] : [b, a];
      const gb = botOf(world, give.id)!;
      const n = followersOf(give.id).length + 1;
      for (const f of followersOf(give.id)) f.caravanOf = keep.id;
      for (const g of escortsOf(give.id)) g.escortOf = keep.id;
      gb.caravanOf = keep.id;
      merged.add(give.id);
      setTeam(world, keep.id);
      note('merge', give.id, { otherId: keep.id, n, text: n > 1 ? 'caravan' : 'trader' });
    }
  }

  // --- 7. leave the port: an escort is near, or the wait is over ---
  for (const t of traders) {
    const tb = botOf(world, t.id);
    if (!tb?.wait || tb.caravanOf !== undefined) continue;
    const guards = escortsOf(t.id);
    const met = guards.some((g) => {
      const s = shipOf(world, g.shipId);
      return !!s && dist(s, t) <= p.meetM;
    });
    // VIL-8: an escort on its way is waited for longer (your log 14 Dec: merchants left before the hired ship came up).
    if (!met && tb.wait.seconds < (guards.length > 0 ? p.waitEscortS : p.waitS)) continue;
    const members = followersOf(t.id);
    for (const f of [tb, ...members]) {
      delete f.wait;
      f.waitCooldown = p.cooldownS;
    }
    note('depart', t.id, { n: members.length + 1, m: guards.length, text: met ? 'with an escort' : guards.length > 0 ? 'the escort is on its way' : 'alone' });
  }

  // --- 8. followers take the leader's way; an escort that cannot find its caravan for long is free ---
  for (const b of world.bots) {
    if (b.caravanOf !== undefined) {
      const lb = botOf(world, b.caravanOf);
      if (lb?.tradeTo) b.tradeTo = { ...lb.tradeTo };
      if (lb && !lb.wait && b.wait) delete b.wait; // the group sailed
      if (lb?.wait && !b.wait) b.wait = { seconds: lb.wait.seconds }; // ... and lies in port with the leader
    }
    if (b.caravanOf !== undefined) {
      const f = shipOf(world, b.shipId);
      const l = shipOf(world, b.caravanOf);
      const lb = botOf(world, b.caravanOf);
      if (f && l) {
        if (lb?.wait || dist(f, l) <= p.awaitM) delete b.escortAway;
        else {
          b.escortAway = (b.escortAway ?? 0) + 1;
          if (b.escortAway > p.giveUpS) {
            releaseFollower(world, b);
            delete b.escortAway;
            note('end', f.id, { otherId: l.id, text: 'trader fell out of the caravan' });
          }
        }
      }
    }
    if (b.escortOf !== undefined) {
      const e = shipOf(world, b.shipId);
      const l = shipOf(world, b.escortOf);
      const lb = botOf(world, b.escortOf);
      if (!e || !l) continue;
      if (lb?.wait || dist(e, l) <= p.seekM) delete b.escortAway;
      else {
        b.escortAway = (b.escortAway ?? 0) + 1;
        if (b.escortAway > p.giveUpS) {
          releaseEscort(world, b);
          note('end', e.id, { otherId: l.id, text: 'escort lost its caravan' });
        }
      }
    }
  }

  // --- 9. CV-1: a leader at sea waits for a guard who fell behind ---
  for (const lb of world.bots) {
    const l = shipOf(world, lb.shipId);
    if (!alive(l) || !isTrader(l)) continue;
    const before = lb.hold?.seconds ?? 0;
    const said = stepHold(world, lb, l, nearPort(islands, l, p) !== undefined, p);
    if (!said) continue;
    const guards = escortsOf(l.id).map((g) => shipOf(world, g.shipId)).filter(alive);
    const g = guards.sort((a, b) => dist(a, l) - dist(b, l))[0];
    const d = g ? Math.round(dist(g, l)) : 0;
    if (said === 'hold') note('hold', l.id, { otherId: g?.id, n: d });
    else note('sailOn', l.id, { n: lb.hold?.seconds ?? before, text: g && d <= p.holdUntilM ? 'the guard is back' : `the guard is ${d} m away` });
  }

  numberCaravans(world);
  noteJoins(world); // UI 5
  stepVoyagePay(world, p); // UI 5
}


/**
 * Squadrons 3 (your idea 9 Dec): every ship of a caravan (traders, escorts, the leader) carries the caravan's serial number, so the
 * screen can show a badge. A new group gets the next number; a group that already holds numbers keeps the smallest one that no
 * other group took in this pass (a merge keeps the older number, a leader lost keeps the number); ships out of any caravan lose it.
 * The numbers are for the eye only: no rule reads them.
 */
export function numberCaravans(world: World): void {
  const members = new Map<number, number[]>(); // leader id -> ship ids (leader first)
  for (const b of world.bots) {
    const leader = b.caravanOf ?? b.escortOf;
    if (leader === undefined) continue;
    if (!members.has(leader)) members.set(leader, [leader]);
    members.get(leader)!.push(b.shipId);
  }
  const taken = new Set<number>();
  const groups = [...members.entries()].sort((a, b) => a[0] - b[0]);
  const assigned = new Map<number, number>();
  for (const [, ids] of groups) {
    const have = ids.map((id) => botOf(world, id)?.caravanNo).filter((n): n is number => n !== undefined && !taken.has(n));
    let no = have.length > 0 ? Math.min(...have) : undefined;
    if (no === undefined) {
      world.caravanSeq = (world.caravanSeq ?? 0) + 1;
      no = world.caravanSeq;
    }
    taken.add(no);
    for (const id of ids) assigned.set(id, no);
  }
  for (const b of world.bots) {
    const no = assigned.get(b.shipId);
    if (no === undefined) delete b.caravanNo;
    else b.caravanNo = no;
  }
}

/** What the badge of a ship shows: its caravan's number, a "?" while it waits in port for an escort, or nothing. */
export type CaravanMark = { no: number } | { wait: true };

export function caravanMarkOf(world: World, shipId: number): CaravanMark | null {
  const b = botOf(world, shipId);
  if (!b) return null;
  const s = shipOf(world, shipId);
  if (!s || s.sunk) return null;
  if (b.wait) return { wait: true };
  return b.caravanNo !== undefined ? { no: b.caravanNo } : null;
}
