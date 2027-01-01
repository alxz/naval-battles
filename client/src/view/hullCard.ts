// BT-1: your ship from above beside your ship panel, when something on her is broken (it took the place of the row of wound signs). The bow
// points right, the port side is up. Red: broken; green: the crew works on it. A press picks the nearest BROKEN part, so nobody has to aim well.
// Pure: no Phaser (scenes/HullCard.ts paints it).
import { SHIP_CLASSES } from '../sim/data';
import { brokenOn, gunBroken } from '../sim/parts';
import { mendOrder, mendSecondsLeft, woundSize } from '../sim/wounds';
import type { Broadside, ShipState, WoundKind } from '../sim/types';
import type { HudLayout, Rect } from './hudLayout';
import { crossRects } from './hudLayout';
import { WOUND_INK, WOUND_SIGNS, WOUND_WORDS } from './woundView';

/** The picture, in logical pixels. */
export const HULL_W = 114;
export const HULL_H = 46;
const MID = 23; // the keel
const LEN = 104; // the stern at 1, the bow at 1 + LEN
const HALF = 16; // half of her width
const GUNS_FROM = 29;
const GUNS_TO = 77;

const INK = { edge: 0x281a14, wood: 0x966a42, deck: 0xceb68c, red: 0xd63c2c, redDark: 0x8e2a20, green: 0x7ae868, greenDark: 0x3f8a3a, gun: 0xffd44a, sea: 0x0d1a2b, gold: 0xffe066 } as const;
/** The masts of each class (the places along the deck). */
const MASTS: Record<string, readonly number[]> = { sloop: [60], brigantine: [38, 68], caravel: [38, 68], fluyt: [30, 52, 74], frigate: [30, 52, 74] };
/** Where the sign of each wound stands (its left top corner). */
const SIGN_AT: Record<Exclude<WoundKind, 'gun'>, number> = { rudder: 7, leak: 29, fire: 46, mast: 63, jib: 84 };
const SIGN = 11;

const halfAt = (x: number): number => {
  const t = x / LEN;
  if (t < 0.06) return HALF * 0.72;
  if (t < 0.25) return HALF * (0.72 + (0.28 * (t - 0.06)) / 0.19);
  if (t < 0.68) return HALF;
  return HALF * Math.sqrt(Math.max(0, 1 - ((t - 0.68) / 0.32) ** 2));
};

/** The middle of gun `i` of `n` along the picture; gun 0 is at the stern. */
export const gunX = (i: number, n: number): number => (n > 1 ? Math.round(GUNS_FROM + (i * (GUNS_TO - GUNS_FROM)) / (n - 1)) : Math.round((GUNS_FROM + GUNS_TO) / 2));

/** The picture, row by row; -1 is empty. */
export function hullPicture(ship: ShipState): number[][] {
  const out = Array.from({ length: HULL_H }, () => new Array<number>(HULL_W).fill(-1));
  const put = (x: number, y: number, ink: number): void => {
    if (x >= 0 && y >= 0 && x < HULL_W && y < HULL_H) out[y]![x] = ink;
  };
  const box = (x: number, y: number, w: number, h: number, ink: number): void => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, ink);
  };
  const now = mendOrder(ship)[0];
  const hurt = (k: WoundKind): boolean => woundSize(ship, k) > 0;
  const paint = (k: WoundKind): [number, number] | null => (!hurt(k) ? null : k === now ? [INK.green, INK.greenDark] : [INK.red, INK.redDark]);
  const stern = paint('rudder');
  const bow = paint('jib');
  // the hull
  for (let x = 0; x <= LEN; x++) {
    const h = Math.round(halfAt(x));
    const part = x < 23 ? stern : x > 79 ? bow : null;
    for (let d = -h; d <= h; d++) {
      const rim = Math.abs(d);
      put(1 + x, MID + d, rim === h || x === 0 ? INK.edge : rim > h - 4 ? (part?.[1] ?? INK.wood) : (part?.[0] ?? INK.deck));
    }
  }
  for (const x of [23, 80]) for (let d = -Math.round(halfAt(x)) + 4; d <= Math.round(halfAt(x)) - 4; d += 2) put(1 + x, MID + d, INK.wood);
  box(1 + LEN, MID, 7, 1, INK.edge); // the bowsprit
  for (const x of MASTS[ship.shipClass] ?? [60]) {
    box(x - 2, MID - 3, 5, 7, INK.edge);
    box(x - 3, MID - 2, 7, 5, INK.edge);
    box(x - 2, MID - 2, 5, 5, INK.wood);
  }
  // the guns
  const n = SHIP_CLASSES[ship.shipClass]?.gunsPerSide ?? 0;
  const first = ship.gunsOut?.[0];
  const wide = n <= 8;
  for (const side of ['port', 'starboard'] as const) {
    const top = side === 'port' ? 1 : MID + HALF - 2;
    for (let i = 0; i < n; i++) {
      const x = gunX(i, n);
      if (gunBroken(ship, side, i)) {
        const ink = now === 'gun' && first?.side === side && first.gun === i ? INK.green : INK.red;
        if (wide) {
          const y = side === 'port' ? 4 : HULL_H - 5;
          for (let k = -3; k <= 3; k++) for (const s of [1, -1]) box(x + k, y + s * k, 2, 1, ink);
        } else box(x - 1, side === 'port' ? 3 : MID + HALF + 1, 3, 4, ink); // (many guns: a short red stump)
        continue;
      }
      if (wide) {
        box(x - 2, top, 5, 8, INK.edge);
        box(x - 1, top + 1, 3, 6, INK.gun);
      } else {
        box(x - 1, top, 3, 8, INK.edge);
        box(x - 1, top + 1, 2, 6, INK.gun);
      }
    }
  }
  // the signs of the wounds
  for (const k of Object.keys(SIGN_AT) as (keyof typeof SIGN_AT)[]) {
    if (!hurt(k)) continue;
    const x = SIGN_AT[k];
    const y = MID - 5;
    box(x - 2, y - 2, SIGN + 4, SIGN + 4, k === now ? INK.green : INK.gold);
    box(x - 1, y - 1, SIGN + 2, SIGN + 2, INK.sea);
    WOUND_SIGNS[k].forEach((line, j) => [...line].forEach((c, i) => WOUND_INK[c] !== undefined && put(x + i, y + j, WOUND_INK[c]!)));
  }
  return out;
}

