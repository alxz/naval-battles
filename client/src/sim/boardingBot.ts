/**
 * M4e-2 (D102): the boarding planner. Bots use it, and so does AUTO for the player. It uses the same rules as the player's
 * sliders: it makes a plan from a preset (RUSH / BALANCED / CAREFUL), counters the enemy's last style, and may ask for a ransom.
 */
import { BOARD_CRIES, WAVE } from './data';
import { clamp } from './math';
import { nextRandom } from './random';
import { committedMax, counterStyle, fitAttack, fitDefence, ropeRange } from './boarding2';
import type { Preset } from './boarding2';
import type { AttackAim, AttackPlan, AttackPost, BoardCry, CrewKind, DefenceAim, DefencePlan, DefencePost, MindWhy, WaveParams, WaveStyle, World } from './types';

const STYLES: WaveStyle[] = ['rush', 'volley', 'hold'];

/** The preset for a side from its strength ratio (own men / enemy men) and morale. */
export function presetFor(ratio: number, morale: number): Preset {
  if (ratio >= 1.6 && morale >= 0.5) return 'rush';
  if (ratio < 0.8 || morale < 0.35) return 'careful';
  return 'balanced';
}

/** The style to play: the counter of the enemy's last style most of the time, else a random one (so it is not a fixed rule). */
export function pickChoice(world: World, lastEnemy: WaveStyle | undefined, preset: Preset): { style: WaveStyle; why: MindWhy } {
  const r = nextRandom(world);
  if (lastEnemy && r < 0.55) return { style: counterStyle(lastEnemy), why: 'counter' };
  // BS-1a: at the first wave the strong like RUSH and the weak HOLD, but not always: else nobody would need to hear the cry.
  if (!lastEnemy && preset !== 'balanced' && r < 0.4) return { style: preset === 'rush' ? 'rush' : 'hold', why: 'strength' };
  return { style: STYLES[Math.floor(nextRandom(world) * 3)]!, why: 'guess' };
}

export const pickStyle = (world: World, lastEnemy: WaveStyle | undefined, preset: Preset): WaveStyle => pickChoice(world, lastEnemy, preset).style;

/** The preset's attack plan (before fitting): shares of the committed men. */
export function presetAttack(preset: Preset, crew: number, ropeStock: number, items: number, ropesNow: number, thrown: boolean, style: WaveStyle, p: WaveParams = WAVE, nests = Infinity): AttackPlan {
  const c = committedMax(crew, p);
  const shares = preset === 'rush' ? { b: 0.8, s: 0.1 } : preset === 'careful' ? { b: 0.5, s: 0.3 } : { b: 0.65, s: 0.2 };
  const snipers = Math.min(nests, Math.floor(c * shares.s));
  const boarders = Math.floor(c * shares.b) + Math.floor(c * shares.s) - snipers; // BS-1a: who finds no place in the tops goes over the side
  const r = ropeRange(boarders, ropeStock, p);
  const ropes = thrown ? ropesNow : preset === 'careful' ? Math.round((r.min + r.max) / 2) : r.max;
  const holders = Math.min(ropes, c - boarders - snipers);
  const useItems = items >= 2;
  return fitAttack({ ropes, boarders, snipers, holders, style, grape: useItems, grenades: preset !== 'careful' && items >= 3, armour: preset === 'careful' && useItems, rum: false }, crew, ropeStock, items, ropesNow, thrown, p, nests);
}

/** The preset's defence plan. Everything but a small reserve goes to the lines. */
export function presetDefence(preset: Preset, crew: number, ropes: number, items: number, style: WaveStyle, nests = Infinity): DefencePlan {
  const n = Math.floor(crew);
  const shares = preset === 'rush' ? { l1: 0.6, l2: 0.15, s: 0.05 } : preset === 'careful' ? { l1: 0.4, l2: 0.3, s: 0.15 } : { l1: 0.5, l2: 0.2, s: 0.1 };
  const cutters = clamp(Math.round(Math.max(1, ropes) * (preset === 'careful' ? 1.5 : 1)), 0, Math.floor(n * 0.2));
  const tops = Math.round(n * shares.s);
  const snipers = Math.min(nests, tops);
  return fitDefence({ line1: Math.round(n * shares.l1) + tops - snipers, line2: Math.round(n * shares.l2), snipers, cutters, style, nets: items >= 2, grenades: false, armour: preset !== 'rush' && items >= 3, rum: false }, n, items, nests);
}

/**
 * BS-1a: a captain cries before a wave. The cry names the style his side will fight with, as often as `truth` says; else one of
 * the two others. The line (which words) is another draw. `sure`: his last officer is down, the crew is in disorder, no lies.
 */
export function makeCry(world: World, style: WaveStyle, kind: CrewKind, sure: boolean, p: WaveParams = WAVE): BoardCry {
  const honest = nextRandom(world) < p.cryTruth[kind];
  const pick = nextRandom(world);
  const others = STYLES.filter((s) => s !== style);
  const said = honest || sure ? style : others[pick < 0.5 ? 0 : 1]!;
  return { style: said, line: Math.floor(nextRandom(world) * BOARD_CRIES[said].length) };
}

