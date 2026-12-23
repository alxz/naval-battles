// TAV-1 (your wish 22 Dec): what moves in the picture of the tavern. The waitress goes round the three tables (her back to us when she
// walks away, her face when she comes toward us), after two or three rounds leaves by the counter to the right, and comes back later.
// The keeper now and then draws a mug and sets it on the counter; after a while it is gone. Pure: a function of the seconds the room has
// been open. scenes/tavernStage.ts paints it over the layers of tools/make_tavern.py.

/** The picture, and where the old 216 x 360 room stands in it: all places below are in the room's own coordinates. */
export const VIEW_W = 312;
export const VIEW_H = 440;
export const ROOM_X = 48;
export const ROOM_Y = 40;
/** One cell of the waitress sheet and where her feet are in it (tools/make_tavern.py). */
export const WAITRESS_CELL = { w: 72, h: 132, footX: 40, footY: 128 };
/** Her walk, picture pixels a second, and how long she stands at a table. */
export const WALK_PXS = 22;
export const SERVE_S = 3.5;
export const AWAY_S = 9;

/** Where the feet of things are: what is lower on the screen is in front. */
export const DEPTH = { far: 228, right: 312, lady: 342, near: 344, front: 358 };

interface Spot {
  x: number;
  y: number;
  /** Seconds she stands here. */
  wait?: number;
  /** Her back to us while she stands. */
  back?: boolean;
}

const FAR: Spot = { x: 114, y: 240, wait: SERVE_S, back: true };
const RIGHT: Spot = { x: 122, y: 298, wait: SERVE_S };
const NEAR: Spot = { x: 124, y: 339, wait: SERVE_S };
const BAR: Spot = { x: 140, y: 226, wait: 1.2, back: true };
const DOOR: Spot = { x: VIEW_W, y: 234 }; // out of sight past the right edge

/** One round from the near table: up to the far one, down past the right one and back. */
const ROUND: readonly Spot[] = [FAR, RIGHT, NEAR];

/** A visit: in from the right, `rounds` rounds, to the counter and out. */
function visit(rounds: number): Spot[] {
  const path: Spot[] = [DOOR, { x: 150, y: 232 }];
  for (let i = 0; i < rounds; i++) path.push(...ROUND);
  path.push(BAR, DOOR);
  return path;
}

const VISITS: readonly Spot[][] = [visit(2), visit(3)];

const legSeconds = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, b.y - a.y) / WALK_PXS;

function visitSeconds(path: readonly Spot[]): number {
  return path.reduce((s, p, i) => s + (p.wait ?? 0) + (i > 0 ? legSeconds(path[i - 1]!, p) : 0), 0);
}

export interface Waitress {
  x: number;
  y: number;
  back: boolean;
  /** 0 standing, 1 and 2 the two steps. */
  frame: 0 | 1 | 2;
}

/** Where she is after `t` seconds; null while she is out of the room. She starts at her first table. */
export function waitressAt(t: number): Waitress | null {
  const lengths = VISITS.map((v) => visitSeconds(v) + AWAY_S);
  const start = legSeconds(VISITS[0]![0]!, VISITS[0]![1]!) + legSeconds(VISITS[0]![1]!, FAR) + 0.01; // (the room opens with her at the far table)
  let left = (t + start) % lengths.reduce((a, b) => a + b, 0);
  let n = 0;
  while (left >= lengths[n]!) left -= lengths[n++]!;
  const path = VISITS[n]!;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const walk = legSeconds(a, b);
    if (left < walk) {
      const k = left / walk;
      const dy = b.y - a.y;
      const dx = b.x - a.x;
      const back = dy < -Math.abs(dx) * 0.2; // away from us: we see her back
      return { x: Math.round(a.x + dx * k), y: Math.round(a.y + dy * k), back, frame: Math.floor(left * 4) % 2 === 0 ? 1 : 2 };
    }
    left -= walk;
    if (left < (b.wait ?? 0)) return { x: b.x, y: b.y, back: !!b.back, frame: 0 };
    left -= b.wait ?? 0;
  }
  return null; // away
}

