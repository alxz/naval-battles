// VB-1d: your village is attacked while you sail: the small card over the sea. Pure (scenes/DefenceCard.ts draws it).
import { STEPS_PER_SECOND } from '../sim/time';
import { ASSAULT, attackersAshore, defendersLeft, splitMen } from '../sim/assault';
import { atTheWalls, attackAt, holderOf, kindOf, watchOf } from '../sim/villageAssault';
import type { ArmsKind, WatchKind, World } from '../sim/types';
import { sideKey } from '../sim/villages';
import { foodWords } from './siegeView';
import type { Rect } from './boardingLayout';
import { boxes } from './boardLayout';

export type WatchChoice = WatchKind | 'auto';
export type ArmsChoice = ArmsKind | 'auto';
export const WATCH_ORDER: readonly WatchChoice[] = ['auto', 'even', 'gate', 'sides', 'left', 'right'];
export const ARMS_ORDER: readonly ArmsChoice[] = ['auto', 'pikes', 'muskets', 'water'];
export const ARMS_WORDS: Record<ArmsChoice, string> = { auto: 'AUTO', pikes: 'PIKES', muskets: 'MUSKETS', water: 'WATER' };
/** What each kind of arms is good for (one short line). */
export const ARMS_HELP: Record<ArmsChoice, string> = { auto: 'THE ELDER CHOOSES', pikes: 'STOP A RUSH', muskets: 'STRONGER VOLLEY', water: 'NO FIRE, NO GRENADES' };
export const WATCH_WORDS: Record<WatchChoice, string> = { auto: 'AUTO', even: 'EVEN', gate: 'GATE', sides: 'SIDES', left: 'LEFT', right: 'RIGHT' };

export interface DefenceView {
  villageId: number;
  attackerId: number;
  key: string; // this landing, and whether it asks for an answer: a card that was shut stays away until something new is asked
  stage: 'alarm' | 'fight' | 'terms';
  name: string;
  line: string; // what happens, one line
  secondsLeft: number; // to answer the terms (0: no clock)
  watch: WatchChoice;
  arms: ArmsChoice;
  posts: number[]; // your men: left, gate, right, square or strong house
  foes: number[] | null; // theirs in the same places (null: not on the roads yet)
  citadel: boolean;
  gate: boolean; // a palisade with a gate
  keepGold: number; // with the terms accepted
  men: number; // your men in the strong house
  canCommand: boolean; // LAN-4: you lie at this village: you may command the defence yourself
}

