// LIFE-1 (your note 22 Dec: the buttons of the PAUSED window stood in one line, went off the screen and were hard to hit on a phone):
// the window has the statistics on the left, which scroll, and the buttons in a column on the right. Pure: no Phaser.
import type { Rect } from './hudLayout';

export interface PauseLayout {
  panel: Rect;
  title: { x: number; y: number };
  /** Where the fixed head lines and the rows start, and how many rows fit. */
  body: { x: number; y: number; w: number };
  rowH: number;
  rows: number;
  buttons: Rect[];
  /** The scroll bar's track (null: every row fits). */
  track: Rect | null;
}

const PAD = 12;
const TITLE_H = 16;
const GAP = 14; // between the statistics and the buttons
const BAR_W = 5;

/**
 * `textW`: the widest line, px; `head`: lines that stay; `lines`: rows that scroll; `buttonW`: the widest label, px; `touch`: bigger
 * buttons for a finger. The panel is as tall as it needs to be, never taller than the screen; the buttons always fit.
 */
export function pauseLayout(width: number, height: number, textW: number, head: number, lines: number, labelW: number, buttons: number, touch: boolean): PauseLayout {
  const rowH = 12; // the font's line (9 px) and 3 px between (scenes/PauseMenu.ts)
  const maxH = height - 8;
  const roomForButtons = maxH - 2 * PAD - TITLE_H - 8;
  const want = touch ? 28 : 22;
  const vgap = 6;
  const bh = Math.max(14, Math.min(want, Math.floor((roomForButtons + vgap) / Math.max(1, buttons)) - vgap));
  const columnH = buttons * bh + Math.max(0, buttons - 1) * vgap;
  const top = PAD + TITLE_H + 8;
  const fitRows = Math.max(1, Math.floor((maxH - top - PAD) / rowH) - head);
  const rows = Math.min(lines, fitRows);
  const bodyH = (head + rows) * rowH;
  const panelH = Math.min(maxH, top + Math.max(bodyH, columnH) + PAD);
  const bw = labelW + 16;
  const scrolls = lines > rows;
  const bar = scrolls ? BAR_W + 5 : 0;
  const panelW = Math.min(width - 8, PAD + textW + bar + GAP + bw + PAD);
  const x = Math.round((width - panelW) / 2);
  const y = Math.round((height - panelH) / 2);
  const bodyW = panelW - 2 * PAD - bar - GAP - bw;
  const bx = x + panelW - PAD - bw;
  return {
    panel: { x, y, w: panelW, h: panelH },
    title: { x: x + PAD, y: y + PAD },
    body: { x: x + PAD, y: y + top, w: bodyW },
    rowH,
    rows,
    buttons: Array.from({ length: buttons }, (_, i) => ({ x: bx, y: y + top + i * (bh + vgap), w: bw, h: bh })),
    track: scrolls ? { x: x + PAD + bodyW + 5, y: y + top + head * rowH, w: BAR_W, h: rows * rowH } : null,
  };
}

/** The thumb of the scroll bar for the first shown row. */
export function pauseThumb(track: Rect, first: number, rows: number, lines: number): Rect {
  const h = Math.max(8, Math.round((track.h * rows) / Math.max(1, lines)));
  const y = track.y + Math.round(((track.h - h) * first) / Math.max(1, lines - rows));
  return { x: track.x, y, w: track.w, h };
}
