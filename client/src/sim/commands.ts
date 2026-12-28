// AU2-10: a command goes to one small function. The functions stand by subject in ./commands/ (helm, guns, boarding, villages, life).
import { normalizeAngle } from './angles';
import { newBot } from './bot';
import { addCaptain, removeCaptain } from './captains';
import { boardingCommands } from './commands/boarding';
import { gunsCommands } from './commands/guns';
import type { CommandHandlers, ShipCommandType, WorldCommandType } from './commands/handlers';
import { helmCommands } from './commands/helm';
import { lifeCommands } from './commands/life';
import { villagesCommands } from './commands/villages';
import { clamp } from './math';
import { rollSkills } from './skills';
import type { Command, ShipState, World } from './types';

type WorldCommand = Extract<Command, { type: WorldCommandType }>;
type ShipCommand = Extract<Command, { type: ShipCommandType }>;

/** Every order to a ship. (The type asks for all of them: a forgotten one does not compile.) */
const ORDERS: CommandHandlers = { ...helmCommands, ...gunsCommands, ...boardingCommands, ...villagesCommands, ...lifeCommands };

/** Change the world according to one command. Unknown ships are ignored. */
export function applyCommand(world: World, command: Command): void {
  if (isForWorld(command)) return applyToWorld(world, command);
  const ship = world.ships.find((s) => s.id === command.shipId);
  if (!ship) return;
  // A sunk ship takes no orders (M3 step 4b): no rudder, sails, guns or ammunition until it is placed again.
  if (ship.sunk && command.type !== 'placeShip' && command.type !== 'newLife') return;
  // (TypeScript cannot follow that the function and the command belong together, so it is told once, here.)
  if (Object.hasOwn(ORDERS, command.type)) (ORDERS[command.type] as (world: World, ship: ShipState, command: ShipCommand) => void)(world, ship, command);
}

function isForWorld(command: Command): command is WorldCommand {
  return command.type === 'setWind' || command.type === 'addCaptain' || command.type === 'removeCaptain' || command.type === 'setNet' || command.type === 'setBot';
}

/** The wind belongs to the whole sea, not to one ship; a captain comes or goes whether his ship floats or not. */
function applyToWorld(world: World, command: WorldCommand): void {
  switch (command.type) {
    case 'setWind':
      world.wind.fromRad = normalizeAngle(command.fromRad);
      world.wind.baseFromRad = world.wind.fromRad; // the drift now wanders around the new direction
      world.wind.strength = clamp(command.strength, 0, 1);
      return;
    case 'addCaptain': // MP-1 (D107): a living captain joins (his captures open his own plunder window)
      addCaptain(world, command.shipId, command.name, command.manualBoarding);
      return;
    case 'removeCaptain':
      removeCaptain(world, command.shipId);
      return;
    case 'setNet':
      if (command.on) world.net = true;
      else delete world.net;
      return;
    case 'setBot':
      setBot(world, command);
      return;
  }
}

/** Test setup: hand a ship to the computer (a new bot with fresh memory), or take it back. */
function setBot(world: World, command: Extract<Command, { type: 'setBot' }>): void {
  world.bots = world.bots.filter((b) => b.shipId !== command.shipId);
  if (command.enemyId === null) return;
  const bot = newBot(command.shipId, command.enemyId, world);
  const ship = world.ships.find((s) => s.id === command.shipId);
  if (command.skilled && ship) {
    rollSkills(ship, bot, world); // M3 step 7c: a battle's bots get their skills
    world.events.push({ type: 'skills', shipId: ship.id });
  }
  world.bots.push(bot);
}
