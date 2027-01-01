// ST-2 (D154): wounds of a ship. Besides hull, sails and crew a hard hit may leave one of four wounds:
//   fire    burns hull and sails and GROWS until it is put out
//   leak    water comes in: the hull goes down until it is stopped
//   rudder  she turns badly
//   mast    she sails slower
//   jib     BT-1: the fore sail is torn: she turns worse
//   gun     BT-1: broken guns, one after another (sim/parts.ts)
// Each has a size 0..1 (1 = fresh and bad). The crew works on ONE wound at a time, by itself and also in a fight: the one the captain put
// first, else in the order above. A short crew works slower. A ship can sink by fire or leak; the ship that made the wound has sunk her.
// The numbers live in data/wounds.json. While a boarding goes on everybody fights: nothing burns and nothing is mended.
import { boardingOf } from './boarding';
import { BY_OWN_WOUNDS } from './causes';
import { crewShare, sailsOf } from './condition';
import { damageHull } from './damage';
import { SHIP_CLASSES, WOUNDS } from './data';
import { batteryReloadSeconds } from './guns';
import { gunMended } from './parts';
import { nextRandom } from './random';
import type { AmmoType, RakeEnd, ShipPart, ShipState, World, WoundKind, WoundParams } from './types';

/** The order of work when the captain says nothing. */
export const WOUND_ORDER: readonly WoundKind[] = ['fire', 'leak', 'rudder', 'mast', 'jib', 'gun'];

/** How bad a wound is now, 0 (none) .. 1. */
export function woundSize(ship: ShipState, kind: WoundKind): number {
  return ship.wounds?.[kind] ?? 0;
}

/** What the crew works on now, then what waits. */
export function mendOrder(ship: ShipState): WoundKind[] {
  const open = WOUND_ORDER.filter((k) => woundSize(ship, k) > 0);
  const first = ship.mendFirst;
  return first && open.includes(first) ? [first, ...open.filter((k) => k !== first)] : open;
}

/** Turning with a hurt rudder (down to `rudderTurn`) and a torn fore sail (down to `jibTurn`): 1 = sound. */
export function rudderFactor(ship: ShipState, w: WoundParams = WOUNDS): number {
  return (1 - (1 - w.rudderTurn) * woundSize(ship, 'rudder')) * (1 - (1 - w.jibTurn) * woundSize(ship, 'jib'));
}

/** Speed with a hurt mast: 1 (sound) down to `mastSpeed`. */
export function mastFactor(ship: ShipState, w: WoundParams = WOUNDS): number {
  return 1 - (1 - w.mastSpeed) * woundSize(ship, 'mast');
}

/** The chances of one ball to leave each wound: by where it hits, what it is, and whether it came along the deck. (A gun has a roll of its own: sim/parts.ts.) */
export function woundChances(zone: 'hull' | 'rigging', ammo: AmmoType, rake: RakeEnd | null, part: ShipPart | null, w: WoundParams = WOUNDS): Partial<Record<WoundKind, number>> {
  if (zone === 'rigging') return ammo === 'chain' ? { mast: w.chance.mastChain } : ammo === 'round' ? { mast: w.chance.mastRound } : {};
  if (ammo !== 'round') return {};
  return { fire: w.chance.fire, leak: part === 'waterline' ? w.chance.leakWater : w.chance.leakHigh, ...(rake === 'stern' ? { rudder: w.chance.rudderStern } : {}), ...(part === 'bow' ? { jib: w.chance.jib } : {}) };
}

/** A new wound (a second one of the same kind makes it bad again). */
export function wound(world: World, ship: ShipState, kind: WoundKind, byShipId: number, w: WoundParams = WOUNDS): void {
  ship.wounds = { ...ship.wounds, [kind]: Math.max(woundSize(ship, kind), kind === 'fire' ? w.fireStart : 1) };
  ship.woundedBy = byShipId;
  world.events.push({ type: 'wound', shipId: ship.id, byShipId, kind, stage: 'hit' });
}

/** After a hit: one roll of the seeded dice decides about all the wounds this ball may leave (at most one). */
export function rollWound(world: World, ship: ShipState, zone: 'hull' | 'rigging', ammo: AmmoType, rake: RakeEnd | null, part: ShipPart | null, byShipId: number, w: WoundParams = WOUNDS): void {
  if (ship.sunk) return;
  const chances = woundChances(zone, ammo, rake, part, w);
  let r = nextRandom(world);
  for (const kind of WOUND_ORDER) {
    r -= chances[kind] ?? 0;
    if (r < 0) return wound(world, ship, kind, byShipId, w);
  }
}

