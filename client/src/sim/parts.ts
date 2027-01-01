// BT-1 (D215): a ship is made of parts. A ball tells where it came in (sim/hits.ts); this file says which part that is and what breaks there:
//   waterline            the lowest strip of the hull: a leak much more often (data/wounds.json `leakWater`, above it `leakHigh`)
//   port, starboard      the gun deck, one on each side: a gun of THIS side is broken until the crew has mended it
//   bow                  the fore sail may be torn: she turns worse (the wound 'jib')
//   stern                the rudder, as before (a ball along the deck)
// Broken guns lie in `ship.gunsOut`, in the order of the work; `wounds.gun` is what is left of the work on the first one (1 = not begun).
// The last gun of a side never breaks. Pure: no Phaser; the dice are the world's.
import { SHIP_CLASSES, WOUNDS, GUNS } from './data';
import { toShipLocal } from './hits';
import { nextRandom } from './random';
import type { Broadside, BrokenGun, ShipParams, ShipPart, ShipState, Side, World, WoundParams } from './types';

const ofSide = (ship: Pick<ShipState, 'gunsOut'>, side: Side): BrokenGun[] => (ship.gunsOut ?? []).filter((g) => g.side === side);

/** Is this gun broken? */
export function gunBroken(ship: Pick<ShipState, 'gunsOut'>, side: Side, gun: number): boolean {
  return !!ship.gunsOut && ship.gunsOut.some((g) => g.side === side && g.gun === gun);
}

/** The guns of a battery of `n` that are whole, by number. */
export function wholeGuns(ship: Pick<ShipState, 'gunsOut'>, side: Side, n: number): number[] {
  const all = Array.from({ length: n }, (_, i) => i);
  return ship.gunsOut ? all.filter((i) => !gunBroken(ship, side, i)) : all;
}

/** How many guns of a battery of `n` are broken. */
export const brokenOn = (ship: Pick<ShipState, 'gunsOut'>, side: Side): number => ofSide(ship, side).length;

/** Has this broadside lost more than half of its guns, and is the other one better? (Bots turn the other side then.) */
export function weakSide(ship: ShipState, params: ShipParams, side: Broadside): boolean {
  const out = brokenOn(ship, side);
  return out > params.gunsPerSide / 2 && out > brokenOn(ship, side === 'port' ? 'starboard' : 'port');
}

/** Which part of the hull is at this point of the ship (x' forward, y' to starboard, z up)? */
export function partAt(params: ShipParams, p: { x: number; y: number; z: number }, w: WoundParams = WOUNDS): ShipPart {
  if (p.z < params.hullHeight * w.parts.waterShare) return 'waterline';
  const along = p.x / params.length; // -0.5 the stern .. 0.5 the bow
  if (along > 0.5 - w.parts.endShare) return 'bow';
  if (along < -0.5 + w.parts.endShare) return 'stern';
  return p.y < 0 ? 'port' : 'starboard';
}

/** The same for a hit in the world. */
export function partHit(ship: ShipState, point: { x: number; y: number; z: number }): ShipPart | null {
  const params = SHIP_CLASSES[ship.shipClass];
  return params ? partAt(params, toShipLocal(ship, point)) : null;
}

/** The gun of a broadside nearest to a place along the keel (gun 0 is at the stern). */
export function gunNear(params: ShipParams, alongM: number): number {
  const n = params.gunsPerSide;
  const k = (alongM / (GUNS.gunSpreadShare * params.length) + 0.5) * (n - 1);
  return Math.max(0, Math.min(n - 1, Math.round(k)));
}

/** Breaks the whole gun of this side nearest to `near`. False: only one is left there (the last gun never breaks). */
export function breakGun(world: World, ship: ShipState, side: Broadside, near: number, byShipId: number): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  const whole = params ? wholeGuns(ship, side, params.gunsPerSide) : [];
  if (whole.length < 2) return false;
  const gun = whole.reduce((a, b) => (Math.abs(b - near) < Math.abs(a - near) ? b : a));
  ship.gunsOut = [...(ship.gunsOut ?? []), { side, gun }];
  ship.wounds = { ...ship.wounds, gun: ship.wounds?.gun ?? 1 };
  ship.woundedBy ??= byShipId; // (a gun sinks nobody: who set the fire keeps his win)
  world.events.push({ type: 'wound', shipId: ship.id, byShipId, kind: 'gun', stage: 'hit', side });
  return true;
}

/** A round shot into the gun deck: does it break a gun? */
export function strikeGunDeck(world: World, ship: ShipState, part: ShipPart | null, point: { x: number; y: number; z: number }, byShipId: number, w: WoundParams = WOUNDS): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || (part !== 'port' && part !== 'starboard') || nextRandom(world) >= w.chance.gun) return false;
  return breakGun(world, ship, part, gunNear(params, toShipLocal(ship, point).x), byShipId);
}

/** The captain wants the guns of this side mended first. */
export function gunsFirst(ship: ShipState, side: Broadside): void {
  if (ship.gunsOut) ship.gunsOut = [...ofSide(ship, side), ...ship.gunsOut.filter((g) => g.side !== side)];
}

/** The first broken gun stands again; it has still to be loaded (`reloadSeconds`). */
export function gunMended(ship: ShipState, reloadSeconds: number): BrokenGun | undefined {
  const done = ship.gunsOut?.[0];
  if (!done) return undefined;
  const left = ship.gunsOut!.slice(1);
  if (left.length > 0) ship.gunsOut = left;
  else delete ship.gunsOut;
  const n = SHIP_CLASSES[ship.shipClass]?.gunsPerSide ?? 0;
  const timers = ((ship.gunReload ??= {})[done.side] ??= new Array<number>(n).fill(0));
  timers[done.gun] = reloadSeconds;
  return done;
}
