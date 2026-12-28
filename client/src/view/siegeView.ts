// VB-2e: the siege and the relief on the screens: numbers and words. Pure (scenes/AssaultScreen.ts, WallsScreen.ts, SiegeCard.ts draw them).
import { STEPS_PER_SECOND } from '../sim/time';
import { mayBlock } from '../sim/assault';
import { SHIP_CLASSES } from '../sim/data';
import { sameFlag } from '../sim/nation';
import { sightOf } from '../sim/perception';
import { blockersOf, chestAfter, siegeProblem, sortieWait } from '../sim/siege';

import type { Assault, Landing, ReliefForce, ReliefNews, SiegeNews, ShipState, World } from '../sim/types';

export interface ReliefView {
  men: number;
  rounds: number; // of the storm, or watches of the siege
  ship: boolean; // from a ship (else from a village)
  block: number; // men of the attacker who wait for it
  may: number; // men who could be sent now (0: nobody to spare, or they are there)
}

export interface SiegeView {
  food: number; // watches left
  foodShare: number; // 0..1
  hungry: boolean;
  watches: number;
  next: number; // seconds to the end of this watch
  gold: number; // percent of the chest that is left
  fled: number;
  sortieIn: number; // watches till they can strike again
  sail: number; // metres to the nearest hostile warship in sight (0: none)
}

/** The help that comes in a storm, or could come before it. */
export function reliefView(s: Assault | undefined, before: ReliefForce | null, l: Landing, canLand: number): ReliefView | null {
  if (s) return s.relief ? { men: s.relief.men, rounds: s.relief.rounds, ship: s.relief.from === 'ship', block: s.relief.block ?? 0, may: mayBlock(s) } : null;
  const f = l.siege?.relief ?? before;
  if (!f) return null;
  return { men: f.men, rounds: f.rounds, ship: f.from === 'ship', block: l.siege?.block ?? 0, may: l.siege?.on ? blockersOf(canLand, f.men) : 0 };
}

/** The nearest ship in sight that would fight us (0: none within `within`). */
export function sailNear(world: World, me: ShipState, within = 1500): number {
  let best = 0;
  for (const c of sightOf(world, me.id)?.contacts ?? []) {
    const o = c.visible ? world.ships.find((s) => s.id === c.id) : undefined;
    if (!o || o.sunk || o.struck || o.prizeOf || o.team === me.team || sameFlag(o, me) || SHIP_CLASSES[o.shipClass]?.trader) continue;
    const d = Math.round(Math.hypot(o.x - me.x, o.y - me.y));
    if (d <= within && (best === 0 || d < best)) best = d;
  }
  return best;
}

export function siegeView(world: World, l: Landing, me: ShipState | undefined): SiegeView | null {
  const g = l.siege;
  if (!g?.on) return null;
  return {
    food: g.food,
    foodShare: Math.min(1, g.food / Math.max(1, g.foodStart)),
    hungry: g.food <= 0,
    watches: g.watches,
    next: Math.max(1, Math.ceil((g.nextTick - world.tick) / STEPS_PER_SECOND)),
    gold: Math.round(chestAfter(l) * 100),
    fled: g.fled,
    sortieIn: sortieWait(l),
    sail: me ? sailNear(world, me) : 0,
  };
}

/** The button SIEGE before the storm: '' = open, else why not in two words; null: no button at all (it has been tried here). */
export function siegeOffer(world: World, me: ShipState, l: Landing): string | null {
  if (l.siege || l.assault) return null;
  const why = siegeProblem(world, me);
  return why === null ? '' : why.startsWith('too few') ? 'TOO FEW MEN' : 'NOT NOW';
}


const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 'S'}`;

/** The plate about the help: a headline and what may be done. `mine`: you attack. */
export function reliefWords(r: ReliefView, mine: boolean, siege: boolean, ordered = false): [string, string] {
  const when = many(r.rounds, siege ? 'WATCH' : 'ROUND').replace('WATCHS', 'WATCHES');
  const head = `${mine ? 'RELIEF' : 'HELP'}: ${r.men} IN ${when}`;
  if (!mine) return [head, r.block > 0 ? 'THEY WAIT FOR IT ON THE ROAD' : r.ship ? 'FROM A SHIP' : 'FROM THE NEXT VILLAGE'];
  if (r.block > 0) return [head, `${r.block} OF YOURS BLOCK THE ROAD`];
  if (ordered) return [head, `${r.may} MEN GO TO BLOCK IT`];
  return [head, r.may > 0 && !siege ? `TAP: ${r.may} MEN BLOCK THE ROAD` : r.ship ? 'FROM A SHIP' : 'FROM THE NEXT VILLAGE'];
}

/** What became of it. */
export function reliefNews(r: ReliefNews, mine: boolean): string {
  if (r.what === 'came') return mine ? `THEIR RELIEF IS IN: ${r.men} MEN MORE` : `HELP IS HERE: ${r.men} MEN MORE`;
  if (r.what === 'beaten') return mine ? `THEIR RELIEF RAN HOME: ${r.fell} FELL ON THE ROAD` : `YOUR HELP WAS BEATEN ON THE ROAD: ${r.fell} FELL`;
  return mine ? `RELIEF HELD UP: ${r.fell} FELL, ${r.men} COME LATER` : `HELP HELD UP: ${r.fell} FELL, ${r.men} COME LATER`;
}

/** What happened in the siege, in a line ('' = nothing worth a word). */
export function siegeNews(n: SiegeNews, mine: boolean): { text: string; good: boolean } | null {
  switch (n.what) {
    case 'begun':
      return { text: mine ? 'YOUR MEN STAND ROUND THE VILLAGE' : 'THEY SURROUND YOUR VILLAGE', good: mine };
    case 'watch':
      return n.gone ? { text: mine ? `HUNGER: ${n.gone} SLIPPED AWAY` : `HUNGER: ${n.gone} OF YOUR MEN ARE GONE`, good: mine } : null;
    case 'sortie':
      return { text: `SORTIE! ${n.good ? 'THEY TOOK FOOD IN' : 'THROWN BACK'}. ${mine ? `YOU LOST ${n.lostA}, THEY ${n.lostD}` : `YOU LOST ${n.lostD}, THEY ${n.lostA}`}`, good: n.good !== mine };
    case 'relief':
      return { text: mine ? `A RELIEF GOT IN: ${n.came} MEN` : `HELP GOT IN: ${n.came} MEN`, good: !mine };
    case 'beaten':
      return { text: mine ? 'THE RELIEF RAN HOME' : 'YOUR HELP WAS BEATEN ON THE ROAD', good: mine };
    case 'flag':
      return { text: 'A WHITE FLAG GOES UP', good: mine };
    case 'over':
      return { text: 'THE RING IS OPEN AGAIN', good: !mine };
  }
}

/** How the men inside look, by their food. */
export const foodWords = (v: Pick<SiegeView, 'food' | 'hungry'>): string => (v.hungry ? 'NO FOOD LEFT' : `FOOD: ${many(v.food, 'WATCH').replace('WATCHS', 'WATCHES')}`);


