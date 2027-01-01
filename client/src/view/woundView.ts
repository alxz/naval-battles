// ST-2: the wounds of a ship in signs and words. Where the signs stand on the picture of your ship: view/hullCard.ts (BT-1).
// Pure: no Phaser (scenes/HullCard.ts draws, scenes/SeaScene.ts takes the keys).
import { mendOrder, WOUND_ORDER, woundSize } from '../sim/wounds';
import type { Broadside, ShipState, SimEvent, WoundKind } from '../sim/types';

export const WOUND_WORDS: Record<WoundKind, string> = { fire: 'FIRE', leak: 'LEAK', rudder: 'RUDDER', mast: 'MAST', jib: 'FORE SAIL', gun: 'GUN' };

/** The signs, 11 x 11: letters are colours of WOUND_INK. */
export const WOUND_SIGNS: Record<WoundKind, readonly string[]> = {
  fire: ['.....r.....', '....rr.....', '....ror....', '...rroor...', '..rroooor..', '..roooyor..', '.rrooyyorr.', '.rooyyyyor.', '.rooywwyor.', '..royywyo..', '...oooo....'],
  leak: ['bbbbbbbbbbb', 'bbbkkkbbbbb', 'bbkkkkkbbbb', 'bbbkakkkbbb', 'bbbbaakbbbb', 'bbbbaabbbbb', '.....aa....', '..a..aa..a.', 'aaaaaaaaaaa', 'aaawaaaawaa', 'aaaaaaaaaaa'],
  rudder: ['bb.........', 'bbb..gg....', 'bbbggbbb...', 'bbb.bbbbb..', 'bbbggbbbkb.', 'bbb.bbkkbb.', 'bbb.bkkbbb.', 'bbbggbbbkbb', 'bbb.bbbbbbb', 'bbb.bbbbbbb', '....bbbbbb.'],
  mast: ['.......b...', '......bb...', '..wwwbbw...', '.wwwbbwww..', '.wwbbkwww..', '....k......', '....bk.....', '....bb.....', '....bb.....', '....bb.....', '..bbbbbb...'],
  jib: ['bbb........', '.wbbb......', '.wwwbbb....', '.wwwwwbb...', '..wwk.ww...', '..wwwk.ww..', '...w.kwww..', '...wwwk.w..', '....ww.ww..', '.....wwww..', '......ww...'],
  gun: ['...........', '........kk.', '......kkkk.', '....kkkkk..', '..kkkkkk...', '.kkkkkk....', '.kkkbbbb...', '..bbbkkbb..', '..bbkggkbb.', '...bkggkb..', '.....kk....'],
};
export const WOUND_INK: Record<string, number> = { r: 0xe0402a, o: 0xff9a2e, y: 0xffe066, w: 0xfff6dc, b: 0x9a6236, k: 0x14100c, a: 0x4aa8ff, g: 0xb8c4cc };

/** The key J: the wound that waits next goes first (round and round), or null. */
export function nextWound(ship: ShipState): WoundKind | null {
  const all = WOUND_ORDER.filter((k) => woundSize(ship, k) > 0);
  if (all.length < 2) return null;
  return all[(all.indexOf(mendOrder(ship)[0]!) + 1) % all.length]!;
}

const MINE: Record<WoundKind, string> = { fire: 'FIRE ABOARD!', leak: 'A LEAK: WE TAKE WATER', rudder: 'RUDDER HIT: SHE TURNS BADLY', mast: 'MAST HIT: SHE IS SLOWER', jib: 'FORE SAIL TORN: SHE TURNS WORSE', gun: 'A GUN IS BROKEN' };
const HERS: Record<WoundKind, string> = { fire: 'SHE BURNS!', leak: 'SHE TAKES WATER', rudder: 'HER RUDDER IS HIT', mast: 'HER MAST IS HIT', jib: 'HER FORE SAIL IS TORN', gun: 'HER GUN IS BROKEN' };
const DONE: Record<WoundKind, string> = { fire: 'THE FIRE IS OUT', leak: 'THE LEAK IS STOPPED', rudder: 'THE RUDDER WORKS AGAIN', mast: 'THE MAST STANDS AGAIN', jib: 'THE FORE SAIL IS SEWN', gun: 'THE GUN STANDS AGAIN' }

/** BT-1: a broken gun names its side. */
const GUN_OF: Record<Broadside, readonly [mine: string, hers: string]> = { port: ['A PORT GUN IS BROKEN', 'HER PORT GUN IS BROKEN'], starboard: ['A STARBOARD GUN IS BROKEN', 'HER STARBOARD GUN IS BROKEN'] };

/** What to call out for these events: your own wound first, then one you made, then a wound mended. */
export function woundCry(events: readonly SimEvent[], myId: number): { words: string; good: boolean } | null {
  const all = events.filter((e) => e.type === 'wound');
  const mine = all.find((e) => e.shipId === myId && e.stage === 'hit');
  if (mine) return { words: mine.side ? GUN_OF[mine.side][0] : MINE[mine.kind], good: false };
  const hers = all.find((e) => e.byShipId === myId && e.shipId !== myId && e.stage === 'hit');
  if (hers) return { words: hers.side ? GUN_OF[hers.side][1] : HERS[hers.kind], good: true };
  const done = all.find((e) => e.shipId === myId && e.stage === 'mended');
  return done ? { words: DONE[done.kind], good: true } : null;
}

/** For the window of another ship, seen close: "FIRE, MAST" (worst first by the order of work), or "NONE SEEN". */
export function woundList(ship: ShipState): string {
  const list = mendOrder(ship);
  return list.length > 0 ? list.map((k) => (k === 'gun' && (ship.gunsOut?.length ?? 0) > 1 ? `GUNS: ${ship.gunsOut!.length}` : WOUND_WORDS[k])).join(', ') : 'NONE SEEN';
}
