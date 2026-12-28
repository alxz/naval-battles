// AU2-11: how a bot keeps off the land, and how it gets off again.
import { ammoParams, loadableAmmo } from '../ammo';
import { gunsManned } from '../condition';
import { degToRad, normalizeAngle, twaDeg } from '../angles';
import { BOTS, DAMAGE, GUNS, polarOf } from '../data';
import { reloadLeft } from '../guns';
import { touchesLand } from '../land';
import { targetSpeed } from '../step';
import { stormDepth } from '../storm';
import { landClearM, lineIsOpen, waterGridFor } from '../path';
import type { Point } from '../path';
import type { BotParams, BotState, Command, Island, ShipParams, ShipState, WindNow, World } from '../types';
import { wantsToMove } from './cruise';
import { SIDES } from './gunnery';
import { ageBlockedPorts, notePortTrouble, escapePoint } from './ports';
import { interpolate, steerTo, type SailingSea } from './steering';

/** Room the bot keeps between its hull and the shore, metres. */
const LAND_CLEARANCE_M = 15;
/** Metres of water a bot keeps between its hull and an enemy's when it would sail into it. */
export const ENEMY_BERTH_M = 40;

/**
 * M3b 3k (review 30 Nov: frigates in a fight ran aground at exactly their hull reach, 43 m, "no route"): the broadside and
 * chase headings know nothing of the shore, and the look-ahead finds the land only when the hull is already swinging into it.
 * A shore guard: closer to land than the hull reach plus `shoreGuardM`, a heading with any part towards the shore is turned
 * to run along it (or away, when closer than the reach plus a third of the guard). Of the two ways along, the one nearer the
 * wanted heading that the ship can sail. Returns null when the heading is fine.
 */
export function shoreGuard(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, p: BotParams, wind?: WindNow): number | null {
  if (islands.length === 0 || p.shoreGuardM <= 0) return null;
  const g = waterGridFor(islands);
  const reach = Math.hypot(params.length, params.beam) / 2;
  const room = landClearM(g, ship.x, ship.y);
  if (room >= reach + p.shoreGuardM) return null;
  const d = SHORE_GRADIENT_STEP_M;
  const gx = landClearM(g, ship.x + d, ship.y) - landClearM(g, ship.x - d, ship.y);
  const gy = landClearM(g, ship.x, ship.y + d) - landClearM(g, ship.x, ship.y - d);
  if (Math.hypot(gx, gy) < 1e-6) return null;
  const off = Math.atan2(gy, gx); // straight away from the shore
  if (Math.cos(normalizeAngle(headingRad - off)) >= 0) return null; // already opening (or keeping) the room
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  const sailable = (h: number): boolean => wind === undefined || twaDeg(h, wind.fromRad) >= noGo + IRONS_MARGIN_DEG;
  const turn = room < reach + p.shoreGuardM / 3 ? 45 : 90;
  const options = [turn, -turn, turn === 90 ? 45 : 90, turn === 90 ? -45 : -90, 0].map((deg) => normalizeAngle(off + degToRad(deg)));
  const ranked = options.slice(0, 2).sort((a, b) => Math.abs(normalizeAngle(a - headingRad)) - Math.abs(normalizeAngle(b - headingRad)));
  for (const h of [...ranked, ...options.slice(2)]) if (sailable(h)) return h;
  return ranked[0]!;
}

/** M3b 3k: the step (metres) of the shore guard's look at which way the open water lies. */
const SHORE_GRADIENT_STEP_M = 20;

/**
 * Is there land ahead? If so, a heading to turn to (the first free one of +-45, +-90, +-135 degrees).
 * It tests a "fat" copy of the ship (LAND_CLEARANCE_M wider and longer) at three points ahead,
 * so it also sees a corner of the shore that would scrape its side, not only land straight ahead.
 * M3b 3c (your log 29 Nov: a frigate lay 4 minutes in irons among the Pedro Bank rocks; headless seed 777:
 * the same on the Cuba shore): with the wind given, a turn that points the bow into the no-go zone is not a
 * way out (the ship stops there), so a free heading the ship can sail is taken first.
 */
