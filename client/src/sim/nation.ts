// The flag a ship sails under (D47, M3 step 6b; in the rules since M3 step 7b, because a black
// flag frightens traders more). For now each bot gets a random nation; real nations with their own
// ships and ports come with the world (M5).

import type { World } from './types';

export type Nation = 'england' | 'spain' | 'france' | 'netherlands' | 'pirates';

export const NATIONS: readonly Nation[] = ['england', 'spain', 'france', 'netherlands', 'pirates'];

/** E1-3 (your decision 14 Dec): the nations that keep warships and ports. The Netherlands only trades. */
export const WAR_NATIONS: readonly Nation[] = ['england', 'spain', 'france'];

/**
 * A nation for a bot: random, but the same for the same arena or battle (seed) and ship,
 * so a flag does not change while you watch (a sunk bot comes back under its old flag).
 */
export function nationFor(seed: number, shipId: number): Nation {
  let h = (Math.floor(seed) ^ Math.imul(shipId + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return NATIONS[h % NATIONS.length]!;
}

/**
 * MP 19 (your log 14 Dec 11:44: the beaten pirate sailed on under the black flag): a ship that changes hands runs up its new
 * flag for all to see. A contact keeps a pirate nation until told otherwise (sim/perception.ts), so tell every list.
 */
export function retellFlag(world: World, ship: { id: number; nation?: string }): void {
  if (!ship.nation) return;
  for (const sight of world.sight ?? []) for (const c of sight.contacts) if (c.id === ship.id && c.nation !== undefined) c.nation = ship.nation;
}

/** A pirate: sails under the black flag. */
export function isPirate(ship: { nation?: string }): boolean {
  return ship.nation === 'pirates';
}

/**
 * Your idea of 24 Nov: a battle has at least one pirate among the bots. `nations[i]` and `isTrader[i]` belong to bot i.
 * With none, the first warship (else the first bot) becomes a pirate; a pirate on a trader is swapped onto a warship
 * when there is one that is not a pirate. Pure: returns the new nations (seeded input in, same output).
 */
export function withOnePirate(nations: readonly Nation[], isTrader: readonly boolean[]): Nation[] {
  const out = [...nations];
  if (out.length === 0) return out;
  const warships = out.map((_n, i) => i).filter((i) => !isTrader[i]);
  if (!out.includes('pirates')) {
    out[warships[0] ?? 0] = 'pirates';
    return out;
  }
  // A black flag only on traders, a warship free: the first such pirate trades places with that warship.
  if (warships.some((i) => out[i] === 'pirates')) return out;
  const w = warships[0];
  const t = out.findIndex((n) => n === 'pirates');
  if (w !== undefined && t >= 0) [out[w], out[t]] = [out[t]!, out[w]!];
  return out;
}

/** M4b step 5b-2 (D82): the flag a pirate hides behind: a nation of its own, never the black flag. Same seed and ship, same flag. */
export function falseFlagFor(seed: number, shipId: number): Nation {
  let h = (Math.floor(seed) ^ Math.imul(shipId + 7, 0x9e3779b1)) >>> 0; // integer hash (as nationFor): the same on every engine
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  return WAR_NATIONS[h % WAR_NATIONS.length]!;
}

/**
 * The flag an observer sees. A pirate under a false flag shows it until it comes within `hoistM`, then runs up the black
 * one. A ship with no false flag shows its own.
 */
export function shownNation(ship: { nation?: string; falseFlag?: string }, distanceM: number, hoistM: number): string | undefined {
  return ship.falseFlag && distanceM > hoistM ? ship.falseFlag : ship.nation;
}

/**
 * M3b 3y (your questions 2 Dec): who may lie in the pirate haven. A pirate (under the black flag or hidden under a false one)
 * and a few bold trade ships, "smugglers" (`share` of them, by a hash of the ship id: the same ship is always the same).
 * Warships of the nations and the other traders are not let in: the port law outlaws them there and the shore guns fire.
 */
export function havenAccess(ship: { id: number; nation?: string }, trader: boolean, share: number): boolean {
  if (isPirate(ship)) return true;
  if (!trader) return false;
  let h = Math.imul(ship.id + 7, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return h / 4294967296 < share;
}

/**
 * Squadrons 2 (your arena log 9 Dec: ships of one flag shot at each other): two ships of the same nation are not enemies.
 * `other` is what the first one believes (the flag it has seen: a pirate under a false flag shows it from afar and the black one
 * close in, so it is a target as soon as the black flag is up). The black flag is no friendship: pirates fight on.
 */
export function sameFlag(ship: { nation?: string }, other: { nation?: string } | undefined): boolean {
  return !!other && !!ship.nation && ship.nation !== 'pirates' && other.nation === ship.nation;
}

/** E1-3: the flag of a warship: as `nationFor`, but never the Dutch one. */
export function warshipNationFor(seed: number, shipId: number): Nation {
  const nation = nationFor(seed, shipId);
  return nation === 'netherlands' ? falseFlagFor(seed, shipId) : nation;
}

/** E1-3: the flag of an honest merchant: Dutch, but for a few (`otherShare`) under another nation's colours. */
export function merchantNationFor(seed: number, shipId: number, otherShare: number): Nation {
  let h = (Math.floor(seed) ^ Math.imul(shipId + 13, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0x297a2d39) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296 < otherShare ? falseFlagFor(seed, shipId) : 'netherlands';
}