/** How fast the crew works, against a full crew (never below `leastWork`). */
export function workShare(ship: ShipState, w: WoundParams = WOUNDS): number {
  return Math.max(w.leastWork, crewShare(ship));
}

/** Every step: what the wounds do, and one step of work on the first of them. */
export function stepWounds(world: World, dt: number, w: WoundParams = WOUNDS): void {
  for (const ship of world.ships) {
    if (!ship.wounds || ship.sunk || boardingOf(world, ship.id)) continue;
    const params = SHIP_CLASSES[ship.shipClass];
    if (!params) continue;
    const by = ship.woundedBy ?? ship.id;
    const fire = woundSize(ship, 'fire');
    const leak = woundSize(ship, 'leak');
    if (fire > 0) ship.sails = Math.max(0, sailsOf(ship) - params.sailPoints * w.fireSailsPerSecond * fire * dt);
    for (const [kind, share] of [['fire', w.fireHullPerSecond * fire], ['leak', w.leakHullPerSecond * leak]] as const) {
      if (share <= 0) continue;
      damageHull(world, ship, params.hullPoints * share * dt, by === ship.id ? BY_OWN_WOUNDS : by);
      if (ship.sunk) {
        world.events.push({ type: 'wound', shipId: ship.id, byShipId: by, kind, stage: 'sank' });
        break;
      }
    }
    if (ship.sunk) continue;
    const now = mendOrder(ship)[0];
    const left = { ...ship.wounds };
    if (fire > 0) left.fire = Math.min(1, fire + w.fireGrowsPerSecond * dt);
    if (now) {
      const size = (left[now] ?? 0) - (workShare(ship, w) / w.mendSeconds[now]) * dt;
      if (size > 0) left[now] = size;
      else {
        delete left[now];
        if (ship.mendFirst === now) delete ship.mendFirst;
        const gun = now === 'gun' ? gunMended(ship, batteryReloadSeconds(world, ship, params)) : undefined;
        if (now === 'gun' && ship.gunsOut) left.gun = 1; // BT-1: the next broken gun
        world.events.push({ type: 'wound', shipId: ship.id, byShipId: by, kind: now, stage: 'mended', ...(gun ? { side: gun.side } : {}) });
      }
    }
    if (Object.keys(left).length > 0) ship.wounds = left;
    else {
      delete ship.wounds;
      delete ship.woundedBy;
      delete ship.mendFirst;
    }
  }
}

/**
 * FIX-1: will this ship go down by her leak or fire with `men` aboard, and in how many seconds? null: the crew gets it closed in time.
 * The same sums as `stepWounds`, half a second at a time.
 */
export function sinksIn(ship: ShipState, men: number, w: WoundParams = WOUNDS): number | null {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || !ship.wounds || ship.sunk) return null;
  const s: ShipState = { ...ship, crew: men, wounds: { ...ship.wounds } };
  const work = workShare(s, w);
  let guns = ship.gunsOut?.length ?? 0;
  const dt = 0.5;
  for (let t = 0; t < 600; t += dt) {
    const fire = woundSize(s, 'fire');
    const leak = woundSize(s, 'leak');
    if (fire <= 0 && leak <= 0) return null;
    s.hull -= params.hullPoints * (w.fireHullPerSecond * fire + w.leakHullPerSecond * leak) * dt;
    if (s.hull <= 0) return t + dt;
    const now = mendOrder(s)[0];
    const left = { ...s.wounds };
    if (fire > 0) left.fire = Math.min(1, fire + w.fireGrowsPerSecond * dt);
    if (now) {
      const size = (left[now] ?? 0) - (work / w.mendSeconds[now]) * dt;
      if (size > 0) left[now] = size;
      else if (now === 'gun' && --guns > 0) left.gun = 1;
      else delete left[now];
    }
    s.wounds = left;
  }
  return null;
}

/** Seconds until the wound the crew works on is closed, with the crew aboard now (Infinity: they do not win against the fire). */
export function mendSecondsLeft(ship: ShipState, kind: WoundKind, w: WoundParams = WOUNDS): number {
  const rate = workShare(ship, w) / w.mendSeconds[kind] - (kind === 'fire' ? w.fireGrowsPerSecond : 0);
  return rate > 0 ? woundSize(ship, kind) / rate : Infinity;
}
