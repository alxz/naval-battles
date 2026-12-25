// ST-1 (D152): raking fire. A ball that flies ALONG the deck goes past every gun and every man of the ship; a ball across it meets only
// one side. So a shot into the bow or the stern does more than the same shot into the side, and the stern (thin, with windows) is worst.
import { normalizeAngle } from './angles';
import { DAMAGE, SHIP_CLASSES } from './data';
import { batteryReloadSeconds, gunsOn } from './guns';
import { nextRandom } from './random';
import type { DamageParams, RakeEnd, ShipState, World } from './types';

/**
 * The end of a ship with this heading that a shot flying in `shotRad` comes in at: 'stern' when it flies the way the ship points,
 * 'bow' when it flies against it, null when it crosses the keel at more than `arcDeg`.
 */
export function rakeEnd(headingRad: number, shotRad: number, arcDeg: number = DAMAGE.rake.arcDeg): RakeEnd | null {
  const off = Math.abs(normalizeAngle(shotRad - headingRad));
  const arc = (arcDeg * Math.PI) / 180;
  if (off <= arc) return 'stern';
  return off >= Math.PI - arc ? 'bow' : null;
}

/** The RAKE sign: would a shot from here to there go along the deck? A little stricter than the rule (`signArcDeg`). */
export function rakeFrom(from: { x: number; y: number }, target: { x: number; y: number; headingRad: number }, d: DamageParams = DAMAGE): RakeEnd | null {
  return rakeEnd(target.headingRad, Math.atan2(target.y - from.y, target.x - from.x), d.rake.signArcDeg);
}

/**
 * A ball along the deck may throw one gun over (`gunChance`): a gun of either broadside, picked by the seeded dice, starts loading anew.
 * Returns true when a gun was lost for that time.
 */
export function upsetGun(world: World, ship: ShipState, end: RakeEnd, d: DamageParams = DAMAGE): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || nextRandom(world) >= d.rake[end].gunChance) return false;
  const side = nextRandom(world) < 0.5 ? 'port' : 'starboard';
  const n = gunsOn(params, side);
  if (n <= 0) return false;
  const gun = Math.min(n - 1, Math.floor(nextRandom(world) * n));
  const seconds = batteryReloadSeconds(world, ship, params);
  ship.gunReload ??= {};
  const timers = (ship.gunReload[side] ??= new Array<number>(n).fill(0));
  timers[gun] = Math.max(timers[gun] ?? 0, seconds);
  if (side === 'port') ship.reloadPort = Math.max(ship.reloadPort, seconds);
  else ship.reloadStarboard = Math.max(ship.reloadStarboard, seconds);
  return true;
}
