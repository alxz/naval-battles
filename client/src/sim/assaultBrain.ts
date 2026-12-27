// AI-1: one brain for everybody who is not a person: the bots that storm a village, the bosun of the quick storm and the elder on
// the wall. It lists the plans there are, fights each of them some dozen times IN ITS HEAD with the real rules (sim/assault.ts), gives
// every plan a score (the chance to win, the men it costs, a taste of its own) and picks one of the best.
//
// It does not cheat: it gets a Belief (sim/villageBelief.ts), that is what a captain sees on his screen. What it does not know it
// imagines anew for each battle in its head: where the hidden men stand, which style comes, how the dice fall.
// Pure: numbers and a random state in, a plan out. The world and its random numbers are not touched.
import { ASSAULT, mayBlock, ambushRoad, attackersAshore, assaultRound, newRoad, setStage, splitMen, type AssaultEnd, type AssaultSetting } from './assault';
import { counterStyle, styleBeats } from './boarding2';
import { nextRandom } from './random';
import { fitMen, fitWatch, trailParty, trailRounds, type Stealth } from './villageLand';
import type { ArmsKind, Assault, AssaultKind, AssaultMeans, AssaultParams, CitadelChoice, LandKind, Mind, MindPlan, MindWhy, Nature, ReliefForce, SmokeWay, VillageTrick, WatchKind, WaveStyle } from './types';

const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];

/** What one side knows and guesses of the fight. */
export interface Belief {
  kind: AssaultKind;
  sides: LandKind[];
  men: number; // the garrison: a guess
  error: number; // ... and how far off it may be (a share)
  seen: (number | null)[]; // the guard on the three roads; null: hidden
  worth: number; // of a defender, by the flag and the look of the place
  skillA: number;
  skillD: number;
  surprise: boolean;
  gateOpen: boolean;
  stealth: Stealth;
  guns: number; // each takes a man at the landing
  items: number;
  can: number; // men who may land
  spirit: number; // 0..~110 of the attackers
  cry: WaveStyle | null; // their shout for the coming round
  fireAt: number; // VB-2c: the road lit by a bonfire (-1: none)
  smoke: SmokeWay | null; // VB-2c: where the smoke of the field would go (null: nothing to burn)
  broadside?: number; // VB-2d: 0..1: what the guns of the ship are worth here (0: she cannot fire)
  canGrape?: boolean; // VB-2d: the elder may turn a gun to the gate
  gateGun?: boolean; // VB-2d: a gun of the village points at the gate
  dSpirit?: number; // VB-2e: their courage when it is not the usual one (a siege has worn them down)
  relief?: ReliefForce | null; // VB-2e: who will run to help
  trap?: boolean; // VB-2c: an ambush may wait in the bushes
  insider?: boolean; // VB-2f: a man of his is in the village ...
  whisper?: WaveStyle | null; // ... and this is what he whispered for the coming round
  revolt?: boolean; // VB-2f: the villagers will rise
  fight?: Assault; // the battle as the attacker sees it (no secret of the defenders in it)
}

export interface Rng {
  rngState: number;
}

export interface Plan {
  men: number[];
  means: AssaultMeans[];
  why: MindWhy;
  torches?: boolean; // VB-2c
  burn?: boolean;
  salvo?: boolean; // VB-2d
}

export interface Forecast {
  win: number; // 0..1
  loss: number; // 0..1 of the men sent
}

export interface Choice extends Plan, Forecast {
  score: number;
  plans: MindPlan[];
}

const sum = (a: readonly number[]): number => a.reduce((n, x) => n + x, 0);

/** The guard as it may stand: the men in sight as seen, the others by one of the habits villages have. */
export function imagineGuard(b: Pick<Belief, 'sides' | 'men' | 'error' | 'seen'>, rng: Rng, p: AssaultParams = ASSAULT): number[] {
  const all = Math.max(1, Math.round(b.men * (1 + b.error * (2 * nextRandom(rng) - 1))));
  const habit = fitWatch(b.sides, p.splits[Math.floor(nextRandom(rng) * p.splits.length)] ?? [30, 40, 30], true);
  const known = sum(b.seen.map((n) => n ?? 0));
  const shares = habit.map((x, i) => (b.seen[i] === null ? x : 0));
  if (sum(shares) <= 0) return known > 0 ? splitMen(all, b.seen.map((n) => n ?? 0)) : splitMen(all, habit);
  const rest = splitMen(Math.max(0, all - known), shares);
  return b.seen.map((n, i) => n ?? rest[i]!);
}