export interface Keeper {
  pose: 'idle' | 'nod' | 'tap' | 'hold';
  /** A full mug stands on the counter. */
  mug: boolean;
}

/** His round of work: wait, turn to the barrel, bring the mug, set it down; after a while somebody takes it. */
export const KEEPER_S = 17;
export function keeperAt(t: number): Keeper {
  const s = t % KEEPER_S;
  // twice in his round he nods, two short dips of the head
  for (const from of [0.6, 12]) {
    const k = s - from;
    if ((k >= 0 && k < 0.45) || (k >= 0.8 && k < 1.25)) return { pose: 'nod', mug: s >= 7 && s < 14 };
  }
  if (s < 3) return { pose: 'idle', mug: false };
  if (s < 5.5) return { pose: 'tap', mug: false };
  if (s < 7) return { pose: 'hold', mug: false };
  return { pose: 'idle', mug: s < 14 };
}

/** The fiddler. By day he plays and rests; by night he plays a little, then lowers the fiddle and sleeps on his stool. */
export const TUNE_S = 14;
export const NIGHT_PLAY_S = 5;
export const NIGHT_SLEEP_S = 15;
/** 0 and 1: the two ends of the bow; 2: asleep. */
export function fiddlerAt(t: number, night = false): 0 | 1 | 2 {
  const s = t % (night ? NIGHT_PLAY_S + NIGHT_SLEEP_S : TUNE_S);
  if (night && s >= NIGHT_PLAY_S) return 2;
  return s < (night ? NIGHT_PLAY_S : 10) && Math.floor(s / 0.4) % 2 === 1 ? 1 : 0;
}

/** The candles on the tables: in which layer, and where the wick is (tools/make_tavern.py). */
export const CANDLES = [
  { layer: 'far', x: 56, y: 176 },
  { layer: 'right', x: 172, y: 260 },
  { layer: 'near', x: 58, y: 292 },
] as const;

export interface Flame {
  /** Height in pixels, 5..8. */
  h: number;
  /** The tip leans -1, 0 or 1 pixel. */
  lean: -1 | 0 | 1;
  /** How strongly it lights the table now, 0.7..1. */
  glow: number;
}

