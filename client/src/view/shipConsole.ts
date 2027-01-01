// M4f-2 (your note 6 Dec) / M4c-3 (your note 7 Dec): the ship card (key I, a click or a long press on your ship panel).
// In Solo it shows what is aboard as a compact table: a picture, a name and a number for every kind of thing. Pure: it makes the
// cells; scenes/ShipConsole.ts draws them in as many columns as the screen holds.
import { cheerWords } from './aboard';
import { grimWords, upkeepSection } from './upkeep';
import { mendWords } from './repairNote';
import { REFIT_PLACES, refitLevel } from '../sim/refit';
import { PLACE_NAMES, roman } from './shipyard';
import { careerSection } from './careerView';
import { SHIP_CLASSES } from '../sim/data';
import { ammoLeftOf } from '../sim/ammo';
import { gunsOn } from '../sim/guns';
import { brokenOn } from '../sim/parts';
import { boardStock } from '../sim/boarding';
import { goldOf } from '../sim/purse';
import { committedMax } from '../sim/boarding2';
import { wholeCrew } from '../sim/condition';
import type { ShipState, World } from '../sim/types';
import type { IconKey } from './boardingIcons';

export interface CardCell {
  icon: IconKey;
  label: string; // capitals, short
  value: string;
  dim: boolean; // nothing of it aboard: drawn grey
  share?: number; // UI-12: 0..1, a thin bar under the line
}

export interface CardSection {
  title: string;
  cells: CardCell[];
  note?: string; // one small line under the cells
}

export interface ShipCard {
  title: string; // the class
  sections: CardSection[];
}

function cell(icon: IconKey, label: string, value: string | number, dim = false): CardCell {
  return { icon, label, value: String(value), dim: dim || value === 0 || value === '0' };
}

/** SH-1: what a shipyard did to her: the places above level 0. */
function refitCells(ship: ShipState): CardCell[] {
  const icon = { hull: 'hull', guns: 'ball', sails: 'sail' } as const;
  return REFIT_PLACES.filter((p) => refitLevel(ship, p) > 0).map((p) => cell(icon[p], PLACE_NAMES[p], `LEVEL ${roman(refitLevel(ship, p))}`));
}

/** The ship card for one ship. Every number of men is whole (wholeCrew), as in the plunder window. */
export function shipCard(world: World, ship: ShipState): ShipCard {
  const p = SHIP_CLASSES[ship.shipClass];
  const crew = wholeCrew(ship);
  const crewFull = p?.crew ?? crew;
  const hull = Math.round(ship.hull);
  const sails = Math.round(ship.sails ?? p?.sailPoints ?? 0);
  const stock = boardStock(ship);
  const send = committedMax(crew);
  const veterans = Math.min(crew, Math.floor((ship.veterancy ?? 0) * crew + 1e-9));
  const items = Math.floor(stock.items);
  const kind = (icon: IconKey, label: string): CardCell => cell(icon, label, items > 0 ? '1/WAVE' : '0', items <= 0);
  const mend = mendWords(world, ship);
  const hold = Math.round((ship.cargo ?? 0) * 100);
  const sections: CardSection[] = [
    {
      title: 'SHIP',
      cells: [
        cell('coin', 'GOLD', goldOf(world, ship)),
        { ...cell('hull', 'HULL', `${hull}/${p?.hullPoints ?? hull}`), share: ship.hull / Math.max(1, p?.hullPoints ?? 1) },
        { ...cell('sail', 'SAILS', `${sails}/${p?.sailPoints ?? sails}`), share: sails / Math.max(1, p?.sailPoints ?? 1) },
        ...(mend === '' ? [] : [cell('check', 'REPAIR', mend)]), // UI-12
        ...(hold > 0 ? [cell('barrel', 'HOLD|cargo', `${hold}%`)] : []),
      ],
    },
    {
      title: 'CREW',
      cells: [
        cell('man', 'MEN', `${crew}/${crewFull}`),
        cell('officer', 'OFFICERS', crew > 0 ? 1 : 0),
        cell('veteran', 'VETERANS', veterans),
        cell('cutlass', 'BOARDERS', `<=${send}`, send <= 0),
        cell('sight', 'SNIPERS', `<=${send}`, send <= 0),
        cell('shield', 'RESERVE', Math.max(0, crew - send)),
      ],
      note: grimWords(ship) ?? cheerWords(world, ship) ?? `BOARDERS + SNIPERS: ${send} MEN AT MOST`,
    },
    {
      title: 'BOARDING STORES',
      cells: [
        cell('rope', 'ROPES', stock.ropes),
        cell('check', 'ITEMS', items),
        kind('grape', 'GRAPE'),
        kind('bomb', 'GRENADES'),
        kind('helmet', 'ARMOUR'),
        kind('bottle', 'RUM'),
        kind('net', 'NETS'),
      ],
    },
    {
      // 13c (your test 12 Dec): how many guns the ship has on each side, the bow and the stern
      title: 'GUNS',
      cells: p
        ? [
            cell('ball', 'SIDE GUNS', `${gunsOn(p, 'port') - brokenOn(ship, 'port')}+${gunsOn(p, 'starboard') - brokenOn(ship, 'starboard')}`),
            cell('ball', 'BOW GUNS', gunsOn(p, 'bow')),
            cell('ball', 'STERN GUNS', gunsOn(p, 'stern')),
          ]
        : [],
      note: 'SIDE GUNS: PORT + STARBOARD',
    },
    {
      title: 'GUNPOWDER (BROADSIDES)',
      cells: [cell('ball', 'ROUND|shot', 'FREE'), cell('chain', 'CHAIN', ammoLeftOf(ship, 'chain')), cell('grape', 'GRAPESHOT', ammoLeftOf(ship, 'grape'))],
    },
  ];
  const refit = refitCells(ship); // SH-1
  if (refit.length > 0) sections.splice(1, 0, { title: 'FROM THE SHIPYARD', cells: refit });
  const upkeep = upkeepSection(world, ship); // ECO-1a
  if (upkeep) sections.unshift(upkeep);
  const career = careerSection(world, ship); // CR-0
  if (career) sections.unshift(career);
  return { title: (p?.name ?? ship.shipClass).toUpperCase(), sections };
}

/** Which cells fit on one row: as many columns as the width holds (1 .. 4), each as wide as the longest cell needs. */
export function cardColumns(width: number, cellWidth: number): number {
  return Math.max(1, Math.min(4, Math.floor((width - 24) / Math.max(1, cellWidth))));
}