/** How likely their shout is true: a little less when the attacker has just believed one. */
export const cryTruth = (kind: AssaultKind, believed: boolean | undefined, p: AssaultParams = ASSAULT): number => p.kinds[kind].cryTruth - (believed ? p.lieShift : 0);

/** How likely each of their styles is, by the shout of their captain and the whisper of a man inside (VB-2f): two witnesses, weighed together. */
export function styleOdds(kind: AssaultKind, cry: WaveStyle | null, believed: boolean | undefined, whisper: WaveStyle | null = null, p: AssaultParams = ASSAULT): Record<WaveStyle, number> {
  const truth = cryTruth(kind, believed, p);
  const says = (told: WaveStyle | null, t: number, s: WaveStyle): number => (told === null ? 1 / 3 : s === told ? t : (1 - t) / 2);
  const w = (s: WaveStyle): number => says(cry, truth, s) * (whisper === null ? 1 : says(whisper, p.spies.truth, s));
  const all = whisper === null ? 1 : w('rush') + w('volley') + w('hold');
  return { rush: w('rush') / all, volley: w('volley') / all, hold: w('hold') / all };
}

/** The style that promises most against this shout: for each style of theirs its chance x (I beat it +1, it beats me -1), my nature and a whim. */
export function pickStyle(kind: AssaultKind, cry: WaveStyle | null, believed: boolean | undefined, nature: Nature, roll: () => number, p: AssaultParams = ASSAULT, wary = false, whisper: WaveStyle | null = null): { style: WaveStyle; why: MindWhy } {
  const n = p.brain.natures[nature];
  const odds = styleOdds(kind, cry, believed, whisper, p);
  let best: WaveStyle = 'rush';
  let top = -Infinity;
  for (const s of STYLES) {
    let score = n[s] + n.whim * (2 * roll() - 1);
    for (const o of STYLES) score += odds[o] * (styleBeats(s, o) ? 1 : styleBeats(o, s) ? -1 : 0);
    if (s === 'rush' && p.kinds[kind].pikes) score -= p.brain.pikes;
    if (wary) score += s === 'hold' ? p.ambush.wary : s === 'rush' ? -p.ambush.wary : 0; // VB-2c: an ambush may wait
    if (score > top) {
      top = score;
      best = s;
    }
  }
  return { style: best, why: whisper !== null && best === counterStyle(whisper) ? 'whisper' : cry !== null && best === counterStyle(cry) ? 'cry' : 'guess' };
}

const settingOf = (b: Belief): AssaultSetting => ({ worth: b.worth, skillA: b.skillA, skillD: b.skillD, surprise: b.surprise, gateOpen: b.gateOpen, stealth: b.stealth });

/** A battle in the head begins: the same landing as in sim/villageAssault.ts. */
function begin(b: Belief, plan: Pick<Plan, 'men' | 'means' | 'torches' | 'burn' | 'salvo'>, guard: readonly number[], p: AssaultParams, trick: VillageTrick): Assault {
  const men = fitMen(b.sides, plan.men);
  const sent = sum(men);
  for (let i = 0, g = b.guns; g > 0 && men.some((n) => n > 0); i = (i + 1) % 3) {
    if (men[i]! <= 0) continue;
    men[i]!--;
    g--;
  }
  const path = [0, 2].find((i) => b.sides[i] === 'forest' && men[i]! > 0);
  const all = sum(guard);
  const s: Assault = {
    kind: b.kind, phase: 'roads', round: 0,
    roads: [0, 1, 2].map((i) => newRoad(i === path ? 0 : men[i]!, guard[i]!, plan.means[i])),
    square: { a: 0, d: 0 }, coming: [], sides: b.sides,
    ...(path !== undefined ? { trail: { men: men[path]!, road: path, rounds: trailRounds(guard[path]!, all) } } : {}),
    sent, defStart: all, aSpirit: b.spirit, dSpirit: b.dSpirit ?? p.kinds[b.kind].spirit + (b.stealth.alarm ? p.alarmSpirit : 0),
    cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: sent - sum(men), lostD: 0,
  };
  const burn = b.smoke && (plan.burn || trick === 'burn') ? { smoke: b.smoke, by: plan.burn ? ('a' as const) : ('d' as const) } : undefined;
  setStage(s, { revolt: !!b.revolt, night: b.stealth.night, torches: !!plan.torches, fireAt: b.fireAt, ...(burn ? { burn } : {}), ...(trick === 'ambush' ? { ambushAt: ambushRoad(b.sides, guard, p) } : {}), salvo: plan.salvo ? (b.broadside ?? 0) : 0, grape: !!b.gateGun || trick === 'grape', relief: b.relief ?? null, unseen: b.surprise }, p);
  return s;
}