/** A candle flame twitching: a new shape about eight times a second, each candle on its own. No randomness: a hash of the time step. */
export function flameAt(candle: number, t: number): Flame {
  const step = Math.floor(t * 8);
  let n = (Math.imul(step + 1, 374761393) + Math.imul(candle + 1, 668265263)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  n = (n ^ (n >>> 16)) >>> 0;
  return { h: 5 + (n % 4), lean: (((n >>> 4) % 3) - 1) as -1 | 0 | 1, glow: 0.7 + ((n >>> 8) % 31) / 100 };
}

/** One guest at each table drinks now and then: 0 the mug on the table, 1 on the way, 2 at the lips. */
export const SIP_EVERY_S = [11, 14.5, 17] as const;
export function sipAt(table: 0 | 1 | 2, t: number): 0 | 1 | 2 {
  const s = (t + table * 4) % SIP_EVERY_S[table];
  if (s < 3 || s >= 5.6) return 0;
  return s < 3.4 || s >= 5.2 ? 1 : 2;
}

/** The game of dice at the right table: the cup is shaken in the hand, thrown, and the dice lie a while. */
export const DICE_S = 9;
export interface Dice {
  /** Pixels the shaken cup is off the hand. */
  shake: -2 | 0 | 2;
  /** The two faces on the table, or null while they are in the cup. */
  faces: [number, number] | null;
  /** Whose turn: 0 the player in front, 1 his mate behind the table. */
  who: 0 | 1;
}
export function diceAt(t: number): Dice {
  const s = t % DICE_S;
  const who = (Math.floor(t / DICE_S) % 2) as 0 | 1;
  if (s < 2.4) return { shake: Math.floor(s * 8) % 2 === 0 ? -2 : 2, faces: null, who };
  let n = Math.imul(Math.floor(t / DICE_S) + 7, 2654435761) >>> 0;
  n = (n ^ (n >>> 15)) >>> 0;
  return { shake: 0, faces: [1 + (n % 6), 1 + ((n >>> 8) % 6)], who };
}

/** By night the near table plays cards, then both drink, then cards again. */
export const CARDS_S = 13;
export interface Cards {
  /** 0 cards in hand, 1 the mugs on the way, 2 at the lips. */
  pose: 0 | 1 | 2;
  /** Cards laid face up on the table this round. */
  played: 0 | 1 | 2;
  round: number;
}
export function cardsAt(t: number): Cards {
  const s = t % CARDS_S;
  const round = Math.floor(t / CARDS_S);
  if (s < 8.6) return { pose: 0, played: s < 2.5 ? 0 : s < 5.5 ? 1 : 2, round };
  return { pose: s < 9 || (s >= 11.4 && s < 11.8) ? 1 : s < 11.4 ? 2 : 0, played: 0, round };
}

/** The ginger cat of the window sill: to and fro, sits a minute, to and fro, lies a minute. */
export const SILL = { left: 28, right: 96, y: 87 } as const;
export const CAT_PXS = 7;
export const CAT_REST_S = 60;
export interface Cat {
  x: number;
  y: number;
  /** A column of the cat sheet: 0 and 1 walking, 2 and 3 sitting, 4 and 5 lying; by night the two breaths of the sleeping sheet. */
  frame: number;
  /** He faces left (the sheet faces right). */
  mirrored: boolean;
}
/** By night he sleeps curled up on the counter, to the right of the keeper. */
export const CAT_BED = { x: 231, y: 149 } as const; // on the counter, right of the mug, well clear of the keeper
export const CAT_SLEEP_CELL = { w: 42, h: 28 } as const;
export function catAt(t: number, night = false): Cat {
  if (night) return { x: CAT_BED.x, y: CAT_BED.y, frame: t % 3.6 < 1.8 ? 0 : 1, mirrored: false }; // he breathes
  const leg = (SILL.right - SILL.left) / CAT_PXS;
  const walking = leg * 2; // right to left and back
  let s = t % ((walking + CAT_REST_S) * 2);
  const lying = s >= walking + CAT_REST_S;
  if (lying) s -= walking + CAT_REST_S;
  const y = SILL.y + 2;
  if (s < walking) {
    const toLeft = s < leg;
    const k = toLeft ? s / leg : (s - leg) / leg;
    const x = toLeft ? SILL.right - (SILL.right - SILL.left) * k : SILL.left + (SILL.right - SILL.left) * k;
    return { x: Math.round(x), y, frame: Math.floor(t * 3.5) % 2, mirrored: toLeft };
  }
  // at rest: the tail flicks now and then
  const flick = (s - walking) % 7 < 0.6 ? 1 : 0;
  return { x: SILL.right, y, frame: (lying ? 4 : 2) + flick, mirrored: true };
}

/** TAV-3: a table with those at it is one thing to press (room coordinates); `mark` is where its sign stands, above the heads. */
export const TABLE_SPOTS = [
  { x: 6, y: 124, w: 104, h: 96, mark: { x: 56, y: 112 } }, // far
  { x: 126, y: 196, w: 90, h: 112, mark: { x: 170, y: 186 } }, // right
  { x: 6, y: 236, w: 108, h: 110, mark: { x: 60, y: 226 } }, // near
] as const;

/** The table under a point of the room, or -1. */
export function tableAt(x: number, y: number): number {
  for (let i = TABLE_SPOTS.length - 1; i >= 0; i--) {
    const t = TABLE_SPOTS[i]!;
    if (x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) return i;
  }
  return -1;
}

/** Where the picture lies in its box: a picture pixel (px, py) is at (left + px * scale, top + py * scale). */
export interface RoomFit {
  scale: number;
  left: number;
  top: number;
}

/** The first look: the picture covers its box, the part by the counter in view (85% from the left, the middle of the height). */
export function coverFit(boxW: number, boxH: number): RoomFit {
  const scale = Math.max(boxW / VIEW_W, boxH / VIEW_H);
  return { scale, left: (boxW - VIEW_W * scale) * 0.85, top: (boxH - VIEW_H * scale) * 0.5 };
}

/** TAV-4: how far you may lean in: so many times the first look. Leaning back ends when the whole scene is in view. */
export const ROOM_ZOOM_MAX = 3;
/** One notch of the mouse wheel. */
export const ROOM_ZOOM_STEP = 1.2;

export function scaleLimits(boxW: number, boxH: number): [number, number] {
  return [Math.min(boxW / VIEW_W, boxH / VIEW_H), Math.max(boxW / VIEW_W, boxH / VIEW_H) * ROOM_ZOOM_MAX];
}

/** A picture smaller than its box stands in the middle; a larger one leaves no gap at an edge. */
export function clampFit(f: RoomFit, boxW: number, boxH: number): RoomFit {
  const [lo, hi] = scaleLimits(boxW, boxH);
  const scale = Math.max(lo, Math.min(hi, f.scale));
  const side = (at: number, box: number, pic: number): number => (pic <= box ? (box - pic) / 2 : Math.max(box - pic, Math.min(0, at)));
  return { scale, left: side(f.left, boxW, VIEW_W * scale), top: side(f.top, boxH, VIEW_H * scale) };
}

/** TAV-4: zoom by `factor`, the picture pixel at (x, y) of the box staying there as far as the edges allow. */
export function zoomFit(f: RoomFit, factor: number, x: number, y: number, boxW: number, boxH: number): RoomFit {
  const [lo, hi] = scaleLimits(boxW, boxH);
  const scale = Math.max(lo, Math.min(hi, f.scale * factor));
  const k = scale / f.scale;
  return clampFit({ scale, left: x - (x - f.left) * k, top: y - (y - f.top) * k }, boxW, boxH);
}

export type Piece = { layer: 'back' | 'keeper' | 'counter' | 'mug' | 'lady' } | { layer: 'far' | 'right' | 'near'; sip: 0 | 1 | 2 } | { layer: 'front'; stroke: 0 | 1 | 2 } | { layer: 'waitress'; at: Waitress };

/** What to paint, from the back to the front. */
export function stageAt(t: number, night = false): { keeper: Keeper['pose']; pieces: Piece[] } {
  const keeper = keeperAt(t);
  const pieces: Piece[] = [{ layer: 'back' }, { layer: 'keeper' }, { layer: 'counter' }];
  if (keeper.mug) pieces.push({ layer: 'mug' });
  const tables = [
    { layer: 'far', y: DEPTH.far },
    { layer: 'right', y: DEPTH.right },
    ...(night ? [] : [{ layer: 'lady', y: DEPTH.lady } as const]),
    { layer: 'near', y: DEPTH.near },
    { layer: 'front', y: DEPTH.front },
  ] as const;
  const her = waitressAt(t);
  let placed = her === null;
  for (const q of tables) {
    if (!placed && her!.y < q.y) {
      pieces.push({ layer: 'waitress', at: her! });
      placed = true;
    }
    if (q.layer === 'front') pieces.push({ layer: 'front', stroke: fiddlerAt(t, night) });
    else if (q.layer === 'lady') pieces.push({ layer: 'lady' });
    else pieces.push({ layer: q.layer, sip: q.layer === 'near' && night ? cardsAt(t).pose : sipAt(q.layer === 'far' ? 0 : q.layer === 'right' ? 1 : 2, t) });
  }
  if (!placed) pieces.push({ layer: 'waitress', at: her! });
  return { keeper: keeper.pose, pieces };
}
