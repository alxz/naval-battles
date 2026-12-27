// VB-1a (vb-1-plan, version 3): the battle for a village. Three roads are fought at the same time with one style for all;
// a broken road takes the fight to the square; the last defenders may shut themselves in a strong house.
// Pure rules: numbers and a roll function in, the changed Assault out. No world, no Phaser.
//
// A fight: only the front of each side strikes (the road's width). Power = the boarding's linePower (men x skill x spirit x style
// x roll); the defenders' also x worth x their cover. RUSH beats VOLLEY, VOLLEY beats HOLD, HOLD beats RUSH.
import assaultJson from '../data/assault.json';
import { linePower, styleFactor } from './boarding2';
import { BOARDING, WAVE } from './data';
import { clamp } from './math';
import { LAND, trailChance, type Stealth } from './villageLand';
import type { Assault, AssaultMeans, AssaultParams, AssaultRoad, CitadelChoice, GunNews, ReliefForce, ReliefNews, LandKind, TrailEnd, WaveStyle } from './types';

export const ASSAULT = assaultJson as AssaultParams;

export const CENTRE = 1;
export const TO_SQUARE = -1;

/** What the world knows that the battle needs. */
export interface AssaultSetting {
  worth: number; // what a defender is worth (who holds the village, their bonus)
  skillA: number;
  skillD: number;
  surprise: boolean; // night and nobody gave the alarm
  gateOpen: boolean;
  stealth?: Stealth; // VB-2b: what hides a party in the forest
  ambushed?: { road: number; lost: number }[]; // VB-2c: when given, what an ambush did is noted here
  relief?: ReliefNews[]; // VB-2e: when given, what became of the relief is noted here
  guns?: GunNews[]; // VB-2d: when given, what the guns did is noted here
  news?: TrailEnd[]; // VB-2b: when given, how the walk of the forest party went is noted here
  dice?: number[][]; // LOG-1: when given, the rolls of every fight of the round are noted here [attacker, defender]
}

export interface AssaultOrders {
  style: WaveStyle;
  help?: boolean[]; // by road: a thrown back group goes to help its neighbours (else to the boats)
  block?: boolean; // VB-2e: a party goes to wait for the relief on its road
  citadel?: CitadelChoice;
  answer?: boolean; // VB-1d: a living holder answered the terms himself (else the dice)
}

export type AssaultEnd = 'next' | 'won' | 'terms' | 'lost';

/** Split `men` by shares (whole men, nothing lost; the rest goes to the first roads with a share). */
export function splitMen(men: number, shares: readonly number[]): number[] {
  const total = shares.reduce((s, x) => s + Math.max(0, x), 0);
  if (men <= 0 || total <= 0) return shares.map(() => 0);
  const out = shares.map((x) => Math.floor((men * Math.max(0, x)) / total));
  let left = men - out.reduce((s, x) => s + x, 0);
  for (let i = 0; left > 0; i = (i + 1) % shares.length) {
    if (shares[i]! > 0) {
      out[i]!++;
      left--;
    }
  }
  return out;
}

export function newRoad(a: number, d: number, means: AssaultMeans = 'axes'): AssaultRoad {
  return { a, aStart: a, d, dStart: d, means, idle: 0, repelled: false };
}

export const roadWidth = (road: number, p: AssaultParams = ASSAULT, land?: LandKind): number => (land === 'lake' ? LAND.lakeWidth : road === CENTRE ? p.widthGate : p.widthSide);

/** VB-2b: the land beside this road; a battle without a land is as before: bushes at both sides. */
export const sideOf = (s: Pick<Assault, 'sides'>, road: number): LandKind => s.sides?.[road] ?? (road === CENTRE ? 'open' : 'bush');