/** The battle that goes on, with the guard as it may stand now. */
function goOn(b: Belief, fight: Assault, rng: Rng, p: AssaultParams): Assault {
  const s: Assault = structuredClone(fight);
  if (s.phase !== 'roads') {
    s.square.d = Math.max(1, Math.round(b.men * (1 + b.error * (2 * nextRandom(rng) - 1))));
    s.defStart = Math.max(s.defStart, s.square.d);
    return s;
  }
  const guard = imagineGuard(b, rng, p);
  const now = Math.max(1, sum(guard));
  s.roads.forEach((r, i) => {
    r.d = guard[i]!;
    r.dStart = Math.round(guard[i]! * (1 + s.lostD / now)); // the fallen are counted by both sides
  });
  s.defStart = now + s.lostD;
  return s;
}

/** VB-2c: men go through the bushes in the first round. */
export const waryOf = (s: Pick<Assault, 'round' | 'sides' | 'roads'>): boolean => s.round === 0 && s.roads.some((r, i) => r.a > 0 && s.sides?.[i] === 'bush');

/** One of the two other styles. */
const liar = (s: WaveStyle, roll: () => number): WaveStyle => STYLES.filter((x) => x !== s)[roll() < 0.5 ? 0 : 1]!;

/** Fight it to the end in the head. */
function play(s: Assault, set: AssaultSetting, cry: WaveStyle | null, nature: Nature, roll: () => number, p: AssaultParams, block = false, spy: { inside: boolean; whisper: WaveStyle | null } = { inside: false, whisper: null }): AssaultEnd {
  let shout = cry;
  let hint = spy.whisper;
  for (let i = 0; i < 12; i++) {
    const truth = cryTruth(s.kind, s.believed, p);
    if (shout === null) {
      s.nextD = STYLES[Math.floor(roll() * 3)]!;
      shout = roll() < truth ? s.nextD : liar(s.nextD, roll);
      hint = spy.inside ? (roll() < p.spies.truth ? s.nextD : liar(s.nextD, roll)) : null;
    } else if (hint !== null) {
      const o = styleOdds(s.kind, shout, s.believed, hint, p);
      const r = roll();
      s.nextD = r < o.rush ? 'rush' : r < o.rush + o.volley ? 'volley' : 'hold';
    } else s.nextD = roll() < truth ? shout : liar(shout, roll);
    const style = pickStyle(s.kind, shout, s.believed, nature, roll, p, waryOf(s), hint).style;
    s.believed = style === counterStyle(shout);
    const end = assaultRound(s, set, { style, help: [true, true, true], citadel: s.offered ? 'storm' : 'terms', block: block && i === 0 }, roll, p);
    if (end !== 'next') return end;
    shout = null;
    hint = null;
  }
  return 'lost';
}

/** `looks` battles in the head with this plan (or, without a plan, with the battle that goes on). The same seed gives every plan the same luck. */
export function forecast(b: Belief, plan: Pick<Plan, 'men' | 'means' | 'torches' | 'burn' | 'salvo'> | null, looks: number, seed: number, nature: Nature = 'steady', p: AssaultParams = ASSAULT, block = false): Forecast {
  let won = 0;
  let lost = 0;
  const set = settingOf(b);
  for (let k = 0; k < looks; k++) {
    const rng: Rng = { rngState: (seed + Math.imul(k + 1, 0x9e3779b1)) | 0 };
    const roll = (): number => nextRandom(rng);
    const s = plan ? begin(b, plan, imagineGuard(b, rng, p), p, b.trap && roll() < p.ambush.habit ? 'ambush' : 'none') : b.fight ? goOn(b, b.fight, rng, p) : null;
    if (!s) break;
    const before = plan ? 0 : s.lostA;
    const men = plan ? s.sent : Math.max(1, attackersAshore(s));
    if (play(s, set, plan ? null : b.cry, nature, roll, p, block, { inside: !!b.insider, whisper: plan ? null : (b.whisper ?? null) }) !== 'lost') won++;
    lost += Math.min(1, (s.lostA - before) / Math.max(1, men));
  }
  return { win: won / Math.max(1, looks), loss: lost / Math.max(1, looks) };
}

