// MOB-3b (your mock-up 26 Dec): an order (RUSH, VOLLEY, HOLD) on a touch screen: its sign, one big word, and in the dark box the sign of the order it
// beats, in place of the small words BEATS VOLLEY. The same card in a boarding, in a storm and on the walls.
import type { WaveStyle } from '../sim/types';
import type { IconKey } from '../view/boardingIcons';
import type { Rect } from '../view/boardingLayout';
import { INK } from './BoardPainter';
import type { BoardPainter } from './BoardPainter';

export const ORDER_ICONS: Record<WaveStyle, IconKey> = { rush: 'swords', volley: 'volley', hold: 'shield' };
export const ORDER_BEATS: Record<WaveStyle, WaveStyle> = { rush: 'volley', volley: 'hold', hold: 'rush' };

export function drawOrderCard(u: BoardPainter, r: Rect, style: WaveStyle, on: boolean, off = false): void {
  const big = r.h >= 52 && r.w >= 140;
  const grey = off && !on;
  u.plate(r, grey ? INK.dim : on ? 0xa8f0a0 : INK.gold, on ? INK.green : grey ? INK.edge : INK.light, 1, on ? 3 : 1);
  const mid = r.y + r.h / 2;
  const box = big ? 28 : r.w < 100 ? 16 : 18;
  const right = { x: r.x + r.w - box - 4, y: Math.round(mid - box / 2), w: box, h: box };
  // UI-11: the three words in one kind of letters: a narrow card (LARGE letters) has a small sign and the middle font
  const tight = !big && r.w < 100;
  u.icon(ORDER_ICONS[style], r.x + (big ? 20 : tight ? 10 : 15), mid, tight ? 1 : 2, grey ? 0x7a8a9a : 0xffffff);
  u.plate(right, INK.post, INK.edge);
  u.icon(ORDER_ICONS[ORDER_BEATS[style]], right.x + box / 2, mid, big ? 2 : 1, grey ? 0x7a8a9a : 0xffffff);
  const x = r.x + (big ? 34 : tight ? 17 : 27);
  const room = right.x - x;
  const wide = room >= 76;
  u.text(wide ? 'wide' : 'main', style.toUpperCase(), x + room / 2, mid - (wide ? 8 : 4), grey ? '#8a99a8' : INK.dark, 0.5, room);
}
