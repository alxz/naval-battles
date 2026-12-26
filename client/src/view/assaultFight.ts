// VB-1c: the battle for a village as a little play. The rules are done already (sim/assault.ts gave one line of numbers for the
// round); here little men act them out: they run up the roads, fire, throw their pots and grenades, fight at the barricades, fall,
// break through to the square or run back. Pure (no Phaser): scenes/AssaultField.ts only draws `men` and `fx` and plays `sounds`.
// All places are pixels of the accepted sketch, 640 x 330 (tools/make_village_field.py).
import { hashUnit } from '../sim/renegade';
import type { AssaultKind, AssaultMeans, GunNews, WaveStyle } from '../sim/types';
import { figures } from './assaultView';
import type { WoodParty } from './assaultView';
import { arcAt } from './boardFx';

export interface P {
  x: number;
  y: number;
}
export type FightPhase = 'beach' | 'roads' | 'square' | 'citadel';
export type ManPose = 'sabre' | 'musket' | 'axe' | 'chop' | 'pike' | 'lie';
export type FightSound = 'musket' | 'roar' | 'steel' | 'cannon' | 'bs-grenade' | 'bs-fire' | 'bs-chop' | 'bs-agh-1' | 'bs-agh-2' | 'bs-agh-3' | 'bs-agh-4';

/** VB-2b: 'road' in front of the barricade as ever; 'wood' among the trees; 'side' come out of them; 'back' behind the guard. */
export type Spot = 'road' | 'wood' | 'side' | 'back';

export interface Man {
  side: 'a' | 'd';
  group: number; // 0 left, 1 centre, 2 right, 3 square, 4 on the way
  kind: number; // which little man (3 = an officer)
  pose: ManPose;
  x: number;
  y: number;
  path: P[];
  fights: boolean;
  leaves: boolean; // gone when he gets there
  spot: Spot; // VB-2b: where he fights
  seed: number;
}

export interface Fx {
  type: 'flash' | 'puff' | 'boom' | 'spark' | 'chip' | 'pot';
  x: number;
  y: number;
  age: number;
  life: number;
  r: number;
  dark: boolean;
  to?: P;
}

/** One round to act out: figures of men on each road before and after, as the screen knows them. */
export interface RoundShow {
  round: number;
  phase: 'roads' | 'square' | 'citadel';
  next: 'roads' | 'square' | 'citadel';
  aStyle: WaveStyle;
  dStyle: WaveStyle;
  beforeA: readonly number[];
  beforeD: readonly number[];
  afterA: readonly number[];
  afterD: readonly number[];
  lostA: number;
  lostD: number;
  means: readonly AssaultMeans[];
  repelled: readonly boolean[];
  end: 'next' | 'won' | 'terms' | 'lost';
  wood?: WoodParty; // VB-2b: where the forest party is after the round
  ambush?: number; // VB-2c: on this road men rose from the bushes
  guns?: readonly GunNews[]; // VB-2d: what the ship and the field gun did
  gun?: number; // VB-2d: the road of the field gun (-1: none)
  grape?: boolean; // VB-2d: the gun at the gate fires
}

/** The moments of a round, seconds. */
export const FIGHT_T = { shoot: 0.45, thrown: 0.35, lands: 1, clash: 1.35, over: 3.2, done: 3.9, moved: 6 } as const;
const SPEED = 62; // pixels a second
const FALLEN_MAX = 18;
const ROADS: readonly (readonly P[])[] = [
  [{ x: 178, y: 300 }, { x: 150, y: 262 }, { x: 120, y: 226 }, { x: 122, y: 186 }, { x: 150, y: 150 }, { x: 226, y: 122 }],
  [{ x: 320, y: 300 }, { x: 320, y: 240 }, { x: 320, y: 186 }, { x: 320, y: 126 }],
  [{ x: 462, y: 300 }, { x: 490, y: 262 }, { x: 522, y: 226 }, { x: 518, y: 186 }, { x: 490, y: 150 }, { x: 414, y: 122 }],
];
const FENCE_Y = 186;
/** Where a road is barred: the things that burn. */
export const BARS: readonly P[] = [{ x: 121, y: 184 }, { x: 320, y: 186 }, { x: 517, y: 184 }];
const DOOR: Record<AssaultKind, P> = { hamlet: { x: 320, y: 84 }, stockade: { x: 320, y: 80 }, garrison: { x: 283, y: 103 } };
const WINDOWS: Record<AssaultKind, readonly P[]> = {
  hamlet: [],
  stockade: [{ x: 299, y: 62 }, { x: 339, y: 62 }],
  garrison: [{ x: 313, y: 76 }, { x: 331, y: 76 }, { x: 349, y: 76 }],
};

