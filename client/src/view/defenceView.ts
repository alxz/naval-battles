// VB-1d: your village is attacked while you sail: the small card over the sea. Pure (scenes/DefenceCard.ts draws it).
import { ASSAULT, attackersAshore, defendersLeft } from '../sim/assault';
import type { WatchKind, World } from '../sim/types';
import { sideKey } from '../sim/villages';
import type { Rect } from './boardingLayout';
import { boxes } from './boardLayout';

export const WATCH_ORDER: readonly WatchKind[] = ['even', 'gate', 'sides', 'left', 'right'];
export const WATCH_WORDS: Record<WatchKind, string> = { even: 'EVEN', gate: 'GATE', sides: 'SIDES', left: 'LEFT', right: 'RIGHT' };

export interface DefenceView {
  villageId: number;
  attackerId: number;
  stage: 'alarm' | 'fight' | 'terms';
  name: string;
  line: string; // what happens, one line
  secondsLeft: number; // to answer the terms (0: no clock)
  watch: WatchKind | null; // null: the village's own habit
  keepGold: number; // with the terms accepted
  men: number; // your men in the strong house
}

/** The most urgent attack on a village of your side by somebody else: terms first, then an alarm, then a fight. */
export function defenceView(world: World, myId: number): DefenceView | null {
  const me = world.ships.find((s) => s.id === myId);
  if (!me || me.sunk) return null;
  const key = sideKey(world, me);
  let best: DefenceView | null = null;
  const rank = { terms: 3, alarm: 2, fight: 1 };
  for (const l of world.landings ?? []) {
    const v = world.villages?.find((x) => x.id === l.villageId);
    const foe = world.ships.find((s) => s.id === l.shipId);
    if (!v || !foe || v.owner !== key || foe.id === myId || sideKey(world, foe) === key) continue;
    const s = l.assault;
    const stage = s?.asked ? 'terms' : s ? 'fight' : 'alarm';
    if (best && rank[best.stage] >= rank[stage]) continue;
    const place = s?.phase === 'citadel' ? 'LAST STAND' : s?.phase === 'square' ? 'ON THE SQUARE' : 'AT THE BARRICADES';
    best = {
      villageId: v.id,
      attackerId: foe.id,
      stage,
      name: v.name.toUpperCase(),
      line: s ? (s.asked ? `${s.square.d} OF YOUR MEN IN THE STRONG HOUSE, ${s.square.a} AROUND IT` : `${place}: YOURS ${defendersLeft(s)}, THEIRS ${attackersAshore(s)}`) : `${foe.shipClass.toUpperCase()} ${foe.id} PUTS MEN ASHORE. GUARD: ${v.men} MEN`,
      secondsLeft: s?.asked ? Math.max(0, Math.ceil((s.asked.untilTick - world.tick) / 30)) : 0,
      watch: v.watch ?? null,
      keepGold: Math.floor(v.treasury * ASSAULT.termsShare),
      men: s?.square.d ?? v.men,
    };
  }
  return best;
}

export interface DefenceLayout {
  card: Rect;
  buttons: Rect[]; // five guards, or ACCEPT and FIGHT ON, or none
}

/** The card stands in the upper middle, under the top bar; the bow of your ship stays in sight. */
export function defenceLayout(width: number, height: number, stage: DefenceView['stage']): DefenceLayout {
  const w = Math.min(330, Math.floor(width) - 150);
  const h = stage === 'fight' ? 32 : 62;
  const card = { x: Math.round((width - w) / 2), y: height >= 330 ? 44 : 30, w, h };
  const n = stage === 'alarm' ? 5 : stage === 'terms' ? 2 : 0;
  return { card, buttons: n === 0 ? [] : boxes(n, card.x + 5, card.y + h - 30, w - 10, 25, 4) };
}
