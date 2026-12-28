/**
 * MP-11 (the developer's wish of 11 Dec): bots look before they fire. A ball flies along a line from the gun to the aim point; a ship of
 * the shooter's own team that stands on that line and nearer than the target would take the ball. Pure rules, no random draw: the
 * "fire all the same" roll is a stable hash of the ship, the friend and the time (like `isBoldPair`), so a replay repeats.
 */
import { STEP_SECONDS } from './time';
import { SHIP_CLASSES } from './data';
import { isHuman } from './captains';
import { sameFlag } from './nation';
import type { BotState, FriendFireParams, ShipState, World } from './types';
import type { Point } from './path';

/**
 * The nearest friend (same team, not the shooter, not the target, afloat) on the flight path from `shooter` to `aim`, or null.
 * "On the path": its centre is within 0.35 of its length (+ 4 m) of the line, and it stands between 8 m from the muzzle and the aim point
 * (a friend behind the target is out of the way; a ball that comes down short of him does no harm).
 */
export function friendOnLine(world: World, shooter: ShipState, targetId: number, aim: Point, p: FriendFireParams): ShipState | null {
  const dx = aim.x - shooter.x;
  const dy = aim.y - shooter.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  const ux = dx / len;
  const uy = dy / len;
  let best: ShipState | null = null;
  let bestAlong = Infinity;
  for (const f of world.ships) {
    if (f.id === shooter.id || f.id === targetId || f.sunk || !allied(world, f, shooter)) continue;
    const rx = f.x - shooter.x;
    const ry = f.y - shooter.y;
    const along = rx * ux + ry * uy;
    if (along < p.minAlongM || along > len) continue;
    const across = Math.abs(rx * uy - ry * ux);
    const reach = (SHIP_CLASSES[f.shipClass]?.length ?? 30) * p.laneLengthShare + p.laneExtraM;
    if (across <= reach && along < bestAlong) {
      best = f;
      bestAlong = along;
    }
  }
  return best;
}

/** A stable number in [0, 1) from three integers. */
export function hash01(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return (h >>> 0) / 4294967296;
}

/**
 * How little the bot cares about a friend on its line, 0..1: its courage (a bold fighter) times how far it is from careful. Care comes from
 * the gunnery (a small aim error = a skilled, sober gunner) and a stable personal hash. The cap keeps even the worst from always firing.
 */
export function recklessness(bot: BotState, ship: ShipState, p: FriendFireParams): number {
  const courage = bot.personality.courage ?? p.defaultCourage;
  const sigma = bot.personality.aimErrorSigmaDeg;
  const skillCare = Math.min(1, Math.max(0, (p.careSigmaBad - sigma) / (p.careSigmaBad - p.careSigmaGood)));
  const care = p.careWeightSkill * skillCare + (1 - p.careWeightSkill) * hash01(ship.id, 7, 11);
  return Math.min(p.recklessCap, courage * (1 - care));
}

/** Does this bot fire through the friend? A fresh roll every `rollSeconds`; a human friend counts double (half the chance). */
export function firesThrough(world: World, bot: BotState, ship: ShipState, friend: ShipState, p: FriendFireParams): boolean {
  const window = Math.floor((world.tick * STEP_SECONDS) / p.rollSeconds);
  const risk = recklessness(bot, ship, p) * (isHuman(world, friend.id) ? p.humanFactor : 1);
  return hash01(ship.id, friend.id, window) < risk;
}

/**
 * MP-12b: are two ships on one side? In Solo and LAN all enemy bots share team 1 but fight each other by flag (an English and a
 * Dutch sloop are no friends; your log 11 Dec showed such hits as "friendly fire"). So: the same team AND (your side, team 0, or
 * one caravan in the arena), or the same flag (`sameFlag`: a nation, never the black flag).
 */
export function allied(world: World, a: { id: number; team: number; nation?: string }, b: { id: number; team: number; nation?: string }): boolean {
  if (a.id === b.id) return true;
  if (a.team === b.team && (a.team === 0 || !!world.arena)) return true;
  if (a.team === b.team && (isHuman(world, a.id) || isHuman(world, b.id))) return true; // LAN-3: a captain of another side and his bots (two pirates have no common flag)
  return sameFlag(a, b);
}
