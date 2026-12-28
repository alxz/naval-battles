import { watchSpies } from '../spies';
import { besiege, blockRoad, sortieBy } from '../siege';
import { landAt, landingOf, leaveVillage, moveCrew, withdrawFrom } from '../villages';
import { answerTerms, attackVillage, bringMen, defendRound, doDeed, fightRound, giveArms, noteWithdraw, postMen, prepareTrick, postWatch, takeCommand } from '../villageAssault';
import { noteMind } from '../battleRecord';
import type { CommandHandlers } from './handlers';

/** Boats ashore: an attack, a siege, your own village (sim/villages.ts, sim/villageAssault.ts, sim/siege.ts). */
export const villagesCommands = {
  /** VIL-1: the boats go ashore at a village (sim/villages.ts) */
  villageLand: (world, ship, command) => landAt(world, ship, command.villageId),
  villageAttack: (world, ship, command) => attackVillage(world, ship, command.men, command.means, command.style, undefined, undefined, command.mind, { torches: !!command.torches, burn: !!command.burn, salvo: !!command.salvo }),
  villageRound: (world, ship, command) => {
    noteMind(landingOf(world, ship.id)?.assault?.rec, command.mind);
    fightRound(world, ship, { style: command.style, help: command.help, block: command.block, citadel: command.citadel });
  },
  villageSiege: (world, ship, command) => besiege(world, ship, command.on),
  villageBlock: (world, ship, command) => blockRoad(world, ship, command.on),
  villageCounter: (world, ship, command) => watchSpies(world, ship, command.villageId),
  villageSortie: (world, ship, command) => sortieBy(world, ship, command.villageId),
  villageDeed: (world, ship, command) => doDeed(world, ship, command.deed, command.road),
  villageWatch: (world, ship, command) => postWatch(world, ship, command.villageId, command.watch),
  villageArms: (world, ship, command) => giveArms(world, ship, command.villageId, command.arms),
  villageCommand: (world, ship, command) => takeCommand(world, ship, command.villageId, command.on),
  villagePosts: (world, ship, command) => postMen(world, ship, command.villageId, command.men),
  villageTrick: (world, ship, command) => prepareTrick(world, ship, command.villageId, command.trick),
  villageHelp: (world, ship, command) => bringMen(world, ship, command.villageId, command.men),
  villageDefend: (world, ship, command) => defendRound(world, ship, command.villageId, command.style),
  villageAnswer: (world, ship, command) => answerTerms(world, ship, command.villageId, command.accept),
  villageWithdraw: (world, ship, command) => {
    noteWithdraw(world, ship, command.mind);
    withdrawFrom(world, ship);
  },
  villageCrew: (world, ship, command) => moveCrew(world, ship, command.ashore),
  villageLeave: (world, ship) => leaveVillage(world, ship),
} satisfies Partial<CommandHandlers>;