/** Ranks of `n` men round a point; `down` = the later rows stand lower on the screen. */
export function ranks(c: P, n: number, perRow: number, down: 1 | -1): P[] {
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - row * perRow);
    return { x: c.x + (i - row * perRow - (inRow - 1) / 2) * 13 + (row % 2) * 4, y: c.y + down * row * 9 };
  });
}

/** Where a group stands. */
export function homes(side: 'a' | 'd', group: number, phase: FightPhase, n: number, kind: AssaultKind): P[] {
  const xs = [122, 320, 518];
  if (side === 'a') {
    if (phase === 'beach') return ranks({ x: [178, 320, 462][group] ?? 320, y: 292 }, n, 8, 1);
    if (group === 3) {
      const near = phase === 'citadel';
      const right = Math.ceil(n * 0.4);
      const left = Math.floor((n - right) / 2);
      return [...ranks({ x: near ? 402 : 408, y: 130 }, right, 4, 1), ...ranks({ x: near ? 246 : 232, y: 134 }, left, 4, 1), ...ranks({ x: 322, y: near ? 124 : 142 }, n - right - left, 6, 1)];
    }
    if (group === 4) return ranks({ x: 320, y: 262 }, n, 8, 1);
    return ranks({ x: xs[group] ?? 320, y: 230 }, n, group === 1 ? 6 : 4, 1);
  }
  if (group === 3) return ranks({ x: 318, y: 120 }, n, 7, -1);
  if (group === 1) {
    if (kind === 'hamlet') return ranks({ x: 318, y: 162 }, n, 5, -1);
    // Behind the palisade on both sides of the gate, only the heads over it; the officer on the gate.
    return Array.from({ length: n }, (_, i) => (i === 0 ? { x: 320, y: 150 } : i % 2 === 1 ? { x: 258 - 7 * (i - 1), y: 168 } : { x: 382 + 7 * (i - 2), y: 168 }));
  }
  return ranks({ x: xs[group] ?? 320, y: 162 }, n, 4, -1);
}

/** VB-2b: where the men of a forest party stand: among the trees, at the edge of the wood, or behind the guard of a road. */
export function woodHomes(spot: Spot, road: number, n: number): P[] {
  const left = road === 0;
  if (spot === 'wood') return Array.from({ length: n }, (_, i) => ({ x: 320 + (left ? -1 : 1) * (294 - (i % 3) * 17 - (Math.floor(i / 3) % 2) * 8), y: 150 + Math.floor(i / 3) * 13 }));
  if (spot === 'side') return ranks({ x: left ? 72 : 568, y: 150 }, n, 3, 1);
  return ranks({ x: [122, 320, 518][road] ?? 320, y: road === 1 ? 130 : 134 }, n, 5, -1);
}

/** VB-2d: where the field gun stands: in its boat's place on the beach, then on its road beside the men. */
export const gunPlace = (road: number, onBeach: boolean): P => (onBeach ? { x: homes('a', road, 'beach', 1, 'hamlet')[0]!.x + (road === 2 ? -58 : 58), y: 288 } : { x: [170, 366, 470][road] ?? 366, y: 246 });
/** VB-2d: the gun of the village before its gate. */
export const GATE_GUN: P = { x: 352, y: 204 };

/** VB-2c: the bushes where an ambush lies. */
const AMBUSH_AT = [{ x: 84, y: 232, w: 60 }, { x: 320, y: 236, w: 170 }, { x: 556, y: 232, w: 60 }] as const;

/** VB-2b: from the beach round through the trees; out of them past the houses. */
function woodRoute(from: P, to: P, spot: Spot): P[] {
  const left = (Math.abs(from.x - 320) > Math.abs(to.x - 320) ? from : to).x < 320; // the forest is where one of the two places is far out
  const X = (x: number): number => (left ? x : 640 - x);
  if (from.y > FENCE_Y) return [{ x: X(96), y: 278 }, { x: X(44), y: 236 }, to];
  return spot === 'wood' || Math.abs(from.x - to.x) < 60 ? [to] : [{ x: X(74), y: 122 }, { x: X(150), y: 132 }, to];
}

