// ST-3: the pad of orders to the helmsman in a fight. A computer: six small squares between the ship panel and the guns, keys 5-9 and 0.
// A touch screen: one button beside the movement pad; a tap opens six big squares over it. Pure: no Phaser (scenes/HelmPad.ts draws it).
import { ORDERS } from '../sim/data';
import { MANOEUVRES, stationM } from '../sim/manoeuvre';
import type { Manoeuvre, SimEvent } from '../sim/types';
import type { HudLayout, Rect } from './hudLayout';
import { crossRects } from './hudLayout';
import { touchSetup } from './touchSetup';

export type HelmOrder = Manoeuvre | 'off';
/** In the order of the squares and of the keys 5 6 7 / 8 9 0. */
export const HELM_ORDERS: readonly HelmOrder[] = [...MANOEUVRES, 'off'];
export const HELM_KEYS = ['5', '6', '7', '8', '9', '0'] as const;

/** 11 x 11 signs (colours: HELM_INK): our course (white) to her stern; the way out; the wheel: the helm is yours. */
export const HELM_SIGNS: Record<'stern' | 'away' | 'off', readonly string[]> = {
  stern: ['.....r.....', '....rrr....', '....rrr....', '....rrr....', '....rrr....', '....yyy....', '...........', 'w....w.....', 'ww..ww.....', '.wwwww.....', '..www......'],
  away: ['......wwwww', '.......wwww', '......wwwww', '.....www.ww', '....www...w', '...www.....', '..www......', '...........', '.rr........', 'rrrr.......', '.rr........'],
  off: ['.....b.....', '..b.bbb.b..', '...bb.bb...', '..bb.b.bb..', '.bb..b..bb.', 'bb.bbbbb.bb', '.bb..b..bb.', '..bb.b.bb..', '...bb.bb...', '..b.bbb.b..', '.....b.....'],
};
export const HELM_INK: Record<string, number> = { r: 0xff7864, y: 0xffe066, w: 0xffffff, b: 0xd8a860 };

export interface HelmPadLayout {
  /** Touch: the button that opens the squares; a computer: null, the squares always stand there. */
  button: Rect | null;
  cells: Rect[];
  /** The line over the squares (a computer). */
  title: { x: number; y: number };
}

/** Where it stands; null: no room (a narrow window of a computer: the keys work all the same). */
export function helmPadLayout(width: number, height: number, touch: boolean, l: Pick<HudLayout, 'ship' | 'guns' | 'target'>): HelmPadLayout | null {
  if (!touch) {
    const x = l.ship.x + l.ship.w + 5;
    const room = l.guns.x - 5 - x;
    const w = Math.min(26, Math.floor((room - 4) / 3));
    if (w < 20) return null;
    const h = Math.floor((l.ship.h - 2) / 2);
    const y = l.ship.y;
    return { button: null, cells: HELM_ORDERS.map((_, i) => ({ x: x + (i % 3) * (w + 2), y: y + Math.floor(i / 3) * (h + 2), w, h })), title: { x, y: y - 11 } };
  }
  const { move } = crossRects(width, height);
  const left = touchSetup().hand === 'left'; // the movement pad is at the right then
  const w = Math.min(46, left ? move.x - 8 - (l.target.x + l.target.w) - 4 : l.target.x - 4 - (move.x + move.w + 6));
  const button = { x: left ? move.x - 6 - w : move.x + move.w + 6, y: height - 6 - 38, w, h: 38 };
  const cw = Math.min(62, Math.floor((width - 24) / 3));
  const ch = Math.min(46, Math.floor((button.y - 50) / 2));
  const x = left ? button.x + button.w - (3 * cw + 8) : button.x;
  const y = button.y - 6 - (2 * ch + 4);
  return { button, cells: HELM_ORDERS.map((_, i) => ({ x: x + (i % 3) * (cw + 4), y: y + Math.floor(i / 3) * (ch + 4), w: cw, h: ch })), title: { x, y: y - 11 } };
}

const WORDS: Record<HelmOrder, string> = { near: `${ORDERS.man.nearM} M`, mid: `${ORDERS.man.midM} M`, far: `${ORDERS.man.farM} M`, stern: 'STERN', away: 'RUN', off: 'STOP' };
export const helmWord = (o: HelmOrder): string => WORDS[o];
/** A small square of a computer has room for the number only. */
export const helmShort = (o: HelmOrder): string => {
  const m = o === 'off' ? null : stationM(o);
  return m === null ? '' : String(m);
};

/** What the helmsman says when he takes an order, or gives the helm back. */
export function manoeuvreNews(e: Extract<SimEvent, { type: 'manoeuvre' }>): { words: string; good: boolean } {
  if (e.what === 'start') {
    const m = stationM(e.order);
    return { words: m !== null ? `HELM: ${m} M OFF, BROADSIDE ON` : e.order === 'stern' ? 'HELM: ROUND TO HER STERN' : 'HELM: WE RUN, ALL SAIL', good: true };
  }
  if (e.what === 'free') return { words: 'WE ARE FREE. THE HELM IS YOURS', good: true };
  if (e.what === 'lost') return { words: 'SHE IS OUT OF SIGHT. THE HELM IS YOURS', good: false };
  if (e.what === 'aground') return { words: 'AGROUND! TAKE THE HELM', good: false };
  return { words: 'THE HELM IS YOURS', good: true };
}
