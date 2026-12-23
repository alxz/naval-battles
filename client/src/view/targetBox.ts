// TAV-2: how big the window of a target is, with small or large letters. Pure: scenes/TargetWindow.ts draws it.
import { charWidth } from './messageSize';

const LABEL_CHARS = 12;
const PAD = 14;

export interface TargetBox {
  w: number;
  h: number;
  textPx: 8 | 16;
  titlePx: 8 | 16;
  rowH: number;
  /** The line under the title, from the top of the window. */
  ruleY: number;
  /** Where the values start, from the left edge of the words. */
  valueX: number;
}

/** Large letters are used when the window still fits the screen with them; otherwise the small ones. */
export function targetBox(screenW: number, screenH: number, rows: readonly (readonly [string, string])[], ask: boolean, large: boolean, title: string): TargetBox {
  const make = (big: boolean): TargetBox => {
    const textPx = big ? 16 : 8;
    const titlePx = big ? 16 : 8;
    const rowH = big ? 17 : 10;
    const ruleY = big ? 31 : 25;
    const valueX = Math.round((LABEL_CHARS + 1) * charWidth(textPx));
    const longest = Math.max(...rows.map((r) => r[1].length), 10);
    const words = valueX + Math.ceil(longest * charWidth(textPx));
    const head = title.length * titlePx + 62; // the two buttons beside the name
    const w = Math.max(188, words + 2 * PAD, head + 2 * PAD);
    const h = ruleY + 9 + rows.length * rowH + (ask ? 24 : 0) + 12;
    return { w, h, textPx, titlePx, rowH, ruleY, valueX };
  };
  if (!large) return make(false);
  const box = make(true);
  return box.w <= screenW - 8 && box.h <= screenH - 4 ? box : make(false);
}