/** How much the defenders' cover on this road multiplies their power in this round (1 = none). */
export function coverOf(kind: Assault['kind'], road: number, means: AssaultMeans, round: number, gateOpen: boolean, p: AssaultParams = ASSAULT): number {
  const gate = p.kinds[kind].gate && road === CENTRE;
  if (gate && gateOpen) return 1;
  const full = gate ? p.gateBonus : p.barricadeBonus;
  const half = 1 + (full - 1) / 2;
  if (means === 'powder') return 1;
  if (means === 'fire') return round > (gate ? 2 : 1) ? 1 : full;
  if (means === 'grenades') return round === 1 ? half : full;
  return full;
}

/** VB-2c: does the night still hide the attackers on this road in round 1? Not with torches, by a bonfire or by the light of a burning field; VB-2d: nor after a broadside: all are awake. */
export const inTheDark = (s: Pick<Assault, 'torches' | 'fireAt' | 'burn' | 'salvo'>, road: number): boolean => !s.torches && s.fireAt !== road && !s.burn && !s.salvo;

/** VB-2d: how much of a full broadside this many guns are. */
export const salvoOf = (guns: number, p: AssaultParams = ASSAULT): number => Math.round(clamp(guns / p.guns.full, 0, 1) * 100) / 100;

/** VB-2d: what is left of a broadside behind earth and water: half. */
const salvoFelt = (s: Pick<Assault, 'salvo' | 'arms'>, p: AssaultParams): number => (s.salvo ?? 0) * (s.arms === 'water' ? p.guns.earth : 1);

/** VB-2d: the cover on this road now: the field gun shot the gate down, the ship shot it half to pieces. */
export function coverNow(s: Assault, road: number, means: AssaultMeans, gateOpen: boolean, p: AssaultParams = ASSAULT): number {
  const full = coverOf(s.kind, road, means, s.round, gateOpen, p);
  if (road !== CENTRE) return full;
  return s.breach ? 1 : 1 + (full - 1) * (1 - p.guns.gate * salvoFelt(s, p));
}

/** VB-2d: one shot of the field gun, before the men clash. A rush of the defenders is the answer to it: the gunners draw their sabres. */
function fireGun(s: Assault, set: AssaultSetting, p: AssaultParams): GunNews | null {
  const road = s.gun?.ready ? s.roads[s.gun.road] : undefined;
  if (!road || road.a <= p.guns.crew || road.d <= 0 || road.repelled) return null;
  if ((s.nextD ?? 'hold') === 'rush') return { what: 'silent', fell: 0 };
  if (s.gun!.road === CENTRE && p.kinds[s.kind].gate && !set.gateOpen && !s.breach && road.means !== 'powder') {
    s.breach = true;
    return { what: 'gate', fell: 0 };
  }
  const fell = Math.min(road.d, Math.max(1, Math.round(Math.min(road.d, roadWidth(s.gun!.road, p, sideOf(s, s.gun!.road))) * p.guns.grape)));
  road.d -= fell;
  return { what: 'grape', fell };
}

/** VB-2c: how a fire in the field changes the defenders' power on this road in round 1 (water at hand halves it). */
export function smokeOn(s: Pick<Assault, 'burn' | 'arms'>, road: number, p: AssaultParams = ASSAULT): number {
  if (!s.burn) return 1;
  const k = p.burn[s.burn.smoke].defence[road]!;
  return s.arms === 'water' ? 1 + (k - 1) * p.burn.water : k;
}

/** VB-2c: how many fall when the ambush on their road breaks out. Slow and wary (HOLD) they lose few, at a run many; in the dark both sides miss. */
export const ambushKills = (hidden: number, a: number, styleA: WaveStyle, dark: boolean, p: AssaultParams = ASSAULT): number => Math.min(a, Math.round(hidden * p.ambush.kill * p.ambush[styleA] * (dark ? p.ambush.dark : 1)));

