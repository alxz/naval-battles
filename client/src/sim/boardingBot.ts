/**
 * M4e-2 (D102): the boarding planner. Bots use it, and so does AUTO for the player. It uses the same rules as the player's
 * sliders: it makes a plan from a preset (RUSH / BALANCED / CAREFUL), counters the enemy's last style, and may ask for a ransom.
 */
import { WAVE } from './data';
import { clamp } from './math';
import { nextRandom } from './random';
import { committedMax, counterStyle, fitAttack, fitDefence, ropeRange } from './boarding2';
import type { Preset } from './boarding2';
import type { AttackPlan, DefencePlan, WaveParams, WaveStyle, World } from './types';

const STYLES: WaveStyle[] = ['rush', 'volley', 'hold'];

/** The preset for a side from its strength ratio (own men / enemy men) and morale. */
export function presetFor(ratio: number, morale: number): Preset {
  if (ratio >= 1.6 && morale >= 0.5) return 'rush';
  if (ratio < 0.8 || morale < 0.35) return 'careful';
  return 'balanced';
}

/** The style to play: the counter of the enemy's last style most of the time, else a random one (so it is not a fixed rule). */
export function pickStyle(world: World, lastEnemy: WaveStyle | undefined, preset: Preset): WaveStyle {
  const r = nextRandom(world);
  if (lastEnemy && r < 0.55) return counterStyle(lastEnemy);
  if (!lastEnemy) return preset === 'rush' ? 'rush' : preset === 'careful' ? 'hold' : STYLES[Math.floor(nextRandom(world) * 3)]!;
  return STYLES[Math.floor(nextRandom(world) * 3)]!;
}

/** The preset's attack plan (before fitting): shares of the committed men. */
export function presetAttack(preset: Preset, crew: number, ropeStock: number, items: number, ropesNow: number, thrown: boolean, style: WaveStyle, p: WaveParams = WAVE): AttackPlan {
  const c = committedMax(crew, p);
  const shares = preset === 'rush' ? { b: 0.8, s: 0.1 } : preset === 'careful' ? { b: 0.5, s: 0.3 } : { b: 0.65, s: 0.2 };
  const boarders = Math.floor(c * shares.b);
  const snipers = Math.floor(c * shares.s);
  const r = ropeRange(boarders, ropeStock, p);
  const ropes = thrown ? ropesNow : preset === 'careful' ? Math.round((r.min + r.max) / 2) : r.max;
  const holders = Math.min(ropes, c - boarders - snipers);
  const useItems = items >= 2;
  return fitAttack({ ropes, boarders, snipers, holders, style, grape: useItems, grenades: preset !== 'careful' && items >= 3, armour: preset === 'careful' && useItems, rum: false }, crew, ropeStock, items, ropesNow, thrown, p);
}

/** The preset's defence plan. Everything but a small reserve goes to the lines. */
export function presetDefence(preset: Preset, crew: number, ropes: number, items: number, style: WaveStyle): DefencePlan {
  const n = Math.floor(crew);
  const shares = preset === 'rush' ? { l1: 0.6, l2: 0.15, s: 0.05 } : preset === 'careful' ? { l1: 0.4, l2: 0.3, s: 0.15 } : { l1: 0.5, l2: 0.2, s: 0.1 };
  const cutters = clamp(Math.round(Math.max(1, ropes) * (preset === 'careful' ? 1.5 : 1)), 0, Math.floor(n * 0.2));
  return fitDefence({ line1: Math.round(n * shares.l1), line2: Math.round(n * shares.l2), snipers: Math.round(n * shares.s), cutters, style, nets: items >= 2, grenades: false, armour: preset !== 'rush' && items >= 3, rum: false }, n, items);
}

/** Does a bot attacker ask for a ransom now (the start of a later wave, a roll)? Returns the share to ask, or 0. */
export function botParleyShare(world: World, wave: number, parleys: number, moraleD: number, ratio: number, p: WaveParams = WAVE): number {
  if (wave < p.parleyMinWave || parleys >= p.maxParleys) return 0;
  const chance = p.parleyChance * (moraleD < 0.5 ? 1.5 : 1) * (ratio >= 1 ? 1 : 0.5);
  if (nextRandom(world) >= chance) return 0;
  return p.parleyShares[Math.min(p.parleyShares.length - 1, parleys + (moraleD < 0.4 ? 1 : 0))]!;
}

/**
 * M4e-4: a bot attacker's answer to a ransom the defender offers: take it when the fight looks costly. Poor odds (under
 * offerPoorRatio to 1): half their gold is enough; fair odds (under offerFairRatio): three quarters; strong: only all of it,
 * and only with low morale. Nothing to take (no gold): refuse.
 */
export function botAcceptsOffer(attMen: number, defMen: number, moraleA: number, share: number, gold: number, p: WaveParams = WAVE): 'accept' | 'refuse' {
  if (gold < 1) return 'refuse';
  const ratio = attMen / Math.max(1, defMen);
  if (ratio < p.offerPoorRatio) return share >= 0.5 ? 'accept' : 'refuse';
  if (ratio < p.offerFairRatio) return share >= 0.75 ? 'accept' : 'refuse';
  return share >= 1 && moraleA < 0.5 ? 'accept' : 'refuse';
}

/** A bot (or AUTO) defender's answer to a ransom: accept when it is losing or low on morale and the price is not the whole gold. */
export function botAnswersRansom(defMen: number, attMen: number, moraleD: number, share: number): 'accept' | 'refuse' {
  const losing = defMen * 1.1 < attMen;
  if (moraleD < 0.3) return 'accept';
  return losing && share <= 0.75 ? 'accept' : 'refuse';
}
