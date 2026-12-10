/**
 * M4f-2 (your test 6 Dec): right after a boarding that ended without a capture (the ropes parted, a ransom, the boarders
 * were thrown back, the attacker left) the two ships had at once shot each other again. For `WAVE.truceSeconds` they may
 * not hit each other: a ball between the pair flies on, a bot does not fire at the other. Other ships are not affected.
 */
import { DAMAGE, WAVE } from './data';
import { PORTS } from './port';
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

/** Are these two ships still in the pause (a truce after a boarding, or a re-born prize and its old captor)? Drops the pauses that are over. */
export function inTruce(world: World, a: number, b: number): boolean {
  if (inReborn(world, a, b)) return true;
  const list = world.truces;
  if (!list || list.length === 0) return false;
  world.truces = list.filter((t) => t.untilTick > world.tick);
  if (world.truces.length === 0) delete world.truces;
  return !!world.truces?.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
}

/**
 * UI 4 (your prize-farm rule, 10 Dec): a prize sold at a port is born again as a trader; her old captor may not take her again at
 * once, and she may not hurt him (balls fly through, no boarding, no ram damage), until she is `rebornPortFactor` safe-zone radii
 * from the port, or `rebornSeconds` have passed, or the captor has done another deed (captured or sunk a ship) in between.
 */
export function startReborn(world: World, shipId: number, captorId: number, port: number): void {
  const list = (world.reborn ??= []).filter((r) => r.shipId !== shipId);
  list.push({ shipId, captorId, port, untilTick: world.tick + Math.round(WAVE.rebornSeconds / STEP_SECONDS), deeds: world.deeds?.[captorId] ?? 0 });
  world.reborn = list;
}

export function inReborn(world: World, a: number, b: number): boolean {
  return !!world.reborn?.some((r) => (r.shipId === a && r.captorId === b) || (r.shipId === b && r.captorId === a));
}

/** Every step: count deeds, and end the immunity that is over. Cheap: the list is short. */
export function stepReborn(world: World): void {
  for (const e of world.events) {
    const by = e.type === 'captured' || e.type === 'sunk' ? e.byShipId : -1;
    if (by >= 0) (world.deeds ??= {})[by] = (world.deeds[by] ?? 0) + 1;
  }
  const list = world.reborn;
  if (!list || list.length === 0) return;
  const far = DAMAGE.port.safeRange * WAVE.rebornPortFactor;
  world.reborn = list.filter((r) => {
    if (world.tick >= r.untilTick) return false;
    if ((world.deeds?.[r.captorId] ?? 0) > r.deeds) return false;
    const ship = world.ships.find((s) => s.id === r.shipId);
    const port = PORTS[r.port];
    if (!ship || ship.sunk || !port) return false;
    return Math.hypot(ship.x - port.x, ship.y - port.y) < far;
  });
  if (world.reborn.length === 0) delete world.reborn;
}

/** Seconds left of the pause between two ships (0 = none). */
export function truceSecondsLeft(world: World, a: number, b: number): number {
  const t = world.truces?.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  return t ? Math.max(0, (t.untilTick - world.tick) * STEP_SECONDS) : 0;
}
