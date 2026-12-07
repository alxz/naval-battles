// M4f-2 (your note 6 Dec): the ship console. In Solo a window (key I on a computer, a click or a long press on your ship panel)
// shows what is aboard: the men, the powder, the boarding stock. Pure: it makes the lines; the scene draws them.
import { SHIP_CLASSES } from '../sim/data';
import { ammoLeftOf } from '../sim/ammo';
import { boardStock, goldOf } from '../sim/boarding';
import { committedMax } from '../sim/boarding2';
import { crewOf } from '../sim/condition';
import type { ShipState, World } from '../sim/types';

/** The lines of the console for one ship (capitals, short: a phone line holds about 30 characters). */
export function shipConsoleLines(world: World, ship: ShipState): string[] {
  const p = SHIP_CLASSES[ship.shipClass];
  const crew = Math.floor(crewOf(ship));
  const crewFull = p?.crew ?? crew;
  const hull = Math.round(ship.hull);
  const sails = Math.round(ship.sails ?? p?.sailPoints ?? 0);
  const stock = boardStock(ship);
  const send = committedMax(crew);
  const vet = Math.round((ship.veterancy ?? 0) * 100);
  const lines = [
    `${(p?.name ?? ship.shipClass).toUpperCase()}, GOLD ${goldOf(world, ship)}`,
    `HULL ${hull}/${p?.hullPoints ?? hull}  SAILS ${sails}/${p?.sailPoints ?? sails}`,
    '',
    `CREW ${crew} OF ${crewFull}`,
    `  TO BOARD OR SHOOT: UP TO ${send}`,
    `  ALWAYS ABOARD (RESERVE): ${Math.max(0, crew - send)}`,
    `  VETERANCY ${vet}% (SNIPERS AIM BETTER)`,
    '',
    `ROPES ${stock.ropes}   ITEMS ${stock.items}`,
    '  (GRAPE, GRENADES, NETS, ARMOUR, RUM:',
    '   ONE OF EACH PER WAVE)',
    '',
    `CHAIN ${ammoLeftOf(ship, 'chain')}  GRAPE ${ammoLeftOf(ship, 'grape')}  (BROADSIDES; ROUND: NO LIMIT)`,
  ];
  if ((ship.cargo ?? 0) > 0) lines.push(`HOLD ${Math.round((ship.cargo ?? 0) * 100)}% FULL`);
  return lines;
}