export function avoidLand(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, p: BotParams, wind?: WindNow): number | null {
  if (islands.length === 0) return null;
  const look = Math.max(p.landLookaheadMinM, ship.speed * p.landLookaheadSeconds);
  const blocked = (h: number): boolean => landAhead(ship, params, islands, h, look);
  if (!blocked(headingRad)) return null;
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  const sailable = (h: number): boolean => wind === undefined || twaDeg(h, wind.fromRad) >= noGo + IRONS_MARGIN_DEG;
  const turns = [45, -45, 90, -90, 135, -135, 180];
  for (const turn of turns) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (sailable(h) && !blocked(h)) return h;
  }
  // Nothing the ship can sail is free: any free heading (the old rule), then the slim test.
  for (const turn of turns) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (turn !== 180 && !blocked(h)) return h;
  }
  // M3 step 6d: hard by a shore the "fat" test finds land on every heading (a sloop turned round onto
  // the bank again and again). Then a slim test (the hull itself, 30 m ahead): the wanted heading first.
  const slim = (h: number): boolean => landAhead(ship, params, islands, h, Math.min(look, 30), 0);
  for (const turn of [0, 45, -45, 90, -90, 135, -135, 180]) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (sailable(h) && !slim(h)) return h;
  }
  for (const turn of [0, 45, -45, 90, -90, 135, -135, 180]) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (!slim(h)) return h;
  }
  return headingRad; // boxed in: keep the wanted heading (working free takes over if it does not get anywhere)
}

/** A heading this close to the no-go angle (degrees) still counts as in irons for the shore turn. */
const IRONS_MARGIN_DEG = 5;

/**
 * Is there land within `lookM` metres on this heading? Tests a "fat" copy of the ship
 * (LAND_CLEARANCE_M wider and longer) at a quarter, half and all of the way.
 */
export function landAhead(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, lookM: number, clearanceM = LAND_CLEARANCE_M): boolean {
  // M3 step 6e (speed): nothing within reach of the swept, widened hull: no land ahead.
  if (islands.length > 0 && landClearM(waterGridFor(islands), ship.x, ship.y) > lookM + Math.hypot(params.length / 2 + clearanceM, params.beam / 2 + clearanceM) + 1) return false;
  const fat: ShipParams = { ...params, length: params.length + 2 * clearanceM, beam: params.beam + 2 * clearanceM };
  const here = stormDepth(ship.x, ship.y);
  return [0.25, 0.5, 1].some((share) => {
    const at = { ...ship, headingRad, x: ship.x + Math.cos(headingRad) * lookM * share, y: ship.y + Math.sin(headingRad) * lookM * share };
    // M3b: heading deeper into the storm band counts as land ahead (a shore for the bots).
    const deeper = stormDepth(at.x, at.y);
    return touchesLand(at, fat, islands) || (deeper > 0.2 && deeper > here);
  });
}

/**
 * A stuck bot's way out (M3 step 4c): of 16 headings, the fastest one with open water for
 * 80 m ahead; between two about as fast, the one that turns most away from where it points now
 * (that way did not work). If every heading is blocked, simply the fastest.
 * M3b 3c: a heading the ship cannot sail (in irons: no speed) gets only a fifth of the "open" points,
 * and a heading within 30 degrees of `triedRad` (the last try, which did not work) loses 60.
 */
