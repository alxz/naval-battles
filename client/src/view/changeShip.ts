// CR-4c: the words of a change of ships: why not now, and the choice after his ship is lost. Pure: no Phaser.
import { newLifePort } from '../sim/career';
import { mayBoardMate } from '../sim/changeShip';
import type { SwapProblem } from '../sim/changeShip';
import { wholeCrew } from '../sim/condition';
import { SHIP_CLASSES } from '../sim/data';
import { matesOf } from '../sim/squad';
import type { ShipState, World } from '../sim/types';
import { mateName } from './squadView';

export const SWAP_REFUSALS: Record<SwapProblem, string> = {
  far: 'TO CHANGE SHIPS COME ALONGSIDE HER',
  fast: 'TO CHANGE SHIPS BOTH MUST SLOW DOWN',
  fight: 'NO CHANGE OF SHIPS IN A BOARDING',
  danger: 'NO CHANGE OF SHIPS: AN ENEMY IS NEAR',
  busy: 'YOUR MEN ARE ASHORE: WAIT FOR THEM',
  merchant: 'A MERCHANT SHIP CANNOT BE YOUR COMPANION',
  lost: 'YOU CANNOT CHANGE SHIPS NOW',
};

export interface LossChoice {
  mateId: number;
  sloop: { words: string; notes: string[] };
  mate: { words: string; notes: string[] };
}

/** His ship is lost and a companion is afloat: a new sloop, or hers? Null: only the sloop. */
export function lossChoice(world: World, me: ShipState): LossChoice | null {
  const mate = matesOf(world).find((s) => mayBoardMate(world, me, s.id));
  if (!mate) return null;
  const hull = Math.round((100 * mate.hull) / Math.max(1, SHIP_CLASSES[mate.shipClass]?.hullPoints ?? mate.hull));
  return {
    mateId: mate.id,
    sloop: { words: 'A NEW SLOOP', notes: [`IN PORT: ${(newLifePort(me)?.name ?? 'PORT').toUpperCase()}`, 'NOBODY KNOWS HER', 'YOU KEEP YOUR COMPANION'] },
    mate: { words: `ABOARD: ${mateName(mate)}`, notes: [`${mate.shipClass.toUpperCase()} ${hull}%, ${wholeCrew(mate)} MEN`, 'YOUR ENEMIES KNOW YOU', 'NO COMPANION ANY MORE'] },
  };
}
