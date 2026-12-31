// EASY-1: the rules of the cabin boy: a game without bills, for who wants to sail and fight. Chosen for a new Solo battle or career.
//   - a port lets him in, mends his ships, fills the powder and signs on men for nothing (who is at war with him still sells no powder and no men);
//   - a career has no wages and no food, and a lost ship costs no gold;
//   - a dropped job costs neither gold nor his name.
// What he does in the world still counts: attacks, witnesses, prizes, the shipyard. Bots pay as ever. The way back is closed: else a captain would
// be a cabin boy before every dear repair. Pure: no Phaser.
import { isHuman } from './captains';
import { isMate } from './squadList';
import type { World } from './types';

/** Does this ship sail without bills? */
export function isEasy(world: World, shipId: number): boolean {
  return !!world.easy && (world.career?.shipId === shipId || isHuman(world, shipId) || isMate(world, shipId));
}

/** The command `goEasy`: from now on; an old debt is forgotten. */
export function goEasy(world: World, shipId: number): boolean {
  if (world.easy || world.arena || world.net || !(world.career?.shipId === shipId || isHuman(world, shipId))) return false;
  world.easy = true;
  for (const s of world.ships) if (isEasy(world, s.id)) for (const key of ['debt', 'debtSeen', 'repairOwed'] as const) delete s[key];
  return true;
}
