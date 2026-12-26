// VB-2b: the land round a village. Each of its three roads (left, by the gate, right) has a kind of its own, always the same, so a
// captain can learn the coast (data/villageLand.json, found by the name of the village: old saves need nothing).
//   open    all see all: how many come and how many wait
//   bush    nobody sees how many; round 1 the men come out close and are shot at less
//   forest  no road for a crowd: a small party goes by a path, comes a round later and, if nobody saw it, strikes in the back
//   rock    no way at all: one road less for both sides
//   lake    a narrow bank: half as many men abreast
// Pure: numbers in, numbers out.
import landJson from '../data/villageLand.json';
import { clamp } from './math';
import type { LandKind, LandParams, Village, VillageLand } from './types';

export const LAND = landJson.rules as LandParams;
const PLAIN = landJson.plain as VillageLand;
const VILLAGES_LAND = landJson.villages as unknown as Record<string, VillageLand>;

export const landNames = (): string[] => Object.keys(VILLAGES_LAND);

/** The land of this village (a village that is not in the list has the plain one: bushes at both sides). */
export const landOf = (v: { name?: string }): VillageLand => (v.name !== undefined ? VILLAGES_LAND[v.name] : undefined) ?? PLAIN;

/** Cliffs at a side and behind: hard to take, easy to hold. */
export const isFortress = (l: VillageLand): boolean => l.back === 'rock' && l.sides.includes('rock');

/** How many men may go by the path through the forest, of a party of `party`. */
export const trailCap = (party: number, p: LandParams = LAND): number => Math.min(p.trailMax, Math.floor(party * p.trailShare));

/** How many a bot or the bosun sends by the path. */
export const trailParty = (party: number, p: LandParams = LAND): number => Math.min(trailCap(party, p), Math.round(party * p.botShare));

/** The party as the land lets it go: nobody up the cliffs, a small party by the path; the rest go by the gate. */
export function fitMen(sides: readonly LandKind[], men: readonly number[], p: LandParams = LAND): number[] {
  const out = [0, 1, 2].map((i) => Math.max(0, Math.floor(men[i] ?? 0)));
  const cap = trailCap(out.reduce((s, n) => s + n, 0), p);
  for (const i of [0, 2]) {
    const may = sides[i] === 'rock' ? 0 : sides[i] === 'forest' ? cap : Infinity;
    const over = Math.max(0, out[i]! - may);
    out[i]! -= over;
    out[1]! += over;
  }
  return out;
}

/** The shares of a guard on this land: a side of rock needs none, the others take its share. `habit`: a village left to itself also keeps fewer men at the forest. */
export function fitWatch(sides: readonly LandKind[], shares: readonly number[], habit = false, p: LandParams = LAND): number[] {
  const keep = shares.map((x, i) => (sides[i] === 'rock' ? 0 : habit && sides[i] === 'forest' ? x * p.habitForest : x));
  const left = keep.reduce((s, x) => s + x, 0);
  const all = shares.reduce((s, x) => s + x, 0);
  return left > 0 ? keep.map((x) => Math.round((x * all) / left)) : sides.map((k) => (k === 'rock' ? 0 : 1));
}

/** What helps or harms a party that wants to pass unseen. */
export interface Stealth {
  night: boolean;
  fog: number; // 0..1
  alarm: boolean; // a secret deed failed: the village is up
}

/** The chance that the forest party is not seen: night and fog help, a crowd, sentries and an alarm harm. */
export function trailChance(men: number, sentries: number, s: Stealth, p: LandParams = LAND): number {
  const c = p.hidden + (s.night ? p.night : 0) + p.fog * clamp(s.fog, 0, 1) - p.perMan * Math.max(0, men - p.small) - p.sentry * Math.max(0, sentries) - (s.alarm ? p.alarm : 0);
  return clamp(c, p.least, p.most);
}

/** Rounds the party walks: one, and one more when so many of the guard stand at the forest that they felled trees over the path. */
export const trailRounds = (sentries: number, guard: number, p: LandParams = LAND): number => (guard > 0 && sentries / guard >= p.blockShare ? 2 : 1);

/** VB-2c: has the field burnt and not grown again? */
export const isBurnt = (v: Pick<Village, 'burntUntil'>, tick: number): boolean => (v.burntUntil ?? 0) > tick;

/** What it lives by now: a burnt field feeds nobody. */
export const richesNow = (v: Pick<Village, 'name' | 'burntUntil'>, tick: number): VillageLand['riches'] => landOf(v).riches.filter((r) => r !== 'field' || !isBurnt(v, tick));

/** VB-2c: a field that can be set alight: it stands before a gate in the open. */
export const hasField = (v: Pick<Village, 'name' | 'burntUntil'>, tick: number): boolean => landOf(v).sides[1] === 'open' && richesNow(v, tick).includes('field');

/** Gold of a village a minute: each of its riches adds, a fortress has little land to live on. */
export function incomeFactor(v: Pick<Village, 'name' | 'burntUntil'>, tick = 0, p: LandParams = LAND): number {
  const l = landOf(v);
  return 1 + p.richIncome * richesNow(v, tick).length + (isFortress(l) ? p.fortressIncome : 0);
}

/** What the storming party finds in the pens, nets and barns. */
export const richGold = (v: Pick<Village, 'name' | 'burntUntil'>, tick = 0, p: LandParams = LAND): number => richesNow(v, tick).length * p.richGold;