export function unstickHeading(ship: ShipState, params: ShipParams, islands: readonly Island[], wind: WindNow, triedRad?: number): number {
  let best = normalizeAngle(ship.headingRad + Math.PI);
  let bestScore = -Infinity;
  // M3c (your log 2 Dec: a fluyt lay 146 times aground in a strip 12 m wide between two shores): when the shore is so close that
  // the "fat" test finds land on every heading, the fastest heading was taken, often straight into the land. Now a heading
  // that only the bare hull can sail (slim test) counts, and a heading away from the shore is worth more than one along it.
  const off = shoreDirection(ship, islands);
  for (let k = 0; k < 16; k++) {
    const h = normalizeAngle((k / 16) * 2 * Math.PI);
    const speed = targetSpeed({ ...ship, headingRad: h, sailLevel: 1 }, params, wind);
    // Open water for 80 m is best; in a small harbour, 30 m will do (M3 step 6c).
    let open = !landAhead(ship, params, islands, h, 80) ? 100 : !landAhead(ship, params, islands, h, 30) ? 50 : 0;
    if (open === 0 && !landAhead(ship, params, islands, h, 40, 0)) open = 30;
    const drives = speed >= UNSTICK_DRIVE_SHARE * params.maxSpeed;
    const turnAway = Math.abs(normalizeAngle(h - ship.headingRad)) / Math.PI; // 0..1
    const repeat = triedRad !== undefined && Math.abs(normalizeAngle(h - triedRad)) < degToRad(30) ? 60 : 0;
    const fromShore = off === null ? 0 : 40 * Math.cos(normalizeAngle(h - off.rad)); // -40 (into the shore) .. 40 (straight off it)
    const score = (drives ? open : open * 0.2) + speed + turnAway - repeat + fromShore;
    if (score > bestScore) {
      bestScore = score;
      best = h;
    }
  }
  return best;
}

/** M3c: the direction straight away from the nearest shore when the ship is close to it (within a hull length), else null. */
export function shoreDirection(ship: ShipState, islands: readonly Island[]): { rad: number; room: number } | null {
  if (islands.length === 0) return null;
  const g = waterGridFor(islands);
  const room = landClearM(g, ship.x, ship.y);
  if (room > 70) return null;
  const d = SHORE_GRADIENT_STEP_M;
  const gx = landClearM(g, ship.x + d, ship.y) - landClearM(g, ship.x - d, ship.y);
  const gy = landClearM(g, ship.x, ship.y + d) - landClearM(g, ship.x, ship.y - d);
  if (Math.hypot(gx, gy) < 1e-6) return null;
  return { rad: Math.atan2(gy, gx), room };
}

/** A heading is worth sailing out on only if it gives at least this share of the ship's top speed. */
const UNSTICK_DRIVE_SHARE = 0.1;

/**
 * The expected hull damage of this ship's next broadsides at this distance (M3 step 5): the guns it
 * can man x the damage of the loaded shot x the share that hits (bots.json finishHitChance) x the
 * port law's factor (a ball on a law-abiding ship in safe water does less), for each side that is
 * loaded or nearly so (both sides: two broadsides, one from each).
 */
export function finishPlan(ship: ShipState, params: ShipParams, enemy: ShipState, distance: number, p: BotParams = BOTS): { expected: number; canFinish: boolean } {
  const ammo = loadableAmmo(ship);
  const perBall = GUNS.damage * ammoParams(ammo).hull;
  const hit = interpolate(p.finishHitChance, distance);
  const sides = SIDES.filter((side) => reloadLeft(ship, side) <= 5).length;
  const expected = gunsManned(ship, params) * perBall * hit * DAMAGE.port.law.damageFactor * sides;
  return { expected, canFinish: sides > 0 && expected * p.finishMargin >= enemy.hull };
}

/** Is the straight line to this point blocked by land (with room to the shore)? */
export function landBetween(ship: ShipState, islands: readonly Island[], goal: Point, p: BotParams = BOTS): boolean {
  return islands.length > 0 && !lineIsOpen(waterGridFor(islands), ship, goal, p.routeSkipM);
}

/** Is there land close downwind of this ship (a lee shore, where it must not wear)? */
export function onLeeShore(ship: ShipState, params: ShipParams, islands: readonly Island[], wind: WindNow): boolean {
  return islands.length > 0 && landAhead(ship, params, islands, wind.fromRad + Math.PI, Math.max(60, params.length * 1.5));
}