/** VB-2c: what is true as the boats touch the beach, the same in the world and in the head of a computer. */
export function setStage(s: Assault, o: { night: boolean; torches?: boolean; fireAt?: number; burn?: Assault['burn']; ambushAt?: number; salvo?: number; grape?: boolean; relief?: ReliefForce | null; unseen?: boolean; straw?: { road: number; men: number }; revolt?: boolean }, p: AssaultParams = ASSAULT): void {
  if (o.night) {
    if (o.torches) {
      s.torches = true;
      s.aSpirit += p.night.torchSpirit;
    } else {
      // Without lights some lose their way and come a round late.
      s.roads.forEach((r, to) => {
        const men = Math.floor(r.a * p.night.lost);
        if (men <= 0) return;
        r.a -= men;
        r.aStart -= men;
        s.coming.push({ men, to });
      });
    }
    if (o.fireAt !== undefined && o.fireAt >= 0) s.fireAt = o.fireAt;
  }
  if (o.burn) {
    s.burn = o.burn;
    s.aSpirit += p.burn[o.burn.smoke].aSpirit;
    s.dSpirit += p.burn[o.burn.smoke].dSpirit;
  }
  // VB-2d: the guns. The broadside breaks the gate, a few men and their courage; the gun of the village waits at the gate; the field gun comes along.
  s.grape = !!o.grape;
  if (o.straw) s.straw = o.straw;
  // VB-2f: the villagers rise as the first shot falls: a part of the guard runs back to hold the square.
  if (o.revolt) {
    s.revolt = 0;
    for (const r of s.roads) {
      const n = Math.floor(r.d * p.spies.revoltShare);
      r.d -= n;
      r.dStart -= n;
      s.revolt += n;
    }
    s.square.d += s.revolt;
    s.dSpirit = Math.max(1, s.dSpirit - p.spies.revoltSpirit);
  }
  if (o.salvo) {
    s.salvo = o.salvo;
    s.dSpirit = Math.max(1, Math.round(s.dSpirit - p.guns.spirit * o.salvo));
  }
  const g = s.roads.findIndex((r) => r.means === 'gun' && r.a > p.guns.crew);
  if (g >= 0) s.gun = { road: g, ready: false };
  // VB-2e: at the first shot somebody runs for help. By night, when nobody has seen the boats, a round later.
  if (o.relief) s.relief = { ...o.relief, rounds: o.relief.rounds + (o.unseen && !s.salvo && !s.torches ? p.relief.night : 0) };
  const road = o.ambushAt;
  if (road !== undefined && road >= 0 && sideOf(s, road) === 'bush' && s.roads[road]!.d >= p.ambush.least) s.ambush = { road, men: Math.floor(s.roads[road]!.d * p.ambush.share) };
}

/** VB-2c: the road where an ambush makes sense: bushes with the most men behind them (-1: nowhere). */
export function ambushRoad(sides: readonly LandKind[], guard: readonly number[], p: AssaultParams = ASSAULT): number {
  const best = [0, 1, 2].filter((i) => sides[i] === 'bush' && guard[i]! >= p.ambush.least).sort((x, y) => guard[y]! - guard[x]!)[0];
  return best ?? -1;
}

/** VB-1f: pikes tell against a rush, muskets in a volley of their own. */
export function armsFactor(arms: Assault['arms'], styleA: WaveStyle, styleD: WaveStyle, p: AssaultParams = ASSAULT): number {
  return (arms === 'pikes' && styleA === 'rush') || (arms === 'muskets' && styleD === 'volley') ? p.armsBonus : 1;
}

/** VB-1f: water and earth put out fire pots and grenades: the group fights as with axes. */
export const meansAgainst = (means: AssaultMeans, arms: Assault['arms']): AssaultMeans => (arms === 'water' && (means === 'fire' || means === 'grenades') ? 'axes' : means);

export interface FightInput {
  a: number;
  d: number;
  width: number;
  styleA: WaveStyle;
  styleD: WaveStyle;
  spiritA: number;
  spiritD: number;
  skillA: number;
  skillD: number;
  defence: number; // worth x cover x the round's factors
  blind?: boolean; // VB-2b: the defenders are struck in the back: their style does not help them
  dice?: number[][];
}

