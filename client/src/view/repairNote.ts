// CR-4b2 (your log 30 Dec: "we lie to and nobody repairs: why?"): the ship lies to, hurt, and her crew does not mend: say why. Pure: no Phaser.
import { sailShare } from '../sim/condition';
import { DAMAGE, SHIP_CLASSES } from '../sim/data';
import { contactOf } from '../sim/perception';
import { repairStopper, seaWork } from '../sim/repair';
import type { ShipState, World } from '../sim/types';

/** '' = nothing to say: she sails, she mends, she is sound, or what keeps her from it is a ship he does not see. */
export function repairNote(world: World, me: ShipState): string {
  if (me.sunk || me.repairing || me.sailLevel > DAMAGE.repair.maxSails || Math.abs(me.speed) > 2) return '';
  if (!seaWork(me)) {
    const share = me.hull / (SHIP_CLASSES[me.shipClass]?.hullPoints ?? 1);
    return share < DAMAGE.port.maxShare - 0.01 && sailShare(me) >= DAMAGE.repair.sailsMaxShare ? 'THE REST: IN PORT' : '';
  }
  const foe = repairStopper(me, world);
  return foe && (!world.sight || contactOf(world, me.id, foe.id)?.visible) ? 'NO REPAIR: ENEMY NEAR' : '';
}
