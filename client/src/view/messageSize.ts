// LS-5b (your wish 18 Dec): the message scrolls are big (up to 70% of the width and 60% of the height) with large letters,
// and a switch [a: A] in the header of the message flips between small and large letters. Kept in the browser.
import { wrapWords } from './boardingUi';

export type MessageSize = 'normal' | 'large';

const KEY = 'naval.messageSize';
let current: MessageSize | null = null;

export function messageSize(): MessageSize {
  if (current !== null) return current;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  current = saved === 'normal' ? 'normal' : 'large';
  return current;
}

export function setMessageSize(size: MessageSize): void {
  current = size;
  try {
    localStorage.setItem(KEY, size);
  } catch {
    // kept in memory only
  }
}

/** UI-10: the wheel or two fingers over a parchment: 1 bigger, -1 smaller. */
export function stepMessageSize(by: number): void {
  if (by !== 0) setMessageSize(by > 0 ? 'large' : 'normal');
}

export function forgetMessageSize(): void {
  current = null;
}

export const MAX_W_SHARE = 0.7;
export const MAX_H_SHARE = 0.6;
/** Inner margin of the scroll (rolls, border) left and right, and the rolls and border top and bottom. */
const PAD_X = 36;
const PAD_Y = 22;
/** The header row with the title and the [a: A] switch. */
const SWITCH_W = 56;

export interface ToastBox {
  /** Font size of the words (8 or 16). */
  linePx: number;
  titlePx: number;
  lines: string[];
  w: number;
  h: number;
  /** Where the words start under the top of the scroll. */
  titleY: number;
  lineY: number;
  lineSpacing: number;
}

/** Width of a character: Silkscreen is half as wide as it is high plus a little; Press Start 2P as wide as it is high. */
export function charWidth(px: number): number {
  return px === 16 ? 11 : 5.5;
}

/** The size of a message scroll for a screen: the largest letters that fit into 70% x 60% of it. */
export function toastBox(size: MessageSize, screenW: number, screenH: number, title: string, line: string): ToastBox {
  const maxW = Math.floor(screenW * MAX_W_SHARE);
  const maxH = Math.floor(screenH * MAX_H_SHARE);
  const ladder = size === 'large' ? [16, 8] : [8];
  let box: ToastBox | null = null;
  for (const px of ladder) {
    const cw = charWidth(px);
    const titlePx = px === 16 && title.length * 16 + 2 * SWITCH_W <= maxW ? 16 : 8;
    const lines = wrapWords(line, Math.max(8, Math.floor((maxW - PAD_X) / cw)));
    const lineSpacing = px === 16 ? 4 : 2;
    const titleH = titlePx + 6;
    const h = PAD_Y + titleH + lines.length * (px + lineSpacing) + 4;
    const longest = Math.max(...lines.map((l) => l.length * cw), 0);
    const w = Math.min(maxW, Math.max(longest + PAD_X, title.length * titlePx + 2 * SWITCH_W, 150));
    box = { linePx: px, titlePx, lines, w, h, titleY: 11, lineY: 11 + titleH + 2, lineSpacing };
    if (h <= maxH) return box;
  }
  return box!;
}
