/**
 * M4f-2 (your test 6 Dec): right after a boarding that ended without a capture (the ropes parted, a ransom, the boarders
 * were thrown back, the attacker left) the two ships had at once shot each other again. For `WAVE.truceSeconds` they may
 * not hit each other: a ball between the pair flies on, a bot does not fire at the other. Other ships are not affected.
 */
import { WAVE } from './data';
import { STEP_SECONDS } from './step';
import type { World } from './types';

/** Start (or renew) the pause between two ships. */
export function startTruce(world: World, a: number, b: number, seconds: number = WAVE.truceSeconds): void {
  const untilTick = world.tick + Math.round(seconds / STEP_SECONDS);
  const list = (world.truces ??= []);
  const old = list.find((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  if (old) old.untilTick = Math.max(old.untilTick, untilTick);
  else list.push({ a, b, untilTick });
}

/** Are these two ships still in the pause? Drops the pauses that are over. */
export function inTruce(world: World, a: number, b: number): boolean {
  const list = world.truces;
  if (!list || list.length === 0) return false;
  world.truces = list.filter((t) => t.untilTick > world.tick);
  if (world.truces.length === 0) delete world.truces;
  return !!world.truces?.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
}

/** Seconds left of the pause between two ships (0 = none). */
export function truceSecondsLeft(world: World, a: number, b: number): number {
  const t = world.truces?.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  return t ? Math.max(0, (t.untilTick - world.tick) * STEP_SECONDS) : 0;
}