/** One round at one place: the men lost by each side (fractions). Only `width` men of a side strike and can fall in an exchange. */
export function fight(f: FightInput, roll: () => number, p: AssaultParams = ASSAULT): { lostA: number; lostD: number } {
  const jitter = (): number => WAVE.rollMin + (WAVE.rollMax - WAVE.rollMin) * roll();
  const rollA = jitter();
  const rollD = jitter();
  f.dice?.push([Math.round(rollA * 100) / 100, Math.round(rollD * 100) / 100]);
  const sA = f.blind ? Math.max(1, styleFactor(f.styleA, f.styleD, WAVE)) : styleFactor(f.styleA, f.styleD, WAVE);
  const sD = f.blind ? Math.min(1, styleFactor(f.styleD, f.styleA, WAVE)) : styleFactor(f.styleD, f.styleA, WAVE);
  let a = f.a;
  let d = f.d;
  for (let i = 0; i < p.exchanges && a > 0.0001 && d > 0.0001; i++) {
    const frontA = Math.min(a, f.width);
    const frontD = Math.min(d, f.width);
    const powA = linePower(frontA, f.skillA, f.spiritA / 100, 1, sA, WAVE, BOARDING, 0) * rollA;
    const powD = linePower(frontD, f.skillD, f.spiritD / 100, 1, sD, WAVE, BOARDING, 0) * rollD * f.defence;
    a -= Math.min(frontA, BOARDING.lossPerPower * powD);
    d -= Math.min(frontD, BOARDING.lossPerPower * powA);
  }
  return { lostA: f.a - a, lostD: f.d - d };
}

function arrive(s: Assault): void {
  for (const g of s.coming) {
    if (s.phase !== 'roads' || g.to === TO_SQUARE) s.square.a += g.men;
    else {
      const road = s.roads[g.to]!;
      road.a += g.men;
      road.aStart += g.men;
    }
  }
  s.coming = [];
}

/** Thrown back groups hear the captain: to a neighbour who still fights (or has men to meet), else to the boats. */
function orderRepelled(s: Assault, help: readonly boolean[]): void {
  s.roads.forEach((road, i) => {
    if (!road.repelled) return;
    const others = [0, 1, 2].filter((j) => j !== i);
    const to = others.filter((j) => s.roads[j]!.a > 0 && !s.roads[j]!.repelled).sort((x, y) => s.roads[y]!.a - s.roads[x]!.a)[0];
    if (help[i] && to !== undefined) s.coming.push({ men: road.a, to });
    else s.inBoats += road.a;
    road.a = 0;
    road.repelled = false;
  });
}

/** The roads broken now: the fight moves to the square. Returns how many were taken. */
function breakThrough(s: Assault, roll: () => number, p: AssaultParams): number {
  const broken = s.roads.filter((r) => r.a > 0 && r.d <= p.brokenShare * r.dStart);
  if (broken.length === 0) return 0;
  s.phase = 'square';
  for (const road of s.roads) {
    if (broken.includes(road)) s.square.a += road.a;
    else if (road.a > 0) s.coming.push({ men: road.a, to: TO_SQUARE });
    s.square.d += road.d;
    road.a = 0;
    road.d = 0;
    road.repelled = false;
  }
  s.coming = s.coming.map((g) => ({ men: g.men, to: TO_SQUARE }));
  if (s.trail) s.coming.push({ men: s.trail.men, to: TO_SQUARE }); // they hear the shouts and hurry out of the forest
  delete s.trail;
  s.dSpirit -= p.takenSpirit * broken.length;
  const [lo, hi] = p.kinds[s.kind].bell; // the village bell: peasants with pitchforks run to the square
  if (hi > 0) s.square.d += lo + Math.floor(roll() * (hi - lo + 1));
  return broken.length;
}