/** BS-1a: the plan of a post: most of the men over the side, to the ropes, or to the mast tops. Fitted to what is aboard. */
export function postAttack(post: AttackPost, crew: number, ropeStock: number, items: number, ropesNow: number, thrown: boolean, nests: number, style: WaveStyle, aim: AttackAim = 'cutters', p: WaveParams = WAVE): AttackPlan {
  const c = committedMax(crew, p);
  const snipers = Math.min(post === 'masts' ? nests : p.nestMin, nests, Math.floor(c / 3));
  const range = ropeRange(c - snipers, ropeStock, p);
  // Over the side: the ropes the boarders need and a few to spare; to the ropes: every rope the men can throw, held fast.
  const ropes = thrown ? ropesNow : post === 'guard' ? range.max : Math.min(range.max, Math.ceil((c - snipers) / p.menPerRope) + p.ropesSpare);
  const holders = Math.min(Math.round(ropes * p.postAttack[post].holders), Math.floor((c - snipers) / 3));
  const useItems = items >= 2;
  return fitAttack({ ropes, boarders: c - snipers - holders, snipers, holders, style, grape: useItems, grenades: items >= 3, armour: false, rum: false, aim }, crew, ropeStock, items, ropesNow, thrown, p, nests);
}

/** BS-1a: the defence of a post: to the rail with pikes, to the axes, or to the mast tops. Men in no line are the reserve. */
export function postDefence(post: DefencePost, crew: number, ropesNow: number, thrown: boolean, items: number, nests: number, style: WaveStyle, aim: DefenceAim = 'boarders', p: WaveParams = WAVE): DefencePlan {
  const n = Math.floor(crew);
  const s = p.postDefence[post];
  const snipers = Math.min(post === 'masts' ? nests : p.nestMin, nests, Math.floor(n / 4));
  const cutters = Math.min(Math.round(n * s.cutters), 2 * (thrown ? ropesNow : p.ropesGuess));
  return fitDefence({ line1: Math.round(n * s.line1), line2: Math.round(n * s.line2), snipers, cutters, style, nets: items >= 2, grenades: false, armour: items >= 3, rum: false, aim }, n, items, nests);
}

/**
 * BS-1a: where a bot (or the bosun) sends the men. Attack: many ropes were cut in the last wave: guard them or shoot the cutters;
 * else over the side. A roll keeps it from being a fixed rule.
 */
export function bosunAttackPost(world: World, cutShare: number): AttackPost {
  const r = nextRandom(world);
  if (cutShare >= 0.3) return r < 0.45 ? 'masts' : r < 0.8 ? 'guard' : 'board';
  return r < 0.65 ? 'board' : r < 0.85 ? 'masts' : 'guard';
}

/** ... Defence: outnumbered (own men / theirs under 0.85) or shaken: cut loose, unless the last wave cut hardly a rope (cutShare; null: no wave yet); else mostly pikes. */
export function bosunDefencePost(world: World, ratio: number, morale: number, cutShare: number | null = null): DefencePost {
  const r = nextRandom(world);
  if (cutShare !== null && cutShare < 0.25) return r < 0.6 ? 'pikes' : r < 0.85 ? 'masts' : 'cut';
  if (ratio < 0.85 || morale < 0.4) return r < 0.6 ? 'cut' : r < 0.9 ? 'pikes' : 'masts';
  return r < 0.65 ? 'pikes' : r < 0.85 ? 'cut' : 'masts';
}

/** Does a bot attacker ask for a ransom now (the start of a later wave, a roll)? Returns the share to ask, or 0. */
export function botParleyShare(world: World, wave: number, parleys: number, moraleD: number, ratio: number, p: WaveParams = WAVE): number {
  if (wave < p.parleyMinWave || parleys >= p.maxParleys) return 0;
  const chance = p.parleyChance * (moraleD < 0.5 ? 1.5 : 1) * (ratio >= 1 ? 1 : 0.5);
  if (nextRandom(world) >= chance) return 0;
  return p.parleyShares[Math.min(p.parleyShares.length - 1, parleys + (moraleD < 0.4 ? 1 : 0))]!;
}

/** BS-1a: the share of the gold a bot attacker wants to let the ship go: half when the odds are poor, three quarters when fair, all when strong and shaken; null: nothing will do. */
export function ransomWanted(attMen: number, defMen: number, moraleA: number, p: WaveParams = WAVE): number | null {
  const ratio = attMen / Math.max(1, defMen);
  if (ratio < p.offerPoorRatio) return 0.5;
  if (ratio < p.offerFairRatio) return 0.75;
  return moraleA < 0.5 ? 1 : null;
}

/**
 * M4e-4, BS-1a: a bot attacker's answer to a ransom the defender offers. Enough: accept. One step (a quarter of the gold) too
 * little: he names his own sum. Less, or under offerMinGold: refuse.
 */
export function botAnswersOffer(attMen: number, defMen: number, moraleA: number, share: number, gold: number, p: WaveParams = WAVE): { answer: 'accept' | 'refuse' } | { answer: 'counter'; share: number } {
  const want = ransomWanted(attMen, defMen, moraleA, p);
  if (want === null) return { answer: 'refuse' };
  if (share >= want - 1e-9) return { answer: Math.round(gold * share) >= p.offerMinGold ? 'accept' : 'refuse' };
  if (share >= want - 0.25 - 1e-9 && Math.round(gold * want) >= p.offerMinGold) return { answer: 'counter', share: want };
  return { answer: 'refuse' };
}

/** A bot (or AUTO) defender's answer to a ransom: accept when it is losing or low on morale and the price is not the whole gold. */
export function botAnswersRansom(defMen: number, attMen: number, moraleD: number, share: number): 'accept' | 'refuse' {
  const losing = defMen * 1.1 < attMen;
  if (moraleD < 0.3) return 'accept';
  return losing && share <= 0.75 ? 'accept' : 'refuse';
}
