import { onBroadsideFired } from '../law';
import { boardingOf } from '../boarding';
import { AMMO, GUNS } from '../data';
import { gunsFirst } from '../parts';
import { woundSize } from '../wounds';
import { orderBroadside } from '../guns';
import { orderAimedFire } from '../aim';
import { clamp } from '../math';
import { noteFire } from '../marks';
import { STEP_SECONDS } from '../time';
import type { CommandHandlers } from './handlers';

/** The guns and the carpenters. */
export const gunsCommands = {
  setElevation: (_world, ship, command) => {
    ship.elevationDeg = clamp(command.valueDeg, 0, GUNS.maxElevationDeg);
  },
  setAmmo: (_world, ship, command) => {
    if (AMMO.types[command.ammo]) ship.ammo = command.ammo;
  },
  fire: (world, ship, command) => {
    if (ship.struck || boardingOf(world, ship.id)) return; // M4-1: a struck ship fires no more; M4-2: nor a ship locked in a boarding
    // Port law (D40): firing in a port's safe water is allowed, but it has its price (sim/law.ts).
    if (orderBroadside(world, ship, command.side, STEP_SECONDS, undefined, command.trainDeg ?? 0)) onBroadsideFired(world, ship);
  },
  fireAt: (world, ship, command) => {
    if (ship.struck || boardingOf(world, ship.id)) return; // as for `fire`
    if (!Number.isFinite(command.x) || !Number.isFinite(command.y)) return; // a LAN client may send anything
    noteFire(world, ship, command); // CR-5a
    if (orderAimedFire(world, ship, command.x, command.y, { targetId: command.targetId, volley: command.volley, settle: command.settle, single: command.single === true }, STEP_SECONDS).guns.length > 0) onBroadsideFired(world, ship); // port law (D40), as for a broadside
  },
  /** ST-2 */
  mendFirst: (_world, ship, command) => {
    if (command.wound === 'auto') delete ship.mendFirst;
    else if (woundSize(ship, command.wound) > 0) {
      ship.mendFirst = command.wound;
      if (command.wound === 'gun' && command.side) gunsFirst(ship, command.side); // BT-1
    }
  },
} satisfies Partial<CommandHandlers>;
