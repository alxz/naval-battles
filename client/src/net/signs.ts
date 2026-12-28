// MOB-5 (idea 2, taken 26 Dec): three signs for the captains of one side, without a keyboard: HIT HER, HELP, FOLLOW ME. The host passes a sign only to
// living captains of the same team (a rival does not hear it), and not more often than every few seconds. A sign changes nothing in the world. Pure.
import { STEPS_PER_SECOND } from '../sim/time';
import type { World } from '../sim/types';
import { LINE } from './lineWatch';

export const SIGNS = ['hit', 'help', 'follow'] as const;
export type Sign = (typeof SIGNS)[number];

export function isSign(v: unknown): v is Sign {
  return SIGNS.some((s) => s === v);
}

export const SIGN_WORDS: Readonly<Record<Sign, string>> = { hit: 'HIT HER', help: 'HELP', follow: 'FOLLOW ME' };

/** The other living captains on my side. */
export function matesOf(world: World, shipId: number): number[] {
  const me = world.ships.find((s) => s.id === shipId);
  if (!me) return [];
  return (world.captains ?? []).map((c) => c.shipId).filter((id) => id !== shipId && world.ships.some((s) => s.id === id && s.team === me.team));
}

/** Why this sign may not go out now, or null. `lastTick`: when his last one went. */
export function signProblem(world: World, shipId: number, sign: Sign, targetId: number | undefined, lastTick: number): string | null {
  if (world.tick - lastTick < LINE.signGapSeconds * STEPS_PER_SECOND) return 'too soon';
  if (matesOf(world, shipId).length === 0) return 'nobody to see it';
  if (sign !== 'hit') return null;
  const me = world.ships.find((s) => s.id === shipId);
  const target = world.ships.find((s) => s.id === targetId);
  return target && !target.sunk && target.team !== me?.team ? null : 'no enemy to hit';
}

export interface SeenSign {
  from: number; // the ship of the captain who gave it
  name: string;
  sign: Sign;
  targetId?: number;
}

/** The ship a sign points at. */
export function signShip(s: SeenSign): number {
  return s.sign === 'hit' ? (s.targetId ?? s.from) : s.from;
}