export interface HullPick {
  wound: WoundKind;
  side?: Broadside;
}

/** The broken part nearest to a point of the picture. */
export function pickPart(ship: ShipState, x: number, y: number): HullPick | null {
  const all: { pick: HullPick; d: number }[] = [];
  for (const k of Object.keys(SIGN_AT) as (keyof typeof SIGN_AT)[]) if (woundSize(ship, k) > 0) all.push({ pick: { wound: k }, d: Math.hypot(x - SIGN_AT[k] - 5, y - MID) });
  for (const side of ['port', 'starboard'] as const) {
    if (brokenOn(ship, side) === 0) continue;
    const near = Math.max(GUNS_FROM, Math.min(GUNS_TO, x));
    all.push({ pick: { wound: 'gun', side }, d: Math.hypot(x - near, y - (side === 'port' ? 4 : HULL_H - 5)) });
  }
  return all.reduce<(typeof all)[number] | null>((a, b) => (!a || b.d < a.d ? b : a), null)?.pick ?? null;
}

export interface HullCard {
  r: Rect;
  /** The left top corner of the picture. */
  pic: { x: number; y: number };
  /** What the crew works on and how long it takes. */
  words: string;
  /** The help beside it (only with two things or more to mend). */
  help: string;
  textX: number;
  textY: number;
  /** Changes whenever the picture does. */
  key: string;
}

/** The card, or null for a sound ship. */
export function hullCard(ship: ShipState, l: Pick<HudLayout, 'ship' | 'status'>, touch: boolean, width: number, height: number): HullCard | null {
  const order = ship.sunk ? [] : mendOrder(ship);
  if (order.length === 0) return null;
  const w = HULL_W + 4;
  const h = HULL_H + 4;
  const x = touch ? l.status.x : l.ship.x;
  const y = touch ? l.status.y + 16 : l.status.y - h - 24;
  const { move, fire } = crossRects(width, height);
  const pad = Math.min(move.x, fire.x) === move.x ? move : fire;
  const under = !touch || y + h + 22 <= pad.y; // a low phone: no room over the pad, the words stand beside the card
  const first = order[0]!;
  const s = mendSecondsLeft(ship, first);
  const many = order.length > 1 || (ship.gunsOut?.length ?? 0) > 1;
  return {
    r: { x, y, w, h },
    pic: { x: x + 2, y: y + 2 },
    words: `${first === 'fire' ? 'FIGHTING THE FIRE' : `MENDING ${WOUND_WORDS[first]}`} ${Number.isFinite(s) ? `${Math.ceil(s)} S` : ''}`.trim(),
    help: !many ? '' : touch ? 'TAP: THIS FIRST' : 'J: THE NEXT ONE FIRST',
    textX: under ? x + 1 : x + w + 4,
    textY: under ? y + h + 2 : y + Math.round(h / 2) - 9,
    key: [ship.shipClass, first, order.join(), (ship.gunsOut ?? []).map((g) => g.side[0]! + g.gun).join()].join('|'),
  };
}