/** The way from one place to another: across the fence only by a road. */
export function route(from: P, to: P, broken: number): P[] {
  const outside = (p: P): boolean => p.y > FENCE_Y - 2;
  const roadOf = (p: P): number => (p.x < 220 ? 0 : p.x > 420 ? 2 : 1);
  if (outside(from) === outside(to)) return [to];
  const road = ROADS[broken >= 0 ? broken : roadOf(outside(from) ? from : to)]!;
  const cut = road.findIndex((p) => p.y <= FENCE_Y);
  const over = road.slice(cut);
  const near = road[cut - 1]!;
  return outside(from) ? [...(from.y > near.y || Math.abs(from.x - near.x) > 40 ? [near] : []), ...over.slice(0, -1), to] : [...[...over].reverse().slice(1), near, to];
}

/** How many figures fall in each group: the losses of the round, shared as they fell. */
export function fallen(before: readonly number[], after: readonly number[], lost: number, standing: readonly number[]): number[] {
  const total = before.reduce((s, n) => s + n, 0);
  if (lost <= 0 || total <= 0) return standing.map(() => 0);
  const diff = before.map((n, i) => n - (after[i] ?? 0));
  const asIs = diff.every((d) => d >= 0) && diff.reduce((s, d) => s + d, 0) === lost;
  const out = standing.map((n, i) => {
    const men = before[i] ?? 0;
    return men <= 0 ? 0 : Math.min(n, Math.round(((asIs ? diff[i]! : (lost * men) / total) * n) / men));
  });
  if (!out.some((n) => n > 0)) {
    const most = standing.indexOf(Math.max(...standing));
    if ((standing[most] ?? 0) > 0) out[most] = 1; // somebody fell: it must be seen
  }
  return out;
}

/** The road that gave way: where the attack was the strongest against the watch. */
export function brokenRoad(beforeA: readonly number[], beforeD: readonly number[]): number {
  let best = -1;
  let most = 0;
  for (let i = 0; i < 3; i++) {
    const k = (beforeA[i] ?? 0) / ((beforeD[i] ?? 0) + 1);
    if (k > most) {
      best = i;
      most = k;
    }
  }
  return best;
}

export class AssaultFight {
  men: Man[] = [];
  fx: Fx[] = [];
  sounds: { key: FightSound; x: number; loud: number }[] = [];
  /** Which bars burn (seconds they have burnt) and which are burnt or broken down. */
  burning: (number | null)[] = [null, null, null];
  broken = [false, false, false];
  time = 0;
  private kind: AssaultKind = 'hamlet';
  private village = -1;
  private peace = false; // the battle is won: your men walk by the broken road, not through the gate
  private cues: { at: number; act: () => void }[] = [];
  private playTime = -1;
  private playEnd = 0;
  private rnd = 0;
  private way = -1; // the road all take to the square
  phase: FightPhase = 'beach'; // where the men stand now: the camera follows

  reset(kind: AssaultKind, villageId = -1): void {
    this.village = villageId;
    this.peace = false;
    this.men = [];
    this.fx = [];
    this.sounds = [];
    this.cues = [];
    this.burning = [null, null, null];
    this.broken = [false, false, false];
    this.kind = kind;
    this.playTime = -1;
    this.way = -1;
    this.phase = 'beach';
  }

  /** The battle at this village has just been won here: the men of the storm become its garrison. Else a village at peace. */
  settle(villageId: number, kind: AssaultKind): void {
    const winners = this.men.filter((m) => m.pose !== 'lie' && m.side === 'a' && !m.leaves);
    if (this.village !== villageId || winners.length === 0) {
      this.reset(kind, villageId);
      return;
    }
    this.men = winners;
    this.peace = true;
    for (const m of this.men) Object.assign(m, { side: 'd', group: 3, path: [], fights: false, spot: 'road' });
    this.burning = [null, null, null];
    this.playTime = -1;
    this.cues = [];
    this.kind = kind;
    this.phase = 'roads';
  }

  get playing(): boolean {
    return this.playTime >= 0;
  }

  /** Seconds into the round being shown (0 when none is). */
  get at(): number {
    return Math.max(0, this.playTime);
  }

  private roll(): number {
    this.rnd++;
    return hashUnit(17, this.rnd, 3);
  }

