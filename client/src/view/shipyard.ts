// SH-1: the words and the numbers of the shipyard window. Pure: no Phaser, no page (scenes/ShipyardWindow.ts shows it).
import { goldOf } from '../sim/purse';
import { GUNS, SHIP_CLASSES } from '../sim/data';
import { PORTS } from '../sim/port';
import type { Port } from '../sim/port';
import { REFIT_PLACES, SHIPYARD, maxLevel, refitLevel } from '../sim/refit';
import { refitPrice, refitProblem } from '../sim/shipyard';
import { standingOf } from '../sim/standing';
import type { RefitRefusal } from '../sim/shipyard';
import type { RefitPlace, ShipState, SimEvent, World } from '../sim/types';
import type { LevelEffect, LevelsView } from './levels';
import { YARD_H, YARD_W, yardPicture } from './shipyardPicture';

export const PLACE_NAMES: Record<RefitPlace, string> = { hull: 'PLANKING', guns: 'HEAVY GUNS', sails: 'MORE SAIL' };
const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));
export const roman = (n: number): string => ['-', 'I', 'II', 'III'][n] ?? String(n);

/** A factor as a change in percent: 0.88 -> -12%. */
export const percent = (factor: number): string => `${factor >= 1 ? '+' : '-'}${Math.round(Math.abs(factor - 1) * 100)}%`;

export function refitEffects(place: RefitPlace, level: number): LevelEffect[] {
  if (level <= 0) return [];
  const i = level - 1;
  const p = SHIPYARD.places;
  if (place === 'hull') {
    return [
      { text: `${percent(p.hull.ballHull[i]!)} HARM FROM BALLS`, good: true },
      { text: `${percent(p.hull.speed[i]!)} SPEED, ${percent(p.hull.turn[i]!)} TURN`, good: false },
    ];
  }
  if (place === 'guns') {
    return [
      { text: `${percent(p.guns.damage[i]!)} HARM TO HULLS`, good: true },
      { text: `${percent(p.guns.reload[i]!)} LOADING, ${GUNS.crewPerGun + p.guns.moreMenPerGun[i]!} MEN A GUN`, good: false },
    ];
  }
  return [
    { text: `${percent(p.sails.speed[i]!)} SPEED`, good: true },
    { text: `${percent(p.sails.sailsHurt[i]!)} HARM TO SAILS`, good: false },
  ];
}

const REFUSED: Record<RefitRefusal, string> = {
  sunk: 'YOU HAVE NO SHIP',
  port: 'COME INTO THE PORT',
  offender: 'THE PORT DOES NOT FORGIVE YOU YET',
  closed: 'THEY DO NOT WORK FOR AN ENEMY',
  done: 'THE BEST THERE IS',
  name: 'FRIENDS ONLY',
  gold: 'NOT ENOUGH GOLD',
};

export function shipyardView(world: World, me: ShipState, index: number, ports: readonly Port[] = PORTS): LevelsView {
  const port = ports[index]!;
  const gold = Math.floor(goldOf(world, me));
  const ship = (SHIP_CLASSES[me.shipClass]?.name ?? me.shipClass).toUpperCase();
  const levels = { hull: refitLevel(me, 'hull'), guns: refitLevel(me, 'guns'), sails: refitLevel(me, 'sails') };
  return {
    title: `SHIPYARD, ${port.name.toUpperCase()}`,
    line: `YOUR ${ship}   PURSE: ${gold} GOLD`,
    pictureKey: JSON.stringify([levels, me.shipClass]),
    pictureW: YARD_W,
    pictureH: YARD_H,
    picture: (h) => yardPicture(levels, me.shipClass, h),
    rows: REFIT_PLACES.map((place) => {
      const level = refitLevel(me, place);
      const max = maxLevel(place);
      const problem = refitProblem(me, place, index, gold, ports);
      const price = refitPrice(me, place, port);
      return {
        key: place, name: PLACE_NAMES[place], level, max, now: refitEffects(place, level), next: level < max ? refitEffects(place, level + 1) : [], nextName: `LEVEL ${roman(level + 1)}`,
        button: `${price} GOLD`, canBuy: problem === null, note: problem === 'name' ? `NAME WITH ${port.owner!.toUpperCase()}: +${SHIPYARD.levelTwoStanding} NEEDED, NOW ${signed(standingOf(me, port.owner))}` : problem ? REFUSED[problem] : '', question: `${PLACE_NAMES[place]} ${roman(level + 1)} FOR ${price} GOLD?`,
        warning: `THE WORK STAYS WITH THIS ${ship}: IF YOU LOSE HER OR TAKE ANOTHER SHIP, IT IS GONE.`,
      };
    }),
  };
}

export function refitMessage(e: SimEvent, myId: number, portName: (i: number) => string): { title: string; line: string; good: boolean } | null {
  if (e.type !== 'refitted' || e.shipId !== myId) return null;
  return { title: 'SHIPYARD', line: `${PLACE_NAMES[e.place]} ${roman(e.level)} AT ${portName(e.port).toUpperCase()}: ${e.gold} GOLD`, good: true };
}
