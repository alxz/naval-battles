// VIL-4: how the garrison of a village chooses its style (the rock-paper-scissors of the boarding). sim/villageAssault.ts asks it every round.
// AU2-1a: the old storm of one crowd in waves is gone (VB-1a put the battle on three roads in its place).
import { counterStyle } from './boarding2';
import type { MindWhy, Village, VillageParams, WaveStyle } from './types';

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

/** The share of the defenders' counter chance by who holds the village. */
export function counterOf(v: Village, captainKeys: ReadonlySet<string>, p: VillageParams): number {
  if (v.owner === 'locals') return p.counterShare.locals;
  if (captainKeys.has(v.owner) || v.owner.startsWith('renegade:')) return p.counterShare.held;
  if (v.owner === 'pirates') return p.counterShare.pirates;
  return p.counterShare.navy;
}