  /** The men stand where the numbers say. New men appear in their places; men of other groups run there. */
  place(a: readonly number[], d: readonly number[], phase: FightPhase, gateOpen = false, repelled: readonly boolean[] = [], wood?: WoodParty): void {
    this.phase = phase;
    if (gateOpen) this.broken[1] = true;
    const put = (side: 'a' | 'd', counts: readonly number[]): void => {
      const mine = this.men.filter((m) => m.side === side && m.pose !== 'lie' && !m.leaves);
      const pool: Man[] = [];
      const kept: Man[][] = [0, 1, 2, 3].map((g) => {
        const here = mine.filter((m) => m.group === g);
        const want = figures(counts[g] ?? 0, g === 3 ? 18 : 12);
        pool.push(...here.splice(want));
        return here;
      });
      pool.push(...mine.filter((m) => m.group > 3));
      kept.forEach((here, g) => {
        const want = side === 'd' && phase === 'citadel' ? 0 : figures(counts[g] ?? 0, g === 3 ? 18 : 12);
        while (here.length > want) pool.push(here.pop()!);
        const at = homes(side, g, phase, want, this.kind);
        // VB-2b: the forest party has places of its own; the men in the back stand for their share of the group.
        const spots: Spot[] = at.map(() => 'road');
        if (side === 'a' && phase === 'roads' && wood) {
          const count = counts[g] ?? 0;
          const n = wood.walking === g || wood.bare === g ? want : wood.behind?.road === g ? Math.min(want, Math.max(1, Math.round((want * wood.behind.men) / Math.max(1, count)))) : 0;
          const spot: Spot = wood.walking === g ? 'wood' : wood.bare === g ? 'side' : 'back';
          woodHomes(spot, g, n).forEach((p, i) => {
            at[want - n + i] = p;
            spots[want - n + i] = spot;
          });
        }
        for (let i = 0; i < want; i++) {
          const spot = spots[i]!;
          // Those who come out of the trees are the men who went in.
          const from = spot === 'back' ? pool.findIndex((x) => x.spot === 'wood') : -1;
          let m = here[i] ?? (from >= 0 ? pool.splice(from, 1)[0] : pool.shift());
          const to = side === 'a' && phase === 'roads' && repelled[g] ? { x: at[i]!.x, y: at[i]!.y + 32 } : at[i]!; // thrown back: further down the road
          if (!m) {
            m = { side, group: g, kind: 0, pose: 'sabre', x: to.x, y: to.y, path: [], fights: false, leaves: false, spot, seed: Math.floor(this.roll() * 1000) };
            m.kind = i === 0 && want > 3 ? 3 : m.seed % 3;
            this.men.push(m);
          }
          m.group = g;
          m.fights = false;
          m.pose = this.idle(m, i);
          const was = m.spot;
          m.spot = spot;
          if (Math.hypot(m.x - to.x, m.y - to.y) > 1) m.path = spot !== 'road' || (was !== 'road' && phase !== 'beach') ? woodRoute(m, to, spot) : route(m, to, side === 'a' || this.peace ? this.way : -1);
        }
      });
      // Those left over: yours are on their way to the others; theirs run into the strong house or the woods.
      const over = homes('a', 4, 'roads', pool.length, this.kind);
      pool.forEach((m, i) => {
        m.group = 4;
        m.spot = 'road';
        m.fights = false;
        if (side === 'a' && phase !== 'beach') m.path = route(m, over[i]!, this.way);
        else {
          m.leaves = true;
          m.path = route(m, side === 'a' ? { x: m.x, y: 300 } : DOOR[this.kind], -1);
        }
      });
    };
    put('a', a);
    put('d', d);
  }

  private idle(m: Man, i: number): ManPose {
    if (m.kind === 3) return 'sabre';
    if (m.side === 'a') return i % 3 === 1 ? 'musket' : 'sabre';
    if (m.group === 1 && this.kind !== 'hamlet') return 'musket'; // over the palisade
    return this.kind === 'hamlet' ? 'pike' : i % 2 === 0 ? 'pike' : 'musket';
  }

  private cue(at: number, act: () => void): void {
    this.cues.push({ at, act });
  }

  private hear(key: FightSound, x: number, loud: number): void {
    this.sounds.push({ key, x, loud });
  }

  private puff(x: number, y: number, r: number, life = 2.6, dark = false): void {
    this.fx.push({ type: 'puff', x, y, age: 0, life, r, dark });
  }

