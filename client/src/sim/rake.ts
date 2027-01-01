// ST-1 (D152): raking fire. A ball that flies ALONG the deck goes past every gun and every man of the ship; a ball across it meets only
// one side. So a shot into the bow or the stern does more than the same shot into the side, and the stern (thin, with windows) is worst.
import { normalizeAngle } from './angles';
import { DAMAGE, SHIP_CLASSES } from './data';
import { batteryReloadSeconds, gunsOn } from './guns';
import { breakGun, wholeGuns } from './parts';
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
 * A ball along the deck may hit one gun (`gunChance`): a gun of either broadside, picked by the seeded dice. BT-1: it is broken until it is
 * mended; only the last gun of a side is thrown over and starts loading anew (as all were before). Returns true when a gun was lost.
 */
export function upsetGun(world: World, ship: ShipState, end: RakeEnd, byShipId: number, d: DamageParams = DAMAGE): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || nextRandom(world) >= d.rake[end].gunChance) return false;
  const side = nextRandom(world) < 0.5 ? 'port' : 'starboard';
  const n = gunsOn(params, side);
  if (n <= 0) return false;
  const gun = Math.min(n - 1, Math.floor(nextRandom(world) * n));
  if (breakGun(world, ship, side, gun, byShipId)) return true;
  const whole = wholeGuns(ship, side, n);
  const over = whole.includes(gun) ? gun : (whole[0] ?? gun);
  const seconds = batteryReloadSeconds(world, ship, params);
  ship.gunReload ??= {};
  const timers = (ship.gunReload[side] ??= new Array<number>(n).fill(0));
  timers[over] = Math.max(timers[over] ?? 0, seconds);
  if (side === 'port') ship.reloadPort = Math.max(ship.reloadPort, seconds);
  else ship.reloadStarboard = Math.max(ship.reloadStarboard, seconds);
  return true;
}
