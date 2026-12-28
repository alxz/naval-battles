import type { Command, ShipState, World } from '../types';

/** The commands about the whole sea or about who sits at a screen: they need no ship. */
export type WorldCommandType = 'setWind' | 'addCaptain' | 'removeCaptain' | 'setNet' | 'setBot';
export type ShipCommandType = Exclude<Command['type'], WorldCommandType>;

/** AU2-10: one small function for each order to a ship. TypeScript asks for all of them: a new command without a function does not compile. */
export type CommandHandlers = { [K in ShipCommandType]: (world: World, ship: ShipState, command: Extract<Command, { type: K }>) => void };