  private shot(m: Man, loud: boolean): void {
    if (m.pose === 'lie') return;
    const dir = m.side === 'a' ? 1 : -1;
    const x = m.x + dir * 13;
    const y = m.y - 8;
    this.fx.push({ type: 'flash', x, y, age: 0, life: 0.14, r: 5, dark: false });
    this.puff(x + dir * 3, y - 1, 4 + this.roll() * 2);
    if (loud) this.hear('musket', x, 0.5);
  }

  /** Acts a round out. The men must stand as before it (place). */
  play(r: RoundShow): void {
    this.cues = [];
    this.playTime = 0;
    const moved = r.next !== r.phase || r.end !== 'next';
    this.playEnd = moved ? FIGHT_T.moved : FIGHT_T.done;
    const up = (side: 'a' | 'd'): Man[] => this.men.filter((m) => m.side === side && m.pose !== 'lie' && !m.leaves && m.group < 4);
    const A = up('a');
    const D = up('d');
    if (r.end === 'terms') {
      this.playEnd = 1.5;
      this.cue(0.3, () => this.hear('roar', 320, 0.4));
      return;
    }
    const poseOf = (style: WaveStyle, m: Man): ManPose => (m.kind === 3 ? 'sabre' : style === 'volley' ? 'musket' : style === 'hold' ? 'pike' : 'sabre');
    for (const m of A) m.pose = poseOf(r.aStyle, m);
    for (const m of D) m.pose = m.group === 1 && this.kind !== 'hamlet' && m.kind !== 3 ? 'musket' : poseOf(r.dStyle, m);
    // --- running up ---
    const walks = (g: number): boolean => A.some((m) => m.group === g && m.spot === 'wood');
    const busy = (m: Man): boolean => m.spot !== 'wood' && !(m.side === 'd' && walks(m.group)) && (m.group === 3 || (r.beforeD[m.group] ?? 0) > 0);
    for (const m of A) {
      if (m.spot === 'wood') continue; // quiet among the trees
      const wait = r.aStyle === 'volley' ? FIGHT_T.clash - 0.1 : r.aStyle === 'hold' ? 0.5 : 0;
      this.cue(wait + this.roll() * 0.2, () => {
        const to = r.phase === 'roads' ? { x: m.x + (this.roll() - 0.5) * 6, y: m.y - 31 } : { x: m.x + Math.sign(320 - m.x) * (Math.abs(m.x - 320) > 30 ? 24 : 0), y: m.y - 7 };
        if (r.phase === 'citadel') to.y = m.y - 12;
        if (m.spot === 'back') to.y = m.y + 9; // down on the guard's back
        if (m.spot === 'side') Object.assign(to, { x: m.x + (m.x < 320 ? 26 : -26), y: m.y });
        if (m.path.length === 0) m.path = [to]; // those still on their way run on
      });
      this.cue(FIGHT_T.clash, () => (m.fights = busy(m)));
    }
    for (const m of D) {
      if (r.dStyle === 'rush') this.cue(0.5 + this.roll() * 0.3, () => (m.path = [{ x: m.x, y: m.y + (r.phase === 'roads' ? (m.group === 1 && this.kind !== 'hamlet' ? 0 : 14) : 9) }]));
      if (!walks(m.group) || r.phase !== 'roads') this.cue(FIGHT_T.clash, () => (m.fights = true));
    }
    this.gunfire(r);
    if (r.ambush !== undefined) {
      const at = AMBUSH_AT[r.ambush]!;
      for (let i = 0; i < 9; i++) {
        this.cue(0.12 + this.roll() * 0.4, () => {
          const x = at.x + (this.roll() - 0.5) * at.w;
          const y = at.y + (this.roll() - 0.5) * 34;
          this.fx.push({ type: 'flash', x, y, age: 0, life: 0.16, r: 5, dark: false });
          this.puff(x, y - 2, 5 + this.roll() * 2);
          if (i % 3 === 0) this.hear('musket', x, 0.8);
        });
      }
    }
    if (r.aStyle === 'rush' || r.dStyle === 'rush') this.cue(0.15, () => this.hear('roar', 320, 0.6));
    // --- firing: a volley is every man at once; else a few single shots ---
    const fire = (men: Man[], all: boolean, from: number): void => {
      men.filter((m, i) => m.kind !== 3 && busy(m) && (all || i % 3 === 1)).forEach((m, i) => {
        const at = from + (all ? this.roll() * 0.25 : this.roll() * 0.8);
        if (!all) this.cue(at - 0.2, () => m.pose !== 'lie' && (m.pose = 'musket'));
        this.cue(at, () => this.shot(m, i % 2 === 0));
      });
    };
    fire(D, r.dStyle === 'volley', FIGHT_T.shoot);
    fire(A, r.aStyle === 'volley', FIGHT_T.shoot + 0.2);
    if (r.phase === 'citadel') {
      for (const [i, w] of WINDOWS[this.kind].entries()) {
        for (const at of [0.5, 1.5, 2.4]) {
          this.cue(at + i * 0.17, () => {
            this.fx.push({ type: 'flash', x: w.x, y: w.y, age: 0, life: 0.16, r: 6, dark: false });
            this.puff(w.x, w.y + 3, 5);
            this.hear('musket', w.x, 0.5);
          });
        }
      }
      for (const at of [1.2, 1.7, 2.2, 2.7]) this.cue(at, () => this.chips(DOOR[this.kind]));
    }
    // --- what they carry ---
    if (r.phase === 'roads') for (let g = 0; g < 3; g++) if ((r.beforeA[g] ?? 0) > 0 && A.some((m) => m.group === g && m.spot === 'road')) this.carry(g, r.means[g] ?? 'axes', r.round);
    // --- sword against sword ---
    const places = r.phase === 'roads' ? [0, 1, 2].filter((g) => !walks(g) && (r.beforeA[g] ?? 0) > 0 && (r.beforeD[g] ?? 0) > 0).map((g) => ({ x: BARS[g]!.x, y: 178 })) : [{ x: 372, y: 124 }, { x: 266, y: 126 }];
    for (let t = FIGHT_T.clash; t < FIGHT_T.over; t += 0.16) {
      this.cue(t, () => {
        const p = places[Math.floor(this.roll() * places.length)];
        if (p) this.fx.push({ type: 'spark', x: p.x + (this.roll() - 0.5) * 50, y: p.y + (this.roll() - 0.5) * 14, age: 0, life: 0.18, r: 3, dark: false });
      });
    }
    if (places.length > 0) for (const at of [1.4, 2, 2.6]) this.cue(at, () => this.hear('steel', places[Math.floor(this.roll() * places.length)]!.x, 0.5));
    // --- the fallen ---
    const quiet = (x: readonly number[]): number[] => x.map((n, g) => (r.phase === 'roads' && walks(g) ? 0 : n)); // nobody falls in the forest
    this.falls(A, quiet(r.beforeA), quiet(r.afterA), r.lostA);
    this.falls(D, r.beforeD, r.afterD, r.lostD);
    // --- how it ended ---
    this.cue(FIGHT_T.over, () => {
      for (const m of this.men) m.fights = false;
      if (r.phase === 'roads' && (r.next !== 'roads' || r.end === 'won')) {
        this.way = brokenRoad(quiet(r.beforeA), r.beforeD);
        if (this.way >= 0) this.broken[this.way] = true;
        this.hear('roar', BARS[this.way]?.x ?? 320, 0.6);
        this.chips(BARS[this.way] ?? BARS[1]!);
      }
      const total = (x: readonly number[]): number => x.reduce((s, n) => s + n, 0);
      if (r.end === 'won') this.place([0, 0, 0, total(r.afterA)], [0, 0, 0, 0], 'square');
      else if (r.end === 'lost') {
        this.place([0, 0, 0, 0], r.afterD, r.next);
        for (const m of this.men) if (m.side === 'a' && m.pose !== 'lie') Object.assign(m, { leaves: true, path: route(m, { x: m.x, y: 304 }, this.way) });
      } else {
        this.place(r.afterA, r.afterD, r.next, false, r.repelled, r.wood);
      }
    });
  }

