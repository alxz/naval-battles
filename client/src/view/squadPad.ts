// CR-4b: the captain's three orders to his companion. A computer: three buttons under her plate, keys X C N. A touch screen: one button SQUAD
// beside HELM in a fight, a tap opens three big squares; where it has no room (568 x 320) the orders are on her card (view/mateCard.ts).
// The same order again takes it back: then she judges by herself, as before. Pure: no Phaser (scenes/SquadPad.ts draws it).
import { factionOf, neutralTo } from '../sim/career';
import { attackProblem, matesOf } from '../sim/squad';
import type { AttackProblem } from '../sim/squad';
import type { Command, ShipState, SquadOrder, World } from '../sim/types';
import type { HelmPadLayout } from './helmPad';
import { crossRects } from './hudLayout';
import type { HudLayout, Rect } from './hudLayout';
import { touchSetup } from './touchSetup';

export const SQUAD_ORDERS: readonly SquadOrder[] = ['close', 'attack', 'away'];
export const SQUAD_KEYS: Record<SquadOrder, string> = { close: 'X', attack: 'C', away: 'N' };
export const SQUAD_WORDS: Record<SquadOrder, string> = { close: 'CLOSE|squad', attack: 'ATTACK|squad', away: 'AWAY' };

/** 11 x 11 signs: two ships side by side; a blade; an arrow out. */
export const SQUAD_SIGNS: Record<SquadOrder, readonly string[]> = {
  close: ['...........', '......g....', '......gg...', '..g...gg...', '..gg.ggg...', '..gg.gggg..', '.ggg.gggg..', '.ggggggggg.', '.gggg......', 'ggggg......', '...........'],
  attack: ['.........rr', '........rrr', '.......rrr.', '......rrr..', '.....rrr...', '.y..rrr....', '.yyrrr.....', '..yyr......', '..yyy......', '.yy.yy.....', 'yy.........'],
  away: ['....wwwwww.', '.....wwwww.', '......wwww.', '.....wwwww.', '....www.ww.', '...www...w.', '..www......', '.www.......', 'www........', '.w.........', '...........'],
};
export const SQUAD_INK: Record<string, number> = { g: 0x7dff8a, r: 0xff7864, y: 0xffe066, w: 0xffffff };

export const PAD_H = 26; // a computer: the row of buttons between the plates and the minimap

export interface SquadPadLayout {
  /** Touch: the button that opens the squares; a computer: null, they always stand there. */
  button: Rect | null;
  cells: Rect[];
}

/** Where the orders stand; null: no room. `helm`: where the button HELM stands or would stand (a touch screen). */
export function squadPadLayout(width: number, height: number, touch: boolean, l: Pick<HudLayout, 'minimap' | 'target'>, helm: Pick<HelmPadLayout, 'button'> | null): SquadPadLayout | null {
  if (!touch) {
    const m = l.minimap;
    const x = m.x - 4;
    const w = Math.floor((m.w + 8 - 4) / 3);
    return { button: null, cells: SQUAD_ORDERS.map((_, i) => ({ x: x + i * (w + 2), y: m.y - 20 - PAD_H, w, h: PAD_H - 1 })) };
  }
  const h = helm?.button;
  if (!h) return null;
  const left = touchSetup().hand === 'left';
  const w = Math.min(46, left ? h.x - 4 - (l.target.x + l.target.w + 4) : l.target.x - 4 - (h.x + h.w + 4));
  // (a tablet has the big pads: no room at the side, but over HELM)
  const over = w < 36;
  if (over && (h.w < 36 || height < 300)) return null;
  const button = over ? { ...h, y: h.y - 4 - h.h } : { x: left ? h.x - 4 - w : h.x + h.w + 4, y: h.y, w, h: h.h };
  const cw = Math.min(62, Math.floor((width - 24) / 3));
  const ch = Math.min(46, button.y - 60);
  const span = 3 * cw + 8;
  const { move, fire } = crossRects(width, height);
  const from = Math.min(move.x + move.w, fire.x + fire.w) + 6;
  const to = Math.max(move.x, fire.x) - 6;
  const x = Math.max(from, Math.min(left ? button.x + button.w - span : button.x, to - span));
  return { button, cells: SQUAD_ORDERS.map((_, i) => ({ x: x + i * (cw + 4), y: button.y - 6 - ch, w: cw, h: ch })) };
}

/** The order at work (of the first companion: one order for all). */
export const orderNow = (world: World): SquadOrder | null => world.career?.squad?.[0]?.order ?? null;

const REFUSED: Record<AttackProblem, string> = {
  noTarget: 'NO SHIP TO ATTACK ON YOUR CARD',
  ours: 'SHE IS ONE OF OURS',
  alive: 'YOU NEED HIM ALIVE: BOARD HIM YOURSELF',
  struck: 'SHE HAS STRUCK: BOARD HER',
  unseen: 'YOU CANNOT SEE HER',
};

export interface OrderAnswer {
  command: Extract<Command, { type: 'squadOrder' }> | null;
  words: string;
  good: boolean;
  /** The target he was warned of: the same press again means it. */
  warned?: number;
}

/** He presses an order. `targetId`: the ship on his card; `warned`: the peaceful ship he was just asked about. Null: he has no companion. */
export function askOrder(world: World, me: ShipState, order: SquadOrder, targetId: number | null, warned: number | null): OrderAnswer | null {
  if (matesOf(world).length === 0) return null;
  const say = (o: SquadOrder | 'own', words: string): OrderAnswer => ({ command: { type: 'squadOrder', shipId: me.id, order: o, ...(o === 'attack' ? { targetId: targetId! } : {}) }, words, good: true });
  const same = orderNow(world) === order && (order !== 'attack' || targetId === null || world.career!.squad![0]?.targetId === targetId);
  if (same) return say('own', 'SHE JUDGES BY HERSELF NOW');
  if (order === 'close') return say(order, 'SHE KEEPS HER PLACE BESIDE YOU');
  if (order === 'away') return say(order, 'SHE LEAVES THE FIGHT AND WAITS');
  const problem = attackProblem(world, me, targetId ?? undefined);
  if (problem) return { command: null, words: REFUSED[problem], good: false };
  const foe = world.ships.find((s) => s.id === targetId)!;
  if (neutralTo(world, me, foe) && warned !== foe.id) return { command: null, words: `AT PEACE WITH YOU (${(factionOf(world, foe) ?? 'she').toUpperCase()}). ATTACK AGAIN = WAR`, good: false, warned: foe.id };
  return say(order, 'SHE ATTACKS YOUR TARGET');
}
