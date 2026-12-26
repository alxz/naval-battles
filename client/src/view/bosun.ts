// VB-2a: the quick storm. The bosun leads it for a captain who does not want to plan: he splits the men, gives them what is in the store,
// answers the shouts and calls the boats back when it goes badly. AI-1: he thinks with the brain the bots have (sim/assaultBrain.ts), of
// the steady sort, and with no more than the captain's screen shows (AssaultView.belief). His orders are the captain's own commands, so
// a LAN game sees no difference. The same sight gives the same answer: nothing jumps on the screen. Pure: no Phaser.
import { ASSAULT } from '../sim/assault';
import { orderRound, planStorm, type Belief, type Choice, type RoundOrder } from '../sim/assaultBrain';
import { hashUnit } from '../sim/renegade';
import type { MindWhy } from '../sim/types';

/** The screen asks at every picture: he thinks once for each sight. */
function once<T>(think: (b: Belief, seed: number) => T): (b: Belief) => T {
  let key = '';
  let kept: T | undefined;
  return (b) => {
    const k = JSON.stringify(b);
    if (kept === undefined || k !== key) {
      // The luck in his head depends on the place and the round only: a little more fog does not turn his plan over.
      kept = think(b, Math.floor(hashUnit(b.men * 64 + b.can, b.fight?.round ?? 99, (b.fight?.lostA ?? 0) + b.sides.join().length) * 0x7fffffff));
      key = k;
    }
    return kept;
  };
}

const planned = once<Choice>((b, seed) => planStorm(b, 'steady', seed));
const ordered = once<RoundOrder>((b, seed) => orderRound(b, 'steady', seed));

/** His plan: who goes where with what, and the chance he sees. */
export const bosunPlan = (v: { belief: Belief }): Choice => planned(v.belief);

/** How many he takes. */
export const bosunParty = (v: { belief: Belief }): number => bosunPlan(v).men.reduce((s, n) => s + n, 0);

/** The odds in one word, before it begins: the share of the storms he won in his head. */
export function bosunOdds(v: { belief: Belief }): 'GOOD' | 'EVEN' | 'BAD' {
  const { win } = bosunPlan(v);
  return win >= ASSAULT.bosun.good ? 'GOOD' : win >= ASSAULT.bosun.even ? 'EVEN' : 'BAD';
}

/** The coming round: a style, or back to the boats when it looks lost. */
export const bosunOrder = (v: { belief: Belief }): RoundOrder => ordered(v.belief);

/** His plan in a few words for the captain. */
const PLAN_WORDS: Partial<Record<MindWhy, string>> = {
  small: 'ALL BY THE GATE',
  gate: 'ALL BY THE GATE',
  even: 'ON ALL ROADS',
  sides: 'ROUND BY THE SIDES',
  left: 'MOST BY THE LEFT',
  right: 'MOST BY THE RIGHT',
  weak: 'WHERE THE WATCH IS THIN',
  path: 'A PARTY THROUGH THE FOREST',
};
export function bosunSays(v: { belief: Belief }): string {
  const { men, why } = bosunPlan(v);
  const roads = [0, 1, 2].filter((i) => men[i]! > 0);
  // (Where a cliff or a forest shuts a side, "by the sides" may be one road only.)
  return `BOSUN: ${roads.length === 1 ? `ALL BY THE ${['LEFT', 'GATE', 'RIGHT'][roads[0]!]!}` : (PLAN_WORDS[why] ?? 'FORWARD')}`;
}
