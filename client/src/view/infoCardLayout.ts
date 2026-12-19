// LS-7 (your note 18 Dec): every message card has the [a: A] switch of the letters and scrolls when the words do not fit.
// This is the pure part of the card of the legends (scenes/InfoCard.ts): how big it is, how many lines show at once.
import { wrapWords } from './boardingUi';
import { charWidth, type MessageSize } from './messageSize';

export interface InfoCardBox {
  px: number;
  titlePx: number;
  lines: string[];
  /** Lines shown at once; more than that and the card scrolls. */
  fit: number;
  rowH: number;
  w: number;
  h: number;
  /** Width kept for the picture on the left (0 = none). */
  picW: number;
  headH: number;
  footH: number;
}

/**
 * `pic`: the picture's width (0 for none); `footer`: a line of small words under the text (the link hint).
 * The card takes up to 90% of the width (at most 520) and `hShare` (60%) of the height.
 */
export function infoCardBox(size: MessageSize, screenW: number, screenH: number, title: string, body: string, pic: number, footer: boolean, hShare = 0.6): InfoCardBox {
  const px = size === 'large' ? 16 : 8;
  const cw = charWidth(px);
  const maxW = Math.min(520, Math.floor(screenW * 0.9));
  const maxH = Math.floor(screenH * hShare);
  const titlePx = px === 16 && (title.length + 4) * 16 + 130 + pic <= maxW ? 16 : 8;
  const inner = Math.max(8, Math.floor((maxW - 58 - pic) / cw));
  const lines = wrapWords(body, inner);
  const rowH = px === 16 ? 22 : 11; // measured: Silkscreen 16 px with 4 px spacing is 21-22 high, 8 px with 2 is 10.5
  const headH = titlePx + 24; // the scroll's roll, the title, a gap
  const footH = footer ? 12 : 0;
  const fit = Math.max(2, Math.min(lines.length, Math.floor((maxH - headH - footH - 22) / rowH)));
  const longest = Math.max(...lines.map((l) => l.length * cw), 0);
  const w = Math.min(maxW, Math.max(Math.round(longest) + 58 + pic, (title.length + 4) * titlePx + 130 + pic, 200));
  const h = Math.max(pic > 0 ? pic + 30 : 0, headH + fit * rowH + footH + 22);
  return { px, titlePx, lines, fit, rowH, w, h, picW: pic, headH, footH };
}

/** The first line shown after scrolling by `steps` lines (kept inside the text). */
export function scrolled(offset: number, steps: number, total: number, fit: number): number {
  return Math.max(0, Math.min(Math.max(0, total - fit), offset + steps));
}