  /** VB-2d: the broadside, the field gun and the gun at the gate. */
  private gunfire(r: RoundShow): void {
    const bang = (at: number, from: P, to: P | null, loud: number): void => {
      this.cue(at, () => {
        const up = to ? Math.sign(to.y - from.y) : 1;
        this.fx.push({ type: 'flash', x: from.x, y: from.y + up * 9, age: 0, life: 0.18, r: 8, dark: false });
        for (let i = 0; i < 3; i++) this.puff(from.x + (this.roll() - 0.5) * 14, from.y + up * (10 + i * 7), 7 + i, 3.2);
        this.hear('cannon', from.x, loud);
      });
      if (!to) return;
      this.cue(at + 0.12, () => {
        this.fx.push({ type: 'boom', x: to.x, y: to.y, age: 0, life: 0.35, r: 0.8, dark: false });
        this.puff(to.x, to.y, 8, 3, true);
        this.chips(to);
      });
    };
    for (const g of r.guns ?? []) {
      if (g.what === 'salvo') {
        // From the sea: balls strike the gate and the palisade one after the other.
        [[-14, -6], [18, 0], [-46, -2], [4, -14], [52, -4], [-4, 4]].forEach(([dx, dy], i) => {
          this.cue(0.05 + i * 0.11, () => {
            const p = { x: 320 + dx!, y: BARS[1]!.y - 8 + dy! };
            this.fx.push({ type: 'boom', x: p.x, y: p.y, age: 0, life: 0.4, r: 1, dark: false });
            this.puff(p.x, p.y, 9, 3.4, i % 2 === 0);
            this.chips(p);
            if (i % 2 === 0) this.hear('cannon', 320 + dx!, 0.8);
          });
        });
      } else if ((g.what === 'gate' || g.what === 'grape') && r.gun !== undefined && r.gun >= 0) {
        const bar = BARS[r.gun]!;
        bang(0.3, gunPlace(r.gun, false), { x: bar.x, y: bar.y - 8 }, 0.9);
        if (g.what === 'gate') this.cue(0.5, () => (this.broken[1] = true));
      }
    }
    if (r.grape) bang(0.35, GATE_GUN, null, 0.9);
  }

