// AU2-11: what a bot has before its eyes while it thinks. Worked out once in `thinkBot` and handed to the steps: decide, course, guns.
import type { Port } from '../port';
import type { BotParams, BotState, CharacterParams, Command, Island, ShipParams, ShipState, World } from '../types';

/** Who thinks. */
export interface Captain {
  world: World;
  bot: BotState; // his memory
  ship: ShipState;
  params: ShipParams;
  islands: readonly Island[];
  p: BotParams; // the numbers of his character
  character: CharacterParams | undefined; // ST-1
  thinkSeconds: number; // since the last time he thought
  finishing: boolean; // a finishing attack in a port's safe water is under way
  commands: Command[]; // his orders so far
}

/** ... and his enemy, as he believes her to be. */
export interface Duel extends Captain {
  enemy: ShipState;
  seen: boolean; // in view right now (else: the last known place)
  distance: number;
  bearing: number; // to the enemy
  hullShare: number; // his own hull, 0..1
  ports: readonly Port[];
  nearest: { port: Port; distance: number } | null; // any port
  port: { port: Port; distance: number } | null; // a port this ship can use for repairs
}

/** What he wants to do now (besides `bot.mode`). */
export interface Intent {
  ramming: boolean;
  goIn: boolean; // go for her even in the safe water of a port
  enemySafe: boolean; // a port protects her
  mine: BotParams; // his numbers with the range he likes in this fight
}

export interface Course {
  goal: number; // the heading he wants
  sails: number;
  nearPort: boolean; // close to the anchorage: he may come close to the shore there
  routed: boolean; // on a planned way round the land
}
