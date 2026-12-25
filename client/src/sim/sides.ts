// M4c step 1 (D97): the side you sail for in Solo. A first small version: it sets YOUR flag and decides which bots
// are friends (team 0, with you) and which are enemies (team 1). Enmity in the rules is `team` inequality, so nothing
// else in the sim changes. Bounty, letters of marque and port welcome come later (D101).
//   pirate    : the black flag; other pirates are brothers; every ship of a nation is a prize.
//   navy      : the flag of one nation; ships of that nation are friends; pirates and every other nation are enemies.
//   renegade  : the black flag against everybody (what Solo was before M4c).
// Pure and seeded: same seed and side, same result. No Phaser, no random numbers (an integer hash).

import { falseFlagFor, WAR_NATIONS } from './nation';
import type { Nation } from './nation';
import type { ShipState } from './types';

export type PlayerSide = 'pirate' | 'navy' | 'renegade' | 'free'; // CR-0: 'free' = the free captain of a career

export const SIDES: readonly Exclude<PlayerSide, 'free'>[] = ['pirate', 'navy', 'renegade'];

/** The nation a Navy captain serves in this battle: from the seed, never the pirates. */
export function navyNationFor(seed: number): Nation {
  const honest = WAR_NATIONS;
  let h = (Math.floor(seed) ^ 0x6a09e667) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return honest[h % honest.length]!;
}

/** Your flag for a side (`navyNation` only matters for 'navy'). */
export function playerNationFor(side: PlayerSide, navyNation: Nation): Nation {
  return side === 'navy' ? navyNation : side === 'free' ? 'netherlands' : 'pirates';
}

/** True when `ship` sails with you under this side (a friend: same team, no boarding, no goal). */
export function isFriendOf(side: PlayerSide, navyNation: Nation, ship: { nation?: string }): boolean {
  if (side === 'renegade' || side === 'free') return false;
  if (side === 'pirate') return ship.nation === 'pirates';
  return ship.nation === navyNation;
}

/**
 * Put the ships on their sides. `humans` are the living captains' ships (Solo: you, id 1; MP-1: all of them, one side
 * for the first LAN version). Friends get team 0, enemies team 1; the captains' flag is set.
 * A battle must have an enemy: when a Pirate battle would have only pirate bots, the last bot turns honest (it gets a
 * nation by `falseFlagFor`). Returns the number of enemies.
 */
export function applySide(ships: ShipState[], humans: number | readonly number[], side: PlayerSide, navyNation: Nation, seed: number): number {
  const ids = new Set(typeof humans === 'number' ? [humans] : humans);
  const bots = ships.filter((s) => !ids.has(s.id));
  for (const me of ships) {
    if (!ids.has(me.id)) continue;
    me.nation = playerNationFor(side, navyNation);
    me.team = 0;
  }
  if (side === 'pirate' && bots.length > 0 && bots.every((b) => b.nation === 'pirates')) {
    const last = bots[bots.length - 1]!;
    last.nation = falseFlagFor(seed, last.id);
    delete last.falseFlag;
  }
  for (const b of bots) b.team = isFriendOf(side, navyNation, b) ? 0 : 1;
  return bots.filter((b) => b.team !== 0).length;
}

/** The enemy a friendly bot goes for: the nearest afloat ship of the other team, or null when there is none (it then waits). */
export function friendEnemyFor(ships: readonly ShipState[], friend: ShipState): number | null {
  let best: ShipState | undefined;
  let bestD = Infinity;
  for (const o of ships) {
    if (o.sunk || o.team === friend.team || o.prizeOf) continue;
    const d = Math.hypot(o.x - friend.x, o.y - friend.y);
    if (d < bestD) {
      best = o;
      bestD = d;
    }
  }
  return best ? best.id : null;
}

/** Words for the first message of a battle. */
export function sideLine(side: PlayerSide, navyNation: Nation): { title: string; line: string } {
  if (side === 'pirate') return { title: 'YOU SAIL AS A PIRATE', line: 'Your flag is the black one (by the compass). Pirates are your brothers; every other ship is a prize.' };
  if (side === 'navy') return { title: `YOU SERVE ${navyNation.toUpperCase()}`, line: `Your flag is ${navyNation} (by the compass). Ships of ${navyNation} are friends; pirates and other nations are enemies.` };
  if (side === 'free') return { title: 'A FREE CAPTAIN', line: 'You serve nobody: a neutral flag, every port is open. Attack a side and it becomes your enemy.' };
  return { title: 'YOU ARE A RENEGADE', line: 'Your flag is the red one (by the compass): no quarter, against everybody. Nobody is your friend.' };
}
