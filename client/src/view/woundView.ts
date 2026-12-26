// ST-2: the wounds of your ship as a row of signs beside your ship panel: the first one is being mended, a press on another puts it first.
// Pure: no Phaser (scenes/WoundBar.ts draws it, scenes/SeaScene.ts takes the keys).
import { mendOrder, mendSecondsLeft, woundSize } from '../sim/wounds';
import type { ShipState, SimEvent, WoundKind } from '../sim/types';
import type { HudLayout, Rect } from './hudLayout';

export const WOUND_WORDS: Record<WoundKind, string> = { fire: 'FIRE', leak: 'LEAK', rudder: 'RUDDER', mast: 'MAST' };

/** The signs, 11 x 11: letters are colours of WOUND_INK. */
export const WOUND_SIGNS: Record<WoundKind, readonly string[]> = {
  fire: ['.....r.....', '....rr.....', '....ror....', '...rroor...', '..rroooor..', '..roooyor..', '.rrooyyorr.', '.rooyyyyor.', '.rooywwyor.', '..royywyo..', '...oooo....'],
  leak: ['bbbbbbbbbbb', 'bbbkkkbbbbb', 'bbkkkkkbbbb', 'bbbkakkkbbb', 'bbbbaakbbbb', 'bbbbaabbbbb', '.....aa....', '..a..aa..a.', 'aaaaaaaaaaa', 'aaawaaaawaa', 'aaaaaaaaaaa'],
  rudder: ['bb.........', 'bbb..gg....', 'bbbggbbb...', 'bbb.bbbbb..', 'bbbggbbbkb.', 'bbb.bbkkbb.', 'bbb.bkkbbb.', 'bbbggbbbkbb', 'bbb.bbbbbbb', 'bbb.bbbbbbb', '....bbbbbb.'],
  mast: ['.......b...', '......bb...', '..wwwbbw...', '.wwwbbwww..', '.wwbbkwww..', '....k......', '....bk.....', '....bb.....', '....bb.....', '....bb.....', '..bbbbbb...'],
};
export const WOUND_INK: Record<string, number> = { r: 0xe0402a, o: 0xff9a2e, y: 0xffe066, w: 0xfff6dc, b: 0x9a6236, k: 0x14100c, a: 0x4aa8ff, g: 0xb8c4cc };

export interface WoundCell {
  kind: WoundKind;
  r: Rect;
  /** What is left of the wound, 0..1 (the bar under the sign). */
  left: number;
  /** The crew works on this one. */
  now: boolean;
}

export interface WoundRow {
  cells: WoundCell[];
  /** The words beside the row: what is being mended and how long it takes. */
  words: string;
  /** The help under them (a computer: the key; only with two wounds or more). */
  help: string;
  textX: number;
  textY: number;
}

/** The row, or null for a sound ship. The first cell is the one the crew works on. */
export function woundRow(ship: ShipState, l: Pick<HudLayout, 'ship' | 'status' | 'compact'>, touch: boolean): WoundRow | null {
  const order = ship.sunk ? [] : mendOrder(ship);
  if (order.length === 0) return null;
  const c = touch ? 30 : 22;
  const x = touch ? l.status.x : l.ship.x;
  const y = touch ? l.status.y + 24 : l.status.y - c - 6;
  const cells = order.map((kind, i) => ({ kind, r: { x: x + i * (c + 3), y, w: c, h: c }, left: Math.min(1, woundSize(ship, kind)), now: i === 0 }));
  const s = mendSecondsLeft(ship, order[0]!);
  return {
    cells,
    words: `${order[0] === 'fire' ? 'FIGHTING THE FIRE' : `MENDING ${WOUND_WORDS[order[0]!]}`} ${Number.isFinite(s) ? `${Math.ceil(s)} S` : ''}`.trim(),
    help: order.length < 2 ? '' : touch ? 'TAP: THIS FIRST' : 'J: THE NEXT ONE FIRST',
    textX: x + order.length * (c + 3) + 3,
    textY: y + Math.round(c / 2) - 9,
  };
}

/** The key J: the wound that waits next goes first (round and round), or null. */
export function nextWound(ship: ShipState): WoundKind | null {
  const all = (['fire', 'leak', 'rudder', 'mast'] as const).filter((k) => woundSize(ship, k) > 0);
  if (all.length < 2) return null;
  return all[(all.indexOf(mendOrder(ship)[0]!) + 1) % all.length]!;
}

const MINE: Record<WoundKind, string> = { fire: 'FIRE ABOARD!', leak: 'A LEAK: WE TAKE WATER', rudder: 'RUDDER HIT: SHE TURNS BADLY', mast: 'MAST HIT: SHE IS SLOWER' };
const HERS: Record<WoundKind, string> = { fire: 'SHE BURNS!', leak: 'SHE TAKES WATER', rudder: 'HER RUDDER IS HIT', mast: 'HER MAST IS HIT' };
const DONE: Record<WoundKind, string> = { fire: 'THE FIRE IS OUT', leak: 'THE LEAK IS STOPPED', rudder: 'THE RUDDER WORKS AGAIN', mast: 'THE MAST STANDS AGAIN' };

/** What to call out for these events: your own wound first, then one you made, then a wound mended. */
export function woundCry(events: readonly SimEvent[], myId: number): { words: string; good: boolean } | null {
  const all = events.filter((e) => e.type === 'wound');
  const mine = all.find((e) => e.shipId === myId && e.stage === 'hit');
  if (mine) return { words: MINE[mine.kind], good: false };
  const hers = all.find((e) => e.byShipId === myId && e.shipId !== myId && e.stage === 'hit');
  if (hers) return { words: HERS[hers.kind], good: true };
  const done = all.find((e) => e.shipId === myId && e.stage === 'mended');
  return done ? { words: DONE[done.kind], good: true } : null;
}

/** For the window of another ship, seen close: "FIRE, MAST" (worst first by the order of work), or "NONE SEEN". */
export function woundList(ship: ShipState): string {
  const list = mendOrder(ship);
  return list.length > 0 ? list.map((k) => WOUND_WORDS[k]).join(', ') : 'NONE SEEN';
}
