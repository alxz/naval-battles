// ST-1 (D152): three characters of bot captains. A character changes a few numbers of the usual bot (data/bots.json `characters`):
//   gunner   stays farther off, judges the range better, tears the sails first, likes to pass astern of the enemy
//   boarder  comes close, loads grape early, rams and boards sooner
//   careful  keeps off and leaves a fight early
// A captain sees the character of another only through the spyglass (view/targetInfo.ts). Traders have none: they run.
import { BOTS } from './data';
import type { BotParams, CaptainCharacter, ShipState, World } from './types';

export const CHARACTERS: readonly CaptainCharacter[] = ['gunner', 'boarder', 'careful'];

/** The character for a number r in 0..1, by the shares of the data. */
export function characterFor(r: number, p: BotParams = BOTS): CaptainCharacter {
  const total = CHARACTERS.reduce((sum, c) => sum + p.characters[c].share, 0);
  let left = r * total;
  for (const c of CHARACTERS) {
    left -= p.characters[c].share;
    if (left < 0) return c;
  }
  return 'careful';
}

const cache = new WeakMap<BotParams, Map<CaptainCharacter, BotParams>>();

/** The bot numbers of this character: the usual ones, with those of the character over them. */
export function paramsOfCharacter(p: BotParams, character: CaptainCharacter | undefined): BotParams {
  if (!character) return p;
  let made = cache.get(p);
  if (!made) cache.set(p, (made = new Map()));
  let own = made.get(character);
  if (!own) {
    const { share: _share, rangeShiftM: _shift, aimErrorFactor: _aim, seeksStern: _stern, chainFirst: _chain, chainRangeM: _chainM, boardRatioFactor: _board, ...numbers } = p.characters[character];
    made.set(character, (own = { ...p, ...numbers }));
  }
  return own;
}

/** The character of the captain of this ship (undefined: a person, a trader, a bot of an old save). */
export function characterOf(world: World, ship: Pick<ShipState, 'id'>): CaptainCharacter | undefined {
  return world.bots.find((b) => b.shipId === ship.id)?.personality.character;
}
