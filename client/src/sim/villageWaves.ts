// VIL-4 (11 Dec, your note: "the storm uses the boarding's rock-paper-scissors"): a village storm in waves.
// Pure rules (no Phaser, no world): `resolveStormWave` takes numbers and a roll function; sim/villages.ts applies the result.
//
// One wave = WAVE.exchanges exchanges of the boarding's line fight (`linePower`: men x skill x morale x items x style x roll)
// between the landing party and the garrison. Styles: RUSH beats VOLLEY, VOLLEY beats HOLD, HOLD beats RUSH (x styleWin / x styleLose).
// The garrison's power is x worth (locals 0.5 ... navy 1.2) x defenderBonus (1.15). After a wave:
//   the village falls when the garrison is down to breakShare of its start (the rest run) or gone;
//   the storm fails when the landing party is down to breakShare of the men sent, or gone;
//   otherwise the captain decides: another wave (add men / items, change style), or withdraw. After maxWaves the storm fails.
import { BOARDING, WAVE } from './data';
import { clamp } from './math';
import { linePower, styleBeats, styleFactor, counterStyle } from './boarding2';
import type { BoardingParams, MindWhy, Village, VillageParams, WaveParams, WaveStyle } from './types';

export interface StormWaveInput {
  men: number; // attackers ashore at the start of the wave
  items: number; // boarding items committed
  style: WaveStyle;
  skill: number; // the landing party's battle skill
  vets: number; // veterans among the men ashore: each counts as 1 + vetBonus men and falls like the others
  aMorale: number;
  defenders: number; // the garrison now
  worth: number; // what the defenders are worth (by who holds the village)
  dStyle: WaveStyle;
  dMorale: number;
}

export interface StormWaveResult {
  lostA: number;
  lostD: number;
  menLeft: number; // attackers alive after the wave (whole)
  vetsLeft: number;
  vetsLost: number;
  defendersLeft: number; // garrison alive after the wave (whole)
  aMorale: number;
  dMorale: number;
  styleWinner: 'attacker' | 'defender' | null;
}

/** One wave of the storm. `roll()` is a seeded random number in [0, 1). */
export function resolveStormWave(w: StormWaveInput, roll: () => number, v: VillageParams, p: WaveParams = WAVE, b: BoardingParams = BOARDING): StormWaveResult {
  const rollA = p.rollMin + (p.rollMax - p.rollMin) * roll();
  const rollD = p.rollMin + (p.rollMax - p.rollMin) * roll();
  const sA = styleFactor(w.style, w.dStyle, p);
  const sD = styleFactor(w.dStyle, w.style, p);
  const itemsA = 1 + v.itemBonus * w.items;
  const dK = w.worth * v.defenderBonus;
  let mA = w.men;
  const vets = Math.min(w.vets, w.men);
  let mD = w.defenders;
  for (let i = 0; i < p.exchanges && mA > 0.0001 && mD > 0.0001; i++) {
    const vA = mA > 0 ? vets * (mA / Math.max(w.men, 1e-9)) : 0; // veterans are hit in step with the men
    const powA = linePower(mA + vA * v.vetBonus, w.skill, w.aMorale, itemsA, sA, p, b, 0) * rollA;
    const powD = linePower(mD, v.defenderSkill, w.dMorale, 1, sD, p, b, 0) * rollD * dK;
    const dA = Math.min(mA, b.lossPerPower * powD);
    const dD = Math.min(mD, b.lossPerPower * powA);
    mA -= dA;
    mD -= dD;
  }
  const menLeft = Math.round(mA);
  const defendersLeft = Math.round(mD);
  const lostA = w.men - menLeft;
  const lostD = w.defenders - defendersLeft;
  const vetsLeft = w.men > 0 ? Math.min(menLeft, Math.round((vets * menLeft) / w.men)) : 0;
  const shareA = w.men > 0 ? lostA / w.men : 0;
  const shareD = w.defenders > 0 ? lostD / w.defenders : 0;
  return {
    lostA,
    lostD,
    menLeft,
    vetsLeft,
    vetsLost: Math.round(vets) - vetsLeft,
    defendersLeft,
    aMorale: clamp(w.aMorale + p.moraleGain * (shareD - shareA), 0, 1),
    dMorale: clamp(w.dMorale + p.moraleGain * (shareA - shareD), 0, 1),
    styleWinner: styleBeats(w.style, w.dStyle) ? 'attacker' : styleBeats(w.dStyle, w.style) ? 'defender' : null,
  };
}

/** How a wave ended: the village fell, the storm failed, or it goes on. */
export function stormEnd(menLeft: number, defendersLeft: number, sent: number, defStart: number, wave: number, p: WaveParams = WAVE): 'won' | 'lost' | 'next' {
  if (defendersLeft <= 0 || defendersLeft <= p.breakShare * defStart) return menLeft > 0 ? 'won' : 'lost';
  if (menLeft <= 0 || menLeft <= p.breakShare * sent) return 'lost';
  return wave >= p.maxWaves ? 'lost' : 'next';
}

const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];

/** The style a village's garrison likes (the same all game for one village): by its id. */
export function habitStyle(v: Pick<Village, 'id'>): WaveStyle {
  return STYLES[((v.id * 2654435761) >>> 0) % 3] ?? 'hold';
}

/**
 * The garrison's style for this wave (draws two or three random numbers): its habit `habitShare` of the time; else it answers your last
 * style with the style that beats it (`counterShare` by who holds the village; not in the first wave); else a style at random.
 */
export function defenderChoice(v: Village, last: WaveStyle | undefined, counter: number, roll: () => number, p: VillageParams): { style: WaveStyle; why: MindWhy } {
  const a = roll();
  const b = roll();
  if (a < p.habitShare) return { style: habitStyle(v), why: 'habit' };
  if (last && b < counter) return { style: counterStyle(last), why: 'counter' };
  return { style: STYLES[Math.min(2, Math.floor(roll() * 3))] ?? 'hold', why: 'guess' };
}

export const defenderStyle = (...args: Parameters<typeof defenderChoice>): WaveStyle => defenderChoice(...args).style;

/** The share of the defenders' counter chance by who holds the village. */
export function counterOf(v: Village, captainKeys: ReadonlySet<string>, p: VillageParams): number {
  if (v.owner === 'locals') return p.counterShare.locals;
  if (captainKeys.has(v.owner) || v.owner.startsWith('renegade:')) return p.counterShare.held;
  if (v.owner === 'pirates') return p.counterShare.pirates;
  return p.counterShare.navy;
}
