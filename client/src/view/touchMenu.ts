// MOB-1 (your wish 26 Dec): one button on a touch screen opens the menu: big squares (FUN-1: nine, five over four) and a row at the bottom. Pure: no Phaser
// (scenes/TouchMenu.ts draws it). It took the place of the sliding top panel, the column of icons at the left, the sky dial and the lantern button.
import type { IconKey } from './boardingIcons';
import type { Rect } from './hudLayout';

export type MenuId = 'goals' | 'log' | 'captain' | 'dice' | 'ship' | 'orders' | 'friends' | 'lamp' | 'sound' | 'resume' | 'lan' | 'text' | 'setup' | 'end';

export interface MenuFacts {
  career: boolean;
  lan: boolean;
  unread: number;
  goalNews: boolean;
  /** Free points of the captain (a career). */
  points: number;
  /** CR-4b: a companion sails with him. */
  squad?: boolean;
  /** The world has night and day. */
  lamps: boolean;
  lampsLit: boolean;
  soundOn: boolean;
  /** MOB-2: what the letters button does now: 'A+' or 'A-' ('' = no button: a tablet has one size). */
  text: string;
}

export interface MenuTile {
  id: MenuId;
  /** A pictogram (view/boardingIcons.ts) or the key of an icon texture ("icon-..."). */
  icon: IconKey | `icon-${string}`;
  word: string;
  badge: string; // '' = none
  on: boolean; // false: pale, no press
}

/** (The words are short on purpose: SOUND OFF does not fit a square of a small phone.) */
export function menuTiles(f: MenuFacts): MenuTile[] {
  const tile = (id: MenuId, icon: MenuTile['icon'], word: string, badge = '', on = true): MenuTile => ({ id, icon, word, badge, on });
  return [
    tile('goals', 'goal', 'GOALS', f.goalNews ? '!' : ''),
    tile('log', 'paper', 'LOG', f.unread > 0 ? String(Math.min(99, f.unread)) : ''),
    tile('captain', 'veteran', 'CAPTAIN', f.career && f.points > 0 ? String(f.points) : ''), // REP-1: his name with the sides is there in every mode
    tile('dice', 'icon-dice', 'DICE'), // FUN-1: with the crew
    tile('ship', 'icon-ship', 'SHIP'),
    tile('orders', 'icon-chart', 'ORDERS'),
    tile('friends', 'icon-call', f.squad ? 'SQUAD' : 'FRIENDS'), // CR-4b: with a companion: her card
    tile('lamp', f.lampsLit ? 'icon-lantern-on' : 'icon-lantern-off', f.lampsLit ? 'LAMPS' : 'DARK', '', f.lamps),
    tile('sound', f.soundOn ? 'icon-sound-on' : 'icon-sound-off', f.soundOn ? 'SOUND' : 'MUTED'),
  ];
}

/** The number on the menu button: what is new. */
export function menuBadge(f: Pick<MenuFacts, 'unread' | 'goalNews'>): string {
  const n = f.unread + (f.goalNews ? 1 : 0);
  return n === 0 ? '' : n > 9 ? '9+' : String(n);
}

export interface FootButton {
  id: MenuId;
  word: string;
  r: Rect;
}

export interface MenuLayout {
  tiles: Rect[];
  foot: FootButton[];
}

export function menuLayout(width: number, height: number, lan: boolean, career = false, text = ''): MenuLayout {
  const w = Math.min(width - 16, 620);
  const h = Math.min(height - 16, 340);
  const x0 = Math.round((width - w) / 2);
  const y0 = Math.round((height - h) / 2);
  const gap = 6;
  const footH = Math.round(h * 0.2);
  const th = Math.floor((h - footH - 2 * gap) / 2);
  const line = (n: number, row: number): Rect[] => {
    const tw = Math.floor((w - (n - 1) * gap) / n);
    return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (tw + gap), y: y0 + row * (th + gap), w: tw, h: th }));
  };
  const tiles = [...line(5, 0), ...line(4, 1)];
  const y = y0 + 2 * (th + gap);
  const small = Math.floor((w - 4 * gap) / 5);
  const right: [MenuId, string][] = [...(lan ? [['lan', 'LAN'] as [MenuId, string]] : []), ...(text ? [['text', text] as [MenuId, string]] : []), ['setup', 'MORE'], ['end', career ? 'QUIT' : 'END']]; // (a career is saved: it does not end)
  const foot: FootButton[] = [{ id: 'resume', word: lan ? 'BACK' : 'RESUME', r: { x: x0, y, w: w - right.length * (small + gap), h: footH } }];
  right.forEach(([id, word], i) => foot.push({ id, word, r: { x: x0 + w - (right.length - i) * small - (right.length - 1 - i) * gap, y, w: small, h: footH } }));
  return { tiles, foot };
}