/** A road nobody comes down is left after a round: its watch runs where it is hottest. */
function moveIdle(s: Assault): void {
  const hot = s.roads.map((_, i) => i).filter((i) => s.roads[i]!.a > 0 && s.roads[i]!.d > 0);
  const target = hot.sort((x, y) => s.roads[y]!.a - s.roads[x]!.a)[0];
  for (const road of s.roads) {
    if (road.a > 0 || road.d <= 0 || s.coming.some((g) => s.roads[g.to] === road)) {
      road.idle = 0;
      continue;
    }
    road.idle++;
    if (target === undefined) continue;
    if (road.idle < 2 && s.ambush?.road === s.roads.indexOf(road)) continue; // VB-2c: those in the bushes still wait
    // VB-2b: the men at the forest listen a round longer (so nobody learns from them whether a party walks there).
    if (road.idle < 2 && sideOf(s, s.roads.indexOf(road)) === 'forest') continue;
    s.roads[target]!.d += road.d;
    s.roads[target]!.dStart += road.d;
    road.d = 0;
    road.dStart = 0;
  }
}

/** VB-2c: the chance of the forest party with the lights of this night: torches or burning houses take the dark away, a bonfire on that side still more. */
export const trailOf = (men: number, sentries: number, st: Stealth, light: { torches: boolean; fire: boolean }, p: AssaultParams = ASSAULT): number =>
  Math.max(LAND.least, trailChance(men, sentries, { ...st, night: st.night && !light.torches && !light.fire }) - (light.fire ? p.night.fireLight : 0));

/**
 * VB-2b: the party in the forest walks on. When it comes out unseen, it falls on the guard's back where the fight is hottest;
 * when it was seen, it meets the men who stood there: no barricade between them, but they are ready.
 */
function walkTrail(s: Assault, set: AssaultSetting, roll: () => number): void {
  const t = s.trail;
  if (!t) return;
  t.rounds--;
  if (t.rounds > 0) {
    set.news?.push('late');
    return;
  }
  delete s.trail;
  const passed = roll() < trailOf(t.men, s.roads[t.road]!.d, { ...(set.stealth ?? { night: false, fog: 0, alarm: false }), ...(s.salvo ? { alarm: true } : {}) }, { torches: !!s.torches || s.fires > 0, fire: s.fireAt === t.road });
  set.news?.push(passed ? 'passed' : 'noticed');
  const hot = [0, 1, 2].filter((i) => s.roads[i]!.a > 0 && s.roads[i]!.d > 0 && !s.roads[i]!.repelled).sort((x, y) => s.roads[y]!.a - s.roads[x]!.a)[0];
  const to = passed && hot !== undefined ? hot : t.road;
  const road = s.roads[to]!;
  road.a += t.men;
  road.aStart += t.men;
  if (to === t.road) s.bare = to;
  if (!passed) return;
  s.behind = { road: to, men: t.men };
  s.dSpirit = Math.max(1, s.dSpirit - LAND.backSpirit);
}

function spirits(s: Assault, lostA: number, lostD: number, menA: number, menD: number): void {
  const shareA = menA > 0 ? lostA / menA : 0;
  const shareD = menD > 0 ? lostD / menD : 0;
  const move = WAVE.moraleGain * 100 * (shareD - shareA);
  s.aSpirit = clamp(Math.round(s.aSpirit + move), 0, 130);
  s.dSpirit = clamp(Math.round(s.dSpirit - move), 0, 130);
}

export const attackersAshore = (s: Assault): number => s.square.a + s.roads.reduce((n, r) => n + r.a, 0) + s.coming.reduce((n, g) => n + g.men, 0) + (s.trail?.men ?? 0) + (s.relief?.block ?? 0);
/** The men on each road as their captain counts them: with the party in the forest on that side. */
export const roadMen = (s: Assault): number[] => s.roads.map((r, i) => r.a + (s.trail?.road === i ? s.trail.men : 0));
export const defendersLeft = (s: Assault): number => s.square.d + s.roads.reduce((n, r) => n + r.d, 0);