  private carry(g: number, means: AssaultMeans, round: number): void {
    const bar = BARS[g]!;
    const gate = g === 1 && this.kind !== 'hamlet';
    const throwAt = (at: number, dx: number, act: (p: P) => void): void => {
      const to = { x: bar.x + dx, y: bar.y - (gate ? 8 : 14) };
      this.cue(at, () => this.fx.push({ type: 'pot', x: bar.x + dx - 14, y: bar.y + 40, age: 0, life: FIGHT_T.lands - FIGHT_T.thrown, r: 3, dark: false, to }));
      this.cue(at + FIGHT_T.lands - FIGHT_T.thrown, () => act(to));
    };
    if (means === 'axes') {
      for (const at of [1.2, 1.6, 2, 2.4]) {
        this.cue(at + g * 0.09, () => {
          this.chips(bar);
          this.hear('bs-chop', bar.x, 0.4);
        });
      }
      this.cue(FIGHT_T.clash - 0.2, () => this.men.filter((m) => m.side === 'a' && m.group === g && m.pose !== 'lie' && m.kind !== 3).slice(0, 3).forEach((m) => (m.pose = 'axe')));
    }
    if (round > 1) return;
    if (means === 'smoke') {
      [-24, 0, 24].forEach((dx, i) =>
        throwAt(FIGHT_T.thrown + i * 0.12, dx, (p) => {
          for (let k = 0; k < 2; k++) this.puff(p.x + (k - 0.5) * 12, p.y + 14 - k * 9, 9, 3.4 + k * 0.4);
        }),
      );
    } else if (means === 'grenades') {
      [-14, 12, 0].forEach((dx, i) =>
        throwAt(FIGHT_T.thrown + i * 0.28, dx, (p) => {
          this.fx.push({ type: 'boom', x: p.x, y: p.y, age: 0, life: 0.35, r: 1, dark: false });
          this.puff(p.x, p.y, 9, 3.2);
          this.puff(p.x - 8, p.y + 3, 6, 2.8, true);
          this.hear('bs-grenade', p.x, 0.6);
        }),
      );
    } else if (means === 'fire') {
      [-12, 10].forEach((dx, i) =>
        throwAt(FIGHT_T.thrown + i * 0.2, dx, () => {
          if (this.burning[g] === null) this.hear('bs-fire', bar.x, 0.6);
          this.burning[g] ??= 0;
        }),
      );
    } else if (means === 'powder') {
      this.cue(FIGHT_T.lands + 0.1, () => {
        for (const [dx, dy, k] of [[0, -8, 1.7], [-18, 2, 1], [18, 0, 1.1]] as [number, number, number][]) this.fx.push({ type: 'boom', x: bar.x + dx, y: bar.y + dy, age: 0, life: 0.45, r: k, dark: false });
        for (let i = 0; i < 6; i++) this.puff(bar.x + (i - 2.5) * 13, bar.y - 6 - (i % 2) * 12, 11, 3.8, i % 2 === 0);
        this.chips(bar);
        this.chips(bar);
        this.broken[g] = true;
        this.hear('cannon', bar.x, 0.9);
      });
    }
  }

