// LS-2 (D110): what a bot does with its lanterns. By day they stay lit (it does not matter). At night an honest ship keeps them
// lit (traders, nation warships on patrol: a lit ship is no pirate), anybody running puts them out to slip away once out of the pursuer's sight (SO-1), and a pirate
// or renegade hunting in the dark puts them out by its own habit (botDarkHuntChance, fixed per ship by its id).
import { DAYLIGHT, lanternsLit, lightNow } from './daylight';
import { isPirate } from './nation';
import { contactOf } from './perception';
import { portSees } from './shore';
import { captainOfMate } from './squad';
import type { BotState, Command, ShipState, World } from './types';

/** Does this bot want its lanterns lit now? */
export function botWantsLanterns(world: World, bot: BotState, ship: ShipState, p = DAYLIGHT): boolean {
  if (!world.daylight || lightNow(world, p) > 0.6) return true;
  // SO-1: sailing dark costs speed (darkSpeedFactor), so it pays only while the other ship does not see her: a runner in plain view keeps
  // her lanterns (and her speed), a hunter found out lights hers and gives chase.
  if (thinksItIsSeen(world, bot, ship)) return true;
  if (bot.mode === 'flee' || bot.mode === 'breakOff') return false; // running, out of her sight: dark
  if (isPirate(ship) || bot.renegade) {
    const habit = ((Math.imul(ship.id + 1, 0x9e3779b1) >>> 0) % 1000) / 1000;
    return habit >= p.botDarkHuntChance; // most pirates go dark at night
  }
  return true;
}

/**
 * AUD-1b: does the captain think that the other ship sees him? He cannot know it (this used to read the other ship's own list, which is
 * cheating): he judges from where HIS lookout sees her, by how far a ship like his shows in this light and fog. A ship he does not see
 * he takes for one that does not see him.
 */
function thinksItIsSeen(world: World, bot: BotState, ship: ShipState): boolean {
  const her = bot.enemyId > 0 ? contactOf(world, ship.id, bot.enemyId) : undefined;
  return !!her?.visible && portSees(world, her, ship);
}

/** The command for this bot's lanterns, or null when they are already as it wants. */
export function botLanternCommand(world: World, bot: BotState, ship: ShipState, p = DAYLIGHT): Command | null {
  if (ship.sunk) return null;
  const captain = captainOfMate(world, ship.id); // CR-4a: a companion shows a light when he does: her lantern must not give him away
  const want = captain ? lanternsLit(captain) : botWantsLanterns(world, bot, ship, p);
  return want === lanternsLit(ship) ? null : { type: 'setLanterns', shipId: ship.id, on: want };
}