/** VB-2e: a relief runs into those who wait for it: some of it fall, the rest breaks through or (when few are left) runs home. */
export function meetRelief(men: number, block: number, roll: () => number, p: AssaultParams = ASSAULT): { left: number; fell: number; lostA: number; beaten: boolean } {
  if (block <= 0) return { left: men, fell: 0, lostA: 0, beaten: false };
  const fell = Math.min(men, Math.round(block * p.relief.kill * (0.7 + 0.6 * roll())));
  const left = men - fell;
  return { left, fell, lostA: Math.min(block, Math.round(left * p.relief.back)), beaten: left <= p.relief.flee };
}

/** VB-2e: who may be sent to the road now: as many as come, a third of all at most, from the biggest group (0: nobody to spare). */
export function mayBlock(s: Assault, p: AssaultParams = ASSAULT): number {
  if (!s.relief || s.relief.block || s.phase === 'citadel') return 0;
  const n = Math.min(s.relief.men, Math.floor(attackersAshore(s) * p.relief.blockShare));
  const most = Math.max(s.square.a, ...s.roads.map((r) => (r.repelled ? 0 : r.a)));
  return n >= p.relief.blockLeast && most > n ? n : 0;
}

function sendBlock(s: Assault, p: AssaultParams): void {
  const n = mayBlock(s, p);
  if (n <= 0) return;
  const road = s.roads.filter((r) => !r.repelled).sort((x, y) => y.a - x.a)[0];
  if (road && road.a >= s.square.a) {
    road.a -= n;
    road.aStart -= n; // (they were not thrown back)
  } else s.square.a -= n;
  s.relief!.block = n;
}

/** The clock of the relief after a round. */
function stepRelief(s: Assault, set: AssaultSetting, roll: () => number, p: AssaultParams): void {
  const f = s.relief;
  if (!f || s.phase === 'citadel') return;
  f.rounds--;
  if (f.rounds > 0) return;
  const m = meetRelief(f.men, f.block ?? 0, roll, p);
  const met = (f.block ?? 0) > 0;
  s.lostD += m.fell;
  s.lostA += m.lostA;
  const hot = [0, 1, 2].filter((i) => s.roads[i]!.a > 0 && !s.roads[i]!.repelled).sort((x, y) => s.roads[y]!.a - s.roads[x]!.a)[0];
  const to = s.phase === 'roads' && hot !== undefined ? hot : TO_SQUARE;
  if (met) s.coming.push({ men: f.block! - m.lostA, to });
  delete f.block;
  f.men = m.left;
  set.relief?.push({ what: m.beaten ? 'beaten' : met ? 'held' : 'came', men: m.left, fell: m.fell, lostA: m.lostA });
  if (m.beaten) {
    delete s.relief; // (the world sends the rest home)
    return;
  }
  if (met) {
    f.rounds = 1;
    return;
  }
  delete s.relief;
  s.defStart += f.men;
  s.dSpirit = clamp(s.dSpirit + p.relief.spirit, 0, 130);
  if (to === TO_SQUARE) s.square.d += f.men;
  else {
    s.roads[to]!.d += f.men;
    s.roads[to]!.dStart += f.men;
  }
}

