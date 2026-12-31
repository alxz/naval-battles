// CR-4b: the card of the companion (a press on her plate): how she is, his orders, men from ship to ship, the farewell.
// Pure: no Phaser (scenes/MateWindow.ts draws it).
import { ammoLeftOf } from '../sim/ammo';
import { sailShare, wholeCrew } from '../sim/condition';
import { swapProblem } from '../sim/changeShip';
import { SHIP_CLASSES } from '../sim/data';
import { safePortIndex } from '../sim/law';
import { isDocked, mateAtPort, PORTS } from '../sim/port';
import { menProblem, menRoom, mateWorth } from '../sim/squadCare';
import type { MenProblem } from '../sim/squadCare';
import { mateEntry, temperOf } from '../sim/squad';
import type { ShipState, SquadTemper, World } from '../sim/types';
import { SWAP_REFUSALS } from './changeShip';
import type { Rect } from './hudLayout';
import { mateName } from './squadView';
import { CHARACTER_WORDS } from './targetInfo';

export interface MateCard {
  name: string;
  about: string;
  rows: readonly [label: string, value: string][]; // two columns
  men: { you: number; her: number; over: number; back: number; note: string };
  port: { words: string; good: boolean };
  swap: string | null; // CR-4c: why he cannot change ships with her now
  sell: string;
  temper: SquadTemper; // CR-4b3
}

export const MEN_STEP = 5;

const MEN_NOTES: Record<MenProblem, string> = { far: 'COME ALONGSIDE TO SEND MEN', fast: 'SLOW DOWN TO SEND MEN', fight: 'NOT IN A BOARDING' };
const percent = (x: number): string => `${Math.round(100 * Math.max(0, Math.min(1, x)))}%`;

export function mateCard(world: World, me: ShipState, mate: ShipState): MateCard {
  const params = SHIP_CLASSES[mate.shipClass];
  const character = world.bots.find((b) => b.shipId === mate.id)?.personality.character;
  const problem = menProblem(world, me, mate);
  const refused = swapProblem(world, me, mate.id);
  const room = problem ? { over: 0, back: 0 } : menRoom(me, mate);
  return {
    name: mateName(mate),
    about: mate.shipClass.toUpperCase(),
    rows: [
      ['HULL', percent(mate.hull / Math.max(1, params?.hullPoints ?? 1))],
      ['CHAIN', String(ammoLeftOf(mate, 'chain'))],
      ['SAILS', percent(sailShare(mate))],
      ['GRAPE', String(ammoLeftOf(mate, 'grape'))],
      ['CAPTAIN', character ? CHARACTER_WORDS[character] : 'STEADY'],
    ],
    men: { you: wholeCrew(me), her: wholeCrew(mate), ...room, note: problem ? MEN_NOTES[problem] : `SHE NEEDS ${params?.sailCrew ?? 1}, HOLDS ${params?.crew ?? 0}` },
    port: portLine(me, mate),
    swap: refused && SWAP_REFUSALS[refused],
    sell: `SELL HER ~${mateWorth(mate)}`,
    temper: temperOf(mateEntry(world, mate.id)),
  };
}

function portLine(me: ShipState, mate: ShipState): MateCard['port'] {
  if (!isDocked(me)) return { words: 'A PORT MENDS HER AND FILLS HER CREW FOR YOUR GOLD', good: true };
  const port = PORTS[safePortIndex(me.x, me.y)];
  return port && mateAtPort(mate, port) ? { words: 'THE PORT MENDS HER, NEW HANDS SIGN ON: YOUR GOLD', good: true } : { words: 'TOO FAR FROM THE PORT, OR UNDER WAY', good: false };
}

export interface MateCardLayout {
  box: Rect;
  cross: Rect;
  title: { x: number; y: number };
  rows: { x: number; y: number; w: number }[]; // five: two columns of two, the last in a third column
  heads: readonly [{ x: number; y: number }, { x: number; y: number }]; // over the orders, over the tempers
  orders: Rect[];
  tempers: Rect[]; // CR-4b3: peaceful, guard, hunter
  men: { less: Rect; words: { x: number; y: number }; note: { x: number; y: number }; more: Rect };
  port: { x: number; y: number };
  swap: Rect; // CR-4c
  sell: Rect;
  free: Rect;
}

/** A computer: at the right edge over the plate; a touch screen: in the middle. `over`: the upper edge of the plates. */
export function mateCardLayout(width: number, height: number, touch: boolean, over: number): MateCardLayout {
  const w = Math.min(width - 12, 392);
  const h = 184;
  const x = touch ? Math.round((width - w) / 2) : width - 8 - w;
  const y = touch ? Math.max(2, Math.round((height - h) / 2)) : Math.max(4, over - 6 - h);
  const pad = 8;
  const inner = { x: x + pad, w: w - 2 * pad };
  const third = Math.floor(inner.w / 3);
  const cell = Math.floor((inner.w - 10 - 4 * 5) / 7); // four orders, a gap, three tempers
  const temperX = inner.x + 4 * (cell + 4) + 6;
  const button = Math.floor((inner.w - 12) / 3);
  const menY = y + 106;
  return {
    box: { x, y, w, h },
    cross: { x: x + w - 26, y: y + 2, w: 24, h: 22 },
    title: { x: inner.x, y: y + 9 },
    rows: [0, 1, 2, 3, 4].map((i) => ({ x: inner.x + (i === 4 ? 2 : i % 2) * third, y: y + 26 + (i === 4 ? 0 : Math.floor(i / 2)) * 12, w: third - (i === 4 ? 0 : 14) })),
    heads: [{ x: inner.x, y: y + 53 }, { x: temperX, y: y + 53 }],
    tempers: [0, 1, 2].map((i) => ({ x: temperX + i * (cell + 4), y: y + 66, w: cell, h: 34 })),
    orders: [0, 1, 2, 3].map((i) => ({ x: inner.x + i * (cell + 4), y: y + 66, w: cell, h: 34 })),
    men: { less: { x: inner.x, y: menY, w: 38, h: 28 }, words: { x: x + w / 2, y: menY + 4 }, note: { x: x + w / 2, y: menY + 17 }, more: { x: inner.x + inner.w - 38, y: menY, w: 38, h: 28 } },
    port: { x: x + w / 2, y: y + 139 },
    swap: { x: inner.x, y: y + h - 6 - 28, w: button, h: 28 },
    sell: { x: inner.x + button + 6, y: y + h - 6 - 28, w: button, h: 28 },
    free: { x: inner.x + inner.w - button, y: y + h - 6 - 28, w: button, h: 28 },
  };
}
