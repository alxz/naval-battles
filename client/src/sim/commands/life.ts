import { shareOut } from '../shares';
import { goEasy } from '../easy';
import { setStores } from '../upkeep';
import { swapShips } from '../changeShip';
import { learnSkill } from '../captain';
import { governorDeal } from '../governor';
import { giveMap, startDig } from '../treasure';
import { abandonContract, acceptContract } from '../contracts';
import { buyRefit } from '../shipyard';
import { orderSquad, setTemper } from '../squad';
import { giveMen, partWith } from '../squadCare';
import { mendName } from '../goodName';
import { answerIncident } from '../aboard';
import { captainSays, leaveDice, nextRound, startDice } from '../dice';
import { buyRumour, dropRumour } from '../tavern';
import type { CommandHandlers } from './handlers';

/** The life of a captain: jobs, rumours, the shipyard, skills, his name, the crew, treasure. */
export const lifeCommands = {
  learnSkill: (world, ship, command) => learnSkill(world, ship, command.skill),
  governor: (world, ship, command) => governorDeal(world, ship, command.deal, command.faction),
  squadOrder: (world, ship, command) => void orderSquad(world, ship, command.order, command.targetId, command.mateId, command.distM),
  squadTemper: (world, ship, command) => void setTemper(world, ship, command.temper, command.mateId),
  squadMen: (world, ship, command) => void giveMen(world, ship, command.mateId, command.men),
  shareOut: (world, ship, command) => void shareOut(world, ship, command.how),
  goEasy: (world, ship) => void goEasy(world, ship.id),
  setStores: (world, ship, command) => void setStores(world, ship, command.days, command.crew),
  squadSwap: (world, ship, command) => void swapShips(world, ship, command.mateId),
  squadLeave: (world, ship, command) => void partWith(world, ship, command.mateId, command.how),
  acceptContract: (world, ship, command) => acceptContract(world, ship, command.offer),
  abandonContract: (world, ship) => abandonContract(world, ship.id),
  buyRumour: (world, ship, command) => buyRumour(world, ship, command.seller, undefined, command.turn),
  dropRumour: (world, ship, command) => dropRumour(world, ship.id, command.rumourId),
  buyRefit: (world, ship, command) => buyRefit(world, ship, command.place),
  mendName: (world, ship, command) => mendName(world, ship, command.side),
  incident: (world, ship, command) => answerIncident(world, ship, command.answer),
  diceStart: (world, ship) => startDice(world, ship),
  diceBid: (world, ship, command) => captainSays(world, ship, { count: command.count, face: command.face }),
  diceCall: (world, ship) => captainSays(world, ship, null),
  diceNext: (world, ship) => nextRound(world, ship),
  diceLeave: (world, ship) => leaveDice(world, ship),
  /** LS-4: the party goes ashore to dig the map at hand, or the divers go down */
  dig: (world, ship) => startDig(world, ship),
  /** LS-4: the goal "find the treasure" starts with a map in your hands */
  grantMap: (world, ship) => giveMap(world, ship.id, 'goal'),
} satisfies Partial<CommandHandlers>;