  private chips(p: P): void {
    for (let i = 0; i < 5; i++) this.fx.push({ type: 'chip', x: p.x + (this.roll() - 0.5) * 30, y: p.y - 6 - this.roll() * 8, age: 0, life: 0.5, r: (this.roll() - 0.5) * 60, dark: false });
  }

  private falls(men: Man[], before: readonly number[], after: readonly number[], lost: number): void {
    const n = fallen(before, after, lost, [0, 1, 2, 3].map((g) => men.filter((m) => m.group === g).length));
    n.forEach((k, g) => {
      const here = men.filter((m) => m.group === g);
      // The officer falls last.
      const list = [...here].sort((x, y) => Number(x.kind === 3) - Number(y.kind === 3) || hashUnit(x.seed, 5, 1) - hashUnit(y.seed, 5, 1)).slice(0, k);
      list.forEach((m, i) => {
        const at = FIGHT_T.lands + ((FIGHT_T.over - 0.2 - FIGHT_T.lands) * (i + 0.5 + this.roll() * 0.4)) / Math.max(1, k + 0.4);
        this.cue(at, () => {
          m.pose = 'lie';
          m.path = [];
          m.fights = false;
          if (i < 2) this.hear((['bs-agh-1', 'bs-agh-2', 'bs-agh-3', 'bs-agh-4'] as const)[(m.seed + i) % 4]!, m.x, 0.45);
        });
      });
    });
  }

  update(dt: number): void {
    this.time += dt;
    if (this.playTime >= 0) {
      this.playTime += dt;
      const due = this.cues.filter((c) => c.at <= this.playTime).sort((x, y) => x.at - y.at);
      this.cues = this.cues.filter((c) => c.at > this.playTime);
      for (const c of due) c.act();
      if (this.playTime >= this.playEnd) this.playTime = -1;
    }
    for (const m of this.men) {
      let left = (this.playTime >= 0 || this.phase !== 'beach' ? SPEED : SPEED * 0.8) * dt * (m.path.length > 1 ? 2 : 1);
      while (left > 0 && m.path.length > 0) {
        const to = m.path[0]!;
        const d = Math.hypot(to.x - m.x, to.y - m.y);
        if (d <= left) {
          m.x = to.x;
          m.y = to.y;
          m.path.shift();
          left -= d;
        } else {
          m.x += ((to.x - m.x) / d) * left;
          m.y += ((to.y - m.y) / d) * left;
          left = 0;
        }
      }
    }
    this.men = this.men.filter((m) => !(m.leaves && m.path.length === 0));
    const lying = this.men.filter((m) => m.pose === 'lie');
    if (lying.length > FALLEN_MAX) {
      const gone = new Set(lying.slice(0, lying.length - FALLEN_MAX));
      this.men = this.men.filter((m) => !gone.has(m));
    }
    this.burning = this.burning.map((b, g) => {
      if (b === null) return null;
      // A fire smokes as long as it burns; after some seconds the bar is black.
      if (Math.floor((b + dt) / 0.45) > Math.floor(b / 0.45)) this.puff(BARS[g]!.x + (this.roll() - 0.5) * 20, BARS[g]!.y - 26, 6, 3, true);
      if (b + dt > 3 && !(g === 1 && this.kind !== 'hamlet')) this.broken[g] = true;
      return b + dt;
    });
    for (const f of this.fx) f.age += dt;
    this.fx = this.fx.filter((f) => f.age < f.life);
  }

  /** Where a man is drawn: he bobs when he runs and lunges when he fights. */
  drawn(m: Man): P & { pose: ManPose } {
    const p = { x: m.x, y: m.y, pose: m.pose };
    if (m.pose === 'lie') return p;
    const w = this.time * 11 + m.seed;
    if (m.path.length > 0) p.y -= Math.abs(Math.sin(w)) * 2.4;
    else if (m.fights) {
      const k = Math.max(0, Math.sin(w * 0.75));
      p.y += (m.side === 'a' ? -1 : 1) * k * 4;
      p.x += (m.side === 'a' ? 1 : -1) * k * 3;
      if (m.pose === 'axe' && k > 0.5) p.pose = 'chop';
    }
    return p;
  }

  /** A thrown pot or grenade on its way. */
  static potAt(f: Fx): P {
    return f.to ? arcAt(f, f.to, f.age / f.life, 26) : f;
  }
}
