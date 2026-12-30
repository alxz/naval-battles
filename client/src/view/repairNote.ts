// CR-4b2 (your log 30 Dec: "we lie to and nobody repairs: why?"): the ship lies to, hurt, and her crew does not mend: say why. Pure: no Phaser.
import { cheerMend } from '../sim/aboard';
import { sailShare } from '../sim/condition';
import { DAMAGE, SHIP_CLASSES } from '../sim/data';
import { inSafeWater } from '../sim/port';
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

/** UI-12: the line REPAIR of the ship card: the time that is left at sea, or what is missing. '' = nothing to mend, or a port does it. */
export function mendWords(world: World, me: ShipState): string {
  if (me.sunk || inSafeWater(me.x, me.y)) return '';
  if (!seaWork(me)) return me.hull < (SHIP_CLASSES[me.shipClass]?.hullPoints ?? 0) * (DAMAGE.port.maxShare - 0.01) ? 'IN PORT' : '';
  if (me.repairing) {
    const r = DAMAGE.repair;
    const hull = (r.seaMaxShare - me.hull / (SHIP_CLASSES[me.shipClass]?.hullPoints ?? 1)) / r.sharePerSecond;
    const left = Math.ceil(Math.max(hull, (r.sailsMaxShare - sailShare(me)) / r.sailsPerSecond, 0) / cheerMend(me));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  }
  if (me.sailLevel > DAMAGE.repair.maxSails) return 'FURL SAILS';
  return repairNote(world, me) === '' ? 'NOT NOW' : 'ENEMY NEAR';
}