/** The strong house: offer terms (once; the chance by who they are) or one round of storm against x1.4. */
function citadel(s: Assault, set: AssaultSetting, orders: AssaultOrders, roll: () => number, p: AssaultParams): AssaultEnd {
  const kind = p.kinds[s.kind];
  if ((orders.citadel ?? 'storm') === 'terms' && !s.offered) {
    s.offered = true;
    if (orders.answer ?? roll() < kind.terms) return 'terms';
  }
  const means = s.roads.map((r) => meansAgainst(r.means, s.arms));
  const open = means.includes('powder') || !!s.gun || (kind.citadel === 'house' && means.includes('fire'));
  if (!means.includes('powder') && kind.citadel === 'house' && means.includes('fire')) s.fires++;
  const menA = s.square.a;
  const menD = s.square.d;
  const lost = fight({ a: menA, d: menD, width: p.widthSquare, styleA: orders.style, styleD: s.nextD ?? 'hold', spiritA: s.aSpirit, spiritD: s.dSpirit, skillA: set.skillA, skillD: set.skillD, defence: set.worth * armsFactor(s.arms, orders.style, s.nextD ?? 'hold', p) * (open ? 1 : p.citadelBonus), dice: set.dice }, roll, p);
  const lostA = Math.round(lost.lostA);
  const lostD = Math.round(lost.lostD);
  s.square.a -= lostA;
  s.square.d -= lostD;
  s.lostA += lostA;
  s.lostD += lostD;
  s.lastA = orders.style;
  s.round++;
  // They give up when they bled at least as much (by share) as those who broke in.
  return s.square.a > 0 && lost.lostD / Math.max(1, menD) >= lost.lostA / Math.max(1, menA) ? 'won' : 'lost';
}