const AXES: readonly AssaultMeans[] = ['axes', 'axes', 'axes'];

/** The ways to split a party on this land; a small party goes by the gate. */
export function waysOf(b: Pick<Belief, 'sides' | 'seen'>, party: number, p: AssaultParams = ASSAULT): Plan[] {
  if (party < p.bot.feintMen * 3) return [{ men: [0, party, 0], means: [...AXES], why: 'small' }];
  const free = (i: number): boolean => b.sides[i] !== 'rock' && b.sides[i] !== 'forest';
  const fair = (shares: readonly number[]): number[] => shares.map((x, i) => (free(i) ? (b.sides[i] === 'lake' ? x / 2 : x) : 0));
  const out: Plan[] = [];
  const add = (shares: readonly number[], why: MindWhy, trail = 0): void => {
    if (sum(shares) <= 0) return;
    const men = splitMen(party - trail, shares).map((n, i) => (trail > 0 && b.sides[i] === 'forest' ? trail : n));
    if (!out.some((o) => o.men.join() === men.join())) out.push({ men, means: [...AXES], why });
  };
  const weak = [0, 1, 2].filter((i) => free(i) && b.seen[i] !== null).sort((x, y) => b.seen[x]! - b.seen[y]!)[0];
  add([0, 1, 0], 'gate');
  add(fair([30, 40, 30]), 'even');
  if (free(0) || free(2)) add(fair([50, 0, 50]), 'sides');
  if (free(0)) add(fair([60, 20, 20]), 'left');
  if (free(2)) add(fair([20, 20, 60]), 'right');
  if (weak !== undefined && b.seen.every((n) => n !== null)) add([0, 1, 2].map((i) => (!free(i) ? 0 : i === weak ? 70 : 15)), 'weak');
  const trail = b.sides.includes('forest') ? trailParty(party) : 0;
  if (trail > 0) {
    add([0, 1, 0], 'path', trail);
    add(fair([40, 60, 40]), 'path', trail);
  }
  return out;
}