/**
 * The care for a ship that touches the shore (M3 step 4c, D74): a grounding counts against the port she sailed to,
 * a second one on the same spot starts working free at once, a bot that does not get anywhere works free.
 * E1-5c: a prize crew needs it too (a log of 16 Dec: a prize fluyt grounded 17 times on the coast of Cuba).
 * Returns the commands of the work, or undefined when the ship is free to go on.
 */
export function groundingCare(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], thinkSeconds: number, p: BotParams): Command[] | undefined {
  // D74: a new grounding on the way to a port counts against that port.
  ageBlockedPorts(bot, thinkSeconds, p);
  let regrounded = false;
  if (bot.lastGround) bot.lastGround.ageSeconds += thinkSeconds;
  if (ship.aground && !bot.wasAground) {
    const blocked = notePortTrouble(bot, ship, params, islands, p);
    if (blocked) world.events.push({ type: 'portBlocked', shipId: ship.id, port: blocked, seconds: p.portBlockSeconds });
    // M3b 3j (review 30 Nov: a fleeing caravel ran aground 8 times in 30 s on the same spot): floated off by the slide, the bot
    // steered straight back at the shore. A second grounding in the same place soon after the first starts working free at once.
    const g = bot.lastGround;
    regrounded = g !== undefined && g.ageSeconds <= REGROUND_SECONDS && Math.hypot(ship.x - g.x, ship.y - g.y) < UNSTICK_AGAIN_M && (bot.unstickLeft ?? 0) <= 0;
    bot.lastGround = { x: ship.x, y: ship.y, ageSeconds: 0 };
  }
  bot.wasAground = ship.aground;
  if (regrounded) return startUnstick(world, bot, ship, params, islands, p);

  // --- Stuck? (M3 step 4c) A bot that wanted to move but did not get anywhere works free first. ---
  const working = workFree(world, bot, ship, params, islands, thinkSeconds, p);
  return working || undefined;
}

/** A short look ahead for land while following a planned way (the way already keeps clear of the shore). */
const ROUTE_LOOK: BotParams = { ...BOTS, landLookaheadMinM: 25, landLookaheadSeconds: 3 };

/**
 * How far to look for land: the short look only while the bot sails along its planned way. Review 28 Nov
 * (headless arena: a frigate beating along the north coast of Cuba ran aground 30 times in 3 minutes): on a
 * tack the bot is off its way (close-hauled, with leeway towards a lee shore), so it looks the full distance.
 */
export function landLook(sea: Pick<SailingSea, 'speedScale'>, onRoute: boolean, bot: BotState, p: BotParams): BotParams {
  const look = onRoute && bot.tack === 0 ? ROUTE_LOOK : p;
  return (sea.speedScale ?? 1) < p.fastSeaScale ? look : { ...look, landLookaheadSeconds: lookSeconds(sea, look) };
}

/**
 * LAN-1 (your question 23 Dec: does the guard leave her merchants?): how many seconds ahead a bot looks for land. The number in bots.json was
 * found at speed x1. Ships sail 1.5 times faster on a LAN, so a sloop looked 280 m ahead instead of 190: in a strait of 200 m she saw land on
 * every tack, turned round and ran back down the wind for ten minutes, while the slow fluyt she guarded sailed through. The metres count.
 */
export function lookSeconds(sea: Pick<SailingSea, 'speedScale'>, p: BotParams): number {
  const scale = sea.speedScale ?? 1;
  return scale < p.fastSeaScale ? p.landLookaheadSeconds : p.landLookaheadSeconds / scale;
}

/**
 * Working free (M3 step 4c): every `stuckCheckSeconds` the bot checks how far it got. A bot that
 * wanted to move but made less than `stuckMoveM` (in irons, nosing into a reef, pinned against a
 * shore) turns to the best open heading (unstickHeading) under full sail for `unstickSeconds`.
 * Returns the commands while it works free, else null.
 */