/** One round of the battle. Changes `s`. The caller then chooses the defenders' next style and cry (when the end is 'next'). */
export function assaultRound(s: Assault, set: AssaultSetting, orders: AssaultOrders, roll: () => number, p: AssaultParams = ASSAULT): AssaultEnd {
  if (s.phase === 'citadel') return citadel(s, set, orders, roll, p);
  const kind = p.kinds[s.kind];
  orderRepelled(s, orders.help ?? []);
  if (orders.block) sendBlock(s, p);
  s.round++;
  s.lastA = orders.style;
  const first = s.round === 1;
  const styleA = orders.style;
  const styleD = s.nextD ?? 'hold';
  const rushIntoPikes = kind.pikes && styleA === 'rush' ? 1 / p.pikesRushFactor : 1;
  const armed = armsFactor(s.arms, styleA, styleD, p);
  const surprisedOn = (road: number): boolean => first && set.surprise && inTheDark(s, road);
  let lostA = 0;
  let lostD = 0;
  const menA = attackersAshore(s);
  const menD = defendersLeft(s);
  const clash = (a: number, d: number, width: number, defence: number, blind = false, surprised = 1): { a: number; d: number } => {
    const lost = fight({ a, d, width, styleA, styleD, spiritA: s.aSpirit, spiritD: s.dSpirit, skillA: set.skillA, skillD: set.skillD, defence: defence * set.worth * surprised * rushIntoPikes * armed, blind, dice: set.dice }, roll, p);
    const la = Math.min(a, Math.round(lost.lostA));
    const ld = Math.min(d, Math.round(lost.lostD));
    lostA += la;
    lostD += ld;
    return { a: a - la, d: d - ld };
  };
  if (s.phase === 'roads') {
    // VB-2c: the bushes come alive before a blow has fallen.
    const trap = first ? s.ambush : undefined;
    if (trap && s.roads[trap.road]!.a > 0) {
      const road = s.roads[trap.road]!;
      const fell = ambushKills(trap.men, road.a, styleA, set.surprise && inTheDark(s, trap.road), p);
      road.a -= fell;
      lostA += fell;
      s.aSpirit = Math.max(1, s.aSpirit - p.ambush.spirit);
      set.ambushed?.push({ road: trap.road, lost: fell });
    }
    // VB-2d: first the ship, then the field gun.
    if (first && s.salvo && s.roads[CENTRE]!.d > 0) {
      const gate = s.roads[CENTRE]!;
      const fell = Math.min(gate.d, Math.round(p.guns.kill * salvoFelt(s, p)));
      gate.d -= fell;
      lostD += fell;
      set.guns?.push({ what: 'salvo', fell });
    }
    const shot = fireGun(s, set, p);
    if (shot) {
      lostD += shot.fell;
      set.guns?.push(shot);
    }
    s.roads.forEach((road, i) => {
      if (road.a <= 0 || road.d <= 0) return;
      if (first && i === CENTRE && (s.grape ?? kind.cannon) && !(s.salvo && s.salvo >= p.guns.silence) && !surprisedOn(i) && !(kind.gate && set.gateOpen)) {
        const grape = Math.min(road.a, Math.round(Math.min(road.a, roadWidth(i, p, sideOf(s, i))) * p.cannonShare));
        road.a -= grape;
        lostA += grape;
      }
      const means = meansAgainst(road.means, s.arms);
      const behind = s.behind?.road === i;
      let defence = behind || s.bare === i ? 1 : coverNow(s, i, means, set.gateOpen, p);
      if (behind) defence *= LAND.backFactor;
      if (first && sideOf(s, i) === 'bush') defence *= p.forestFactor; // out of the bushes: few shots at them
      if (trap?.road === i) defence = 1 + (defence - 1) * p.ambush.cover; // they stand before the barricade, not behind it
      if (first) defence *= smokeOn(s, i, p);
      if (first && road.means === 'smoke') defence *= p.smokeFactor;
      if (first && means === 'fire') s.fires++;
      const gunners = s.gun?.road === i && road.a > p.guns.crew ? p.guns.crew : 0; // they stand at the gun, not in the line
      const left = clash(road.a - gunners, road.d, roadWidth(i, p, sideOf(s, i)), defence, behind, surprisedOn(i) ? p.surpriseFactor : 1);
      road.a = left.a + gunners;
      road.d = left.d;
    });
    delete s.behind;
  } else {
    const left = clash(s.square.a, s.square.d, p.widthSquare, p.cartsBonus);
    s.square.a = left.a;
    s.square.d = left.d;
  }
  s.lostA += lostA;
  s.lostD += lostD;
  spirits(s, lostA, lostD, menA, menD);
  arrive(s);
  if (s.phase === 'roads') {
    if (breakThrough(s, roll, p) === 0) {
      for (const road of s.roads) {
        if (road.a > 0 && road.d > 0 && !road.repelled && road.a <= p.repelledShare * road.aStart) {
          road.repelled = true;
          s.aSpirit = Math.max(0, s.aSpirit - p.repelledSpirit);
        }
      }
      if (s.gun) {
        // Thrown back: the gun stays where it is, and is theirs.
        const mine = s.roads[s.gun.road]!;
        if (mine.repelled || mine.a <= 0) {
          delete s.gun;
          set.guns?.push({ what: 'lost', fell: 0 });
        } else s.gun.ready = true;
      }
      moveIdle(s);
      walkTrail(s, set, roll);
    }
    if (s.round > 1) delete s.ambush;
  }
  delete s.straw; // VB-2f: now all have seen what they are
  stepRelief(s, set, roll, p);
  return judge(s, p);
}

/** Has it ended? (After a round.) */
export function judge(s: Assault, p: AssaultParams = ASSAULT): AssaultEnd {
  const kind = p.kinds[s.kind];
  const ashore = attackersAshore(s);
  if (ashore <= 0 || s.aSpirit <= 0) return 'lost';
  if (s.phase === 'square') {
    if (s.square.d <= p.brokenShare * s.defStart || s.dSpirit <= 0) {
      if (kind.citadel === 'none' || s.square.d < p.citadelMin) return 'won';
      s.square.a += s.coming.reduce((n, g) => n + g.men, 0);
      s.coming = [];
      s.phase = 'citadel';
      return 'next';
    }
    if (ashore <= p.brokenShare * s.sent) return 'lost';
  } else if (s.dSpirit <= 0) {
    return 'won';
  } else if (s.roads.every((r) => r.a <= 0 || r.repelled) && s.coming.length === 0 && !s.trail) {
    return 'lost';
  }
  return s.round >= kind.maxRounds ? 'lost' : 'next';
}
