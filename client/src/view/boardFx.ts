// BS-1c: what a wave of a boarding looks and sounds like, as numbers: the moments of a wave, which sounds there are, how many
// of them at once, the flames, the fin of a shark. Pure (no Phaser), so it can be tested. Only the look: never the rules.
import type { WaveStyle } from '../sim/types';

/** The moments of a wave, seconds (a wave lasts waveSeconds of data/boardScreen.json). */
export const WAVE_T = { throwEnd: 0.6, fire: 0.5, close: 1.1, grenadeThrow: 0.85, grenade: 1.35, jump: 1.7, over: 2.2, fightEnd: 3.7, back: 4.2, open: 4.8 } as const;

/** The sounds of the boarding screen made by tools/make_battle_sounds.py. */
export const BATTLE_SOUNDS = [
  'bs-hook', 'bs-chop', 'bs-snap', 'bs-grenade', 'bs-fire', 'bs-agh-1', 'bs-agh-2', 'bs-agh-3', 'bs-agh-4',
  'bs-cry-rush-0', 'bs-cry-rush-1', 'bs-cry-rush-2', 'bs-cry-volley-0', 'bs-cry-volley-1', 'bs-cry-volley-2', 'bs-cry-hold-0', 'bs-cry-hold-1', 'bs-cry-hold-2',
] as const;
export type BattleSound = (typeof BATTLE_SOUNDS)[number];

/** The horn and the words of a cry. The sound follows the words shouted, not the style really fought, so it lies with them. */
export function crySound(style: WaveStyle, line: number): BattleSound | undefined {
  return BATTLE_SOUNDS.find((k) => k === `bs-cry-${style}-${line}`);
}

/** How long one sound holds its place among those heard at once, seconds. */
export function soundSeconds(key: string): number {
  if (key.startsWith('bs-cry')) return 3;
  if (key === 'bs-fire') return 2.6;
  if (key === 'roar' || key === 'bs-grenade' || key === 'cannon') return 1.6;
  if (key === 'steel') return 1;
  return 0.6;
}

/** Cries of captains and of the hurt, and a grenade, are always heard. */
export const soundFirst = (key: string): boolean => key.startsWith('bs-cry') || key.startsWith('bs-agh') || key === 'bs-grenade';

/**
 * No more than `max` sounds at once, or a volley becomes mere noise. `ends` are the end times of the sounds now heard.
 * Returns the new list when this one may start, null when it must stay silent.
 */
export function soundSlot(ends: readonly number[], now: number, length: number, max: number, first: boolean): number[] | null {
  const heard = ends.filter((e) => e > now);
  if (!first && heard.length >= max) return null;
  return [...heard, now + length];
}

export interface Scream {
  at: number; // seconds in the wave
  side: 'a' | 'd';
  key: BattleSound;
}

/** At most `max` cries of the hurt a wave, one after another through the fight, four voices in turn. */
export function screams(lostA: number, lostD: number, seed: number, max = 3): Scream[] {
  const n = Math.min(max, Math.max(0, lostA) + Math.max(0, lostD));
  let a = Math.max(0, lostA);
  let d = Math.max(0, lostD);
  const from = WAVE_T.over + 0.2;
  const step = (WAVE_T.fightEnd - from - 0.2) / Math.max(1, n);
  return Array.from({ length: n }, (_, i) => {
    const side: 'a' | 'd' = (i % 2 === 0 ? d >= a : d > a) ? 'd' : 'a';
    if (side === 'a') a--;
    else d--;
    return { at: from + step * i, side, key: `bs-agh-${(((seed % 4) + 4 + i) % 4) + 1}` as BattleSound };
  });
}

export interface Flame {
  dx: number; // pixels from the middle of the fire
  dy: number;
  h: number; // height, pixels
}

/**
 * The little fire a grenade leaves: tongues that flicker, grow in half a second and die down as the wave ends.
 * `age` seconds since the burst, `left` seconds until the wave ends, k = size of the pictures.
 */
export function flames(age: number, left: number, k: number): Flame[] {
  const grown = Math.min(1, Math.max(0, age / 0.5), Math.max(0, left / 0.8));
  if (grown <= 0) return [];
  const places: readonly (readonly [number, number, number])[] = [[-9, 1, 10], [-3, -2, 14], [4, 2, 12], [9, -1, 9], [0, 3, 8]];
  return places.map(([dx, dy, h], i) => ({
    dx: Math.round(dx * k),
    dy: Math.round(dy * k),
    h: Math.max(1, Math.round(h * k * grown * (0.75 + 0.25 * Math.sin(age * (11 + i * 3) + i * 2)))),
  }));
}

export const SHARK_SECONDS = 5;

/**
 * A fin circling where a man fell: an ellipse of rx x ry pixels. `show` 0..1: it comes up, swims, goes down again;
 * `dir` is the way it swims (+1 to the right), for drawing its wake behind it.
 */
export function sharkAt(age: number, phase: number, rx: number, ry: number): { x: number; y: number; show: number; dir: 1 | -1 } {
  const angle = phase + age * 1.9;
  const show = Math.max(0, Math.min(1, age / 0.5, (SHARK_SECONDS - age) / 0.7));
  return { x: Math.cos(angle) * rx, y: Math.sin(angle) * ry, show, dir: -Math.sin(angle) >= 0 ? 1 : -1 };
}

/** A thrown thing: from one point to another along an arch `up` pixels high, u 0..1. */
export function arcAt(from: { x: number; y: number }, to: { x: number; y: number }, u: number, up: number): { x: number; y: number } {
  const v = Math.min(1, Math.max(0, u));
  return { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v - Math.sin(Math.PI * v) * up };
}