/** The most urgent attack on a village of your side by somebody else: terms first, then an alarm, then a fight. */
export function defenceView(world: World, myId: number, shut: ReadonlySet<string> = new Set()): DefenceView | null {
  const me = world.ships.find((s) => s.id === myId);
  if (!me || me.sunk) return null;
  const key = sideKey(world, me);
  let best: DefenceView | null = null;
  const rank = { terms: 3, alarm: 2, fight: 1 };
  for (const l of world.landings ?? []) {
    const v = world.villages?.find((x) => x.id === l.villageId);
    const foe = world.ships.find((s) => s.id === l.shipId);
    if (!v || !foe || foe.id === myId || sideKey(world, foe) === v.owner || holderOf(world, v, foe.id)?.id !== myId) continue; // LAN-4: only its captain is asked
    const s = l.assault;
    const stage = s?.asked ? 'terms' : s ? 'fight' : 'alarm';
    const id = `${v.id}-${foe.id}-${l.since}${stage === 'terms' ? '-terms' : ''}`;
    if (shut.has(id)) continue; // FIX-2
    if (best && rank[best.stage] >= rank[stage]) continue;
    const place = s?.phase === 'citadel' ? 'LAST STAND' : s?.phase === 'square' ? 'ON THE SQUARE' : 'AT THE BARRICADES';
    best = {
      villageId: v.id,
      attackerId: foe.id,
      key: id,
      stage,
      name: v.name.toUpperCase(),
      line: s ? (s.asked ? `${s.square.d} OF YOUR MEN IN THE STRONG HOUSE, ${s.square.a} AROUND IT` : `${place}: YOURS ${defendersLeft(s)}, THEIRS ${attackersAshore(s) - (s.trail?.men ?? 0)}`)  : l.siege?.on ? `BESIEGED BY ${foe.shipClass.toUpperCase()} ${foe.id}. ${foodWords({ food: l.siege.food, hungry: l.siege.food <= 0 })}, ${v.men} MEN` : `${foe.shipClass.toUpperCase()} ${foe.id} PUTS MEN ASHORE. GUARD: ${v.men} MEN`,
      secondsLeft: s?.asked ? Math.max(0, Math.ceil((s.asked.untilTick - world.tick) / STEPS_PER_SECOND)) : 0,
      watch: v.watch ?? 'auto',
      arms: s?.arms ?? v.arms ?? 'auto',
      posts: s ? [...s.roads.map((r) => r.d), s.square.d] : [...splitMen(v.men, watchOf(v)), 0],
      foes: s ? [...s.roads.map((r) => r.a), s.square.a] : null,
      citadel: s?.phase === 'citadel',
      gate: ASSAULT.kinds[s?.kind ?? kindOf(v, new Set([key]))].gate,
      keepGold: Math.floor(v.treasury * ASSAULT.termsShare),
      men: s?.square.d ?? v.men,
      canCommand: atTheWalls(me, v) && attackAt(world, v) === l,
    };
  }
  return best;
}

export interface DefenceLayout {
  card: Rect;
  map: Rect; // the plan of the village: three roads, the square, the strong house
  text: { x: number; w: number; y: number }; // title and line, right of the map
  watch: Rect[]; // AUTO and five guards (an alarm)
  arms: Rect[]; // AUTO and three kinds (an alarm)
  command: Rect; // LAN-4: TAKE COMMAND, under the card
  close: Rect; // FIX-2: the X on its corner
  answers: Rect[]; // ACCEPT and FIGHT ON (terms)
}

/** The X takes a press this far outside its box. */
export const CLOSE_PAD = 4;

/** The card stands in the upper middle, under the top bar; the bow of your ship stays in sight. */
export function defenceLayout(width: number, height: number, stage: DefenceView['stage']): DefenceLayout {
  const big = height >= 330;
  const w = Math.min(410, Math.floor(width) - (big ? 150 : 140));
  const h = stage === 'fight' ? 74 : 98;
  const card = { x: Math.round((width - w) / 2), y: big ? 44 : 28, w, h };
  const map = { x: card.x + 4, y: card.y + 4, w: 104, h: h - 8 };
  const x = map.x + map.w + 5;
  const right = card.x + w - 4 - x;
  const s = big ? 20 : 26; // a phone: with its margin (CLOSE_PAD) a finger hits it
  const close = { x: card.x + w - s + 6, y: card.y - 8, w: s, h: s };
  return {
    card,
    map,
    close,
    text: { x, w: right - s + 4, y: card.y + 6 },
    command: { x: Math.round(width / 2 - 110), y: card.y + h + 4, w: 220, h: 28 },
    watch: stage === 'alarm' ? boxes(6, x, card.y + 32, right, 24, 2) : [],
    arms: stage === 'alarm' ? boxes(4, x, card.y + 70, right, 24, 2) : [],
    answers: stage === 'terms' ? boxes(2, x, card.y + 52, right, 38, 4) : [],
  };
}

/** The places of the four numbers on the plan (shares of its width and height): yours, theirs. */
export const PLAN = {
  yours: [{ x: 0.17, y: 0.44 }, { x: 0.5, y: 0.52 }, { x: 0.83, y: 0.44 }, { x: 0.5, y: 0.2 }],
  theirs: [{ x: 0.17, y: 0.8 }, { x: 0.5, y: 0.86 }, { x: 0.83, y: 0.8 }, { x: 0.78, y: 0.2 }],
} as const;