/** What the groups may carry: a keg for a shut gate, fire or smoke for the sides. */
export function packsOf(b: Pick<Belief, 'sides' | 'kind' | 'gateOpen' | 'items'>, men: readonly number[], p: AssaultParams = ASSAULT): AssaultMeans[][] {
  const gate = p.kinds[b.kind].gate && !b.gateOpen && men[1]! > 0;
  const roads = [1, 0, 2].filter((i) => men[i]! > 0 && b.sides[i] !== 'forest');
  const give = (what: AssaultMeans, first: AssaultMeans): AssaultMeans[] => {
    const out = [...AXES];
    roads.slice(0, b.items).forEach((i) => (out[i] = i === 1 ? first : what));
    return out;
  };
  const packs = [[...AXES]];
  if (b.items <= 0) return packs;
  if (gate) packs.push([0, 1, 2].map((i) => (i === 1 ? 'powder' : 'axes')));
  // VB-2d: the field gun goes with the biggest group (and a keg for the gate, when it goes elsewhere).
  const big = [...roads].sort((x, y) => men[y]! - men[x]!)[0];
  if (big !== undefined && men[big]! > p.guns.crew * 2) packs.push([0, 1, 2].map((i) => (i === big ? 'gun' : 'axes')));
  packs.push(give('smoke', gate ? 'powder' : 'smoke'), give('grenades', gate ? 'powder' : 'grenades'), give('fire', gate ? 'powder' : 'fire'));
  return packs.filter((x, i) => packs.findIndex((o) => o.join() === x.join()) === i);
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

export interface StormOptions {
  floor?: number; // at least so many men (a garrison must stay)
  items?: number; // no more things than this
}

/**
 * The plan of a storm. First look: every way to split a party of the usual size. Second look: the best ways with the things to carry.
 * One of the best three is taken, the better the likelier. Last: as few men as still reach the chance it wishes for.
 */
export function planStorm(b0: Belief, nature: Nature, seed: number, o: StormOptions = {}, p: AssaultParams = ASSAULT): Choice {
  const b: Belief = { ...b0, items: Math.min(b0.items, o.items ?? b0.items) };
  const n = p.brain.natures[nature];
  const cap = Math.max(1, b.can);
  const usual = Math.min(cap, Math.max(1, o.floor ?? 1, Math.ceil(b.men * p.brain.sizes[Math.floor(p.brain.sizes.length / 2)]!)));
  const judge = (plan: Plan, looks: number): Choice => {
    const f = forecast(b, plan, looks, seed, nature, p);
    const used = plan.means.filter((m) => m !== 'axes').length;
    return { ...plan, ...f, score: f.win - n.loss * f.loss + (n.likes[plan.why] ?? 0) - p.brain.itemCost * used - (plan.burn ? p.burn.cost : 0) - (plan.salvo ? p.guns.cost : 0), plans: [] };
  };
  const better = (x: Choice, y: Choice): number => y.score - x.score;
  const ways = waysOf(b, usual, p).map((w) => judge(w, p.brain.firstLook)).sort(better).slice(0, p.brain.best);
  const full = ways.map((w) => packsOf(b, w.men, p).map((means) => judge({ men: w.men, means, why: w.why }, p.brain.secondLook)).sort(better)[0]!).sort(better);
  // The better the likelier; a plan far behind is never taken.
  const rng: Rng = { rngState: seed ^ 0x51ab };
  const weights = full.map((c) => Math.exp((c.score - full[0]!.score) / Math.max(0.01, n.whim * 0.2)));
  let r = nextRandom(rng) * sum(weights);
  let at = 0;
  while (at < full.length - 1 && r >= weights[at]!) r -= weights[at++]!;
  // VB-2c: with or without lights, with the field burning or not: whatever helps this plan most.
  const chosen = nature === 'steady' ? full[0]! : full[at]!;
  const lights = b.stealth.night ? [false, true] : [false];
  const taken = lights
    .flatMap((torches) => (b.smoke ? [false, true] : [false]).map((burn) => ({ torches, burn })))
    .flatMap((x) => ((b.broadside ?? 0) > 0 ? [false, true] : [false]).map((salvo) => ({ ...x, salvo }))) // VB-2d: and with or without the guns of the ship
    .map(({ torches, burn, salvo }) => (torches || burn || salvo ? judge({ men: chosen.men, means: chosen.means, why: chosen.why, ...(torches ? { torches } : {}), ...(burn ? { burn } : {}), ...(salvo ? { salvo } : {}) }, p.brain.secondLook) : chosen))
    .sort(better)[0]!;
  const plans = full.map((c) => ({ why: c.why, men: sum(c.men), win: round2(c.win), loss: round2(c.loss) }));
  // How many go: the smallest party that reaches the wish, else the one with the best chance.
  let out: Choice | undefined;
  for (const size of [...new Set(p.brain.sizes.map((k) => Math.min(cap, Math.max(o.floor ?? 1, 1, Math.ceil(b.men * k)))).concat(cap))].sort((x, y) => x - y)) {
    const way = waysOf(b, size, p).find((w) => w.why === taken.why) ?? waysOf(b, size, p)[0]!;
    const c = size === usual ? taken : judge({ ...way, ...(taken.torches ? { torches: true } : {}), ...(taken.burn ? { burn: true } : {}), ...(taken.salvo ? { salvo: true } : {}), means: way.why === 'small' ? packsOf(b, way.men, p)[0]! : taken.means.map((m, i) => (way.men[i]! > 0 ? m : 'axes')) }, p.brain.secondLook);
    if (!out || c.win > out.win) out = c;
    if (c.win >= n.wish) break;
  }
  return { ...out!, win: round2(out!.win), loss: round2(out!.loss), score: round2(out!.score), plans };
}

export type RoundOrder = { do: 'round'; style: WaveStyle; block?: boolean; citadel?: CitadelChoice; mind: Omit<Mind, 'by'> } | { do: 'back'; mind: Omit<Mind, 'by'> };

/** The coming round: go on or back to the boats, and in which style. */
export function orderRound(b: Belief, nature: Nature, seed: number, p: AssaultParams = ASSAULT): RoundOrder {
  const s = b.fight!;
  const rng: Rng = { rngState: seed | 0 };
  let { win } = forecast(b, null, p.brain.secondLook, seed, nature, p);
  // VB-2e: help is coming: is it worth a party on the road?
  let block = false;
  if (mayBlock(s, p) > 0) {
    const other = forecast(b, null, p.brain.secondLook, seed, nature, p, true).win;
    block = other > win + 0.02;
    win = Math.max(win, other);
  }
  const score = round2(win);
  if (win < p.brain.natures[nature].quit && !(s.phase === 'citadel' && !s.offered)) return { do: 'back', mind: { why: 'few', score, nature } };
  const { style, why } = pickStyle(b.kind, b.cry, s.believed, nature, () => nextRandom(rng), p, waryOf(s), b.whisper ?? null);
  return { do: 'round', style, mind: { why, score, nature }, ...(block ? { block: true } : {}), ...(s.phase === 'citadel' ? { citadel: s.offered ? ('storm' as const) : ('terms' as const) } : {}) };
}

/** Is a secret deed (the gate, a revolt, a man inside) worth its gold now? The gain of the chance, less the harm of an alarm. */
export function deedGain(b: Belief, plan: Plan, chance: number, nature: Nature, seed: number, p: AssaultParams = ASSAULT, does: Partial<Belief> = { gateOpen: true }): number {
  const looks = p.brain.secondLook;
  const now = forecast(b, plan, looks, seed, nature, p).win;
  const open = forecast({ ...b, ...does }, plan, looks, seed, nature, p).win;
  return p.brain.natures[nature].deeds * chance * (open - now) - (1 - chance) * p.brain.alarmCost;
}

/**
 * The elder saw them come: which guard and which arms hold best against this party? `men`: as he sees them (nobody in the forest).
 * Of guards that hold alike he takes the first in the list: the even one.
 */
export function planGuard(b: Belief, men: readonly number[], means: readonly AssaultMeans[], armsAsked: ArmsKind | undefined, seed: number, sharesAsked?: number[], p: AssaultParams = ASSAULT): { shares: number[]; arms: ArmsKind; win: number; trick: VillageTrick } {
  const set = settingOf(b);
  let best: { shares: number[]; arms: ArmsKind; win: number; trick: VillageTrick } | undefined;
  let top = Infinity;
  const look = (shares: number[], arms: ArmsKind, trick: VillageTrick): void => {
    let won = 0;
    let lost = 0;
    for (let k = 0; k < p.brain.elderLook; k++) {
      const rng: Rng = { rngState: (seed + Math.imul(k + 1, 0x9e3779b1)) | 0 };
      const roll = (): number => nextRandom(rng);
      const s = begin(b, { men: [...men], means: [...means] }, splitMen(b.men, shares), p, trick);
      s.arms = arms;
      if (play(s, set, null, 'steady', roll, p) !== 'lost') won++;
      lost += s.lostA / Math.max(1, s.sent);
    }
    const score = (won - 0.5 * lost) / p.brain.elderLook + (trick === 'burn' ? p.burn.homeCost : 0); // his own bread burns
    if (score < top - 0.001) {
      top = score;
      best = { shares, arms, win: round2(1 - won / p.brain.elderLook), trick };
    }
  };
  for (const shares of sharesAsked ? [sharesAsked] : (Object.keys(p.watches) as WatchKind[]).map((w) => fitWatch(b.sides, p.watches[w], true)))
    for (const arms of armsAsked ? [armsAsked] : (['pikes', 'muskets', 'water'] as const)) look(shares, arms, 'none');
  // VB-2c: the best guard, once more with each trick this place has.
  const { shares, arms } = best!;
  if (b.sides.includes('bush')) look(shares, arms, 'ambush');
  if (b.smoke) look(shares, arms, 'burn');
  if (b.canGrape) look(shares, arms, 'grape');
  return best!;
}