function workFree(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], thinkSeconds: number, p: BotParams): Command[] | null {
  if ((bot.unstickLeft ?? 0) > 0) {
    bot.unstickLeft = (bot.unstickLeft ?? 0) - thinkSeconds;
    if (bot.unstickLeft > 0) return steerTo(ship, bot.unstickHeadingRad ?? ship.headingRad, 1, p);
    delete bot.unstickLeft;
    delete bot.unstickHeadingRad;
    bot.progress = { x: ship.x, y: ship.y, seconds: 0, travelledM: 0 };
    return null;
  }
  const pr = bot.progress ?? { x: ship.x, y: ship.y, seconds: 0, travelledM: 0 };
  pr.seconds += thinkSeconds;
  // The way it made through the water (a ship circling in a fight ends where it began, but it moved).
  pr.travelledM = (pr.travelledM ?? 0) + Math.abs(ship.speed) * thinkSeconds;
  bot.progress = pr;
  if (pr.seconds < p.stuckCheckSeconds) return null;
  const moved = Math.max(Math.hypot(ship.x - pr.x, ship.y - pr.y), pr.travelledM ?? 0);
  bot.progress = { x: ship.x, y: ship.y, seconds: 0, travelledM: 0 };
  if (moved >= p.stuckMoveM || !wantsToMove(bot, ship, islands)) return null;
  return startUnstick(world, bot, ship, params, islands, p);
}

/**
 * M3b 3j: begin working free: the best heading out (a different one each time at the same place) for a few seconds,
 * longer each time. Used when a bot made no way (workFree) and when it ran aground again in the same trap.
 */
function startUnstick(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): Command[] {
  const last = bot.lastUnstick;
  const again = last !== undefined && Math.hypot(ship.x - last.x, ship.y - last.y) < UNSTICK_AGAIN_M;
  const count = again ? last.count + 1 : 1;
  const heading = unstickHeading(ship, params, islands, world.wind, again ? last.headingRad : undefined);
  bot.lastUnstick = { x: ship.x, y: ship.y, headingRad: heading, count, ageSeconds: 0 };
  const blocked = notePortTrouble(bot, ship, params, islands, p);
  if (blocked) world.events.push({ type: 'portBlocked', shipId: ship.id, port: blocked, seconds: p.portBlockSeconds });
  // M3b 3o (your log 1 Dec: a fluyt fleeing inside Port Royal's harbour ran aground 24 times in 10 minutes): working free
  // only turns the bow; the flight goal pulls it back into the pocket. The second time in the same trap, a fleeing ship
  // first sails to an open-water point (escapePoint), by a planned way.
  if (count >= 2 && p.escapeSeconds > 0 && (bot.mode === 'flee' || bot.mode === 'repair' || bot.mode === 'breakOff')) {
    const enemy = world.ships.find((s) => s.id === bot.enemyId);
    const spot = escapePoint(ship, params, islands, enemy, p);
    if (spot) bot.escape = { ...spot, seconds: p.escapeSeconds };
  }
  bot.unstickLeft = p.unstickSeconds * Math.min(UNSTICK_MAX_TIMES, count); // the same place again: longer each time
  bot.unstickHeadingRad = heading;
  bot.tack = 0;
  world.events.push({ type: 'botUnstick', shipId: ship.id, x: ship.x, y: ship.y, headingRad: heading });
  return steerTo(ship, heading, 1, p);
}

/** M3b 3j: a grounding within this many seconds of the last one, in the same place, is the same trap again. */
const REGROUND_SECONDS = 60;

/** Working free again within this many metres of the last try counts as the same trap ... */
const UNSTICK_AGAIN_M = 80;
/** ... and the next try lasts up to this many times unstickSeconds. */
const UNSTICK_MAX_TIMES = 4;
/** A try is forgotten after this many seconds. */
export const UNSTICK_FORGET_SECONDS = 150;
