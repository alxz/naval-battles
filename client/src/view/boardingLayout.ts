// Rectangles, rows and sliders for the full-screen windows (the boarding, the village). Pure (no Phaser).
// BS-1b: the layout of the boarding screen itself is in view/boardLayout.ts.

/** UI-11: the switch a:A of a fight screen stands right of its LEAVE button. */
export const LETTER_BUTTON_W = 45;
export const letterButton = (leave: Rect): Rect => ({ x: leave.x + leave.w + 4, y: leave.y, w: LETTER_BUTTON_W, h: leave.h });

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Screens at least this tall (logical px) get the big layout. */
export const BIG_HEIGHT = 330;

/** Lay `widths` (shares) out across `x .. x + w` with `gap` between them; whole pixels. */
export function row(x: number, y: number, w: number, h: number, shares: readonly number[], gap: number): Rect[] {
  const total = shares.reduce((a, b) => a + b, 0);
  const free = w - gap * (shares.length - 1);
  const out: Rect[] = [];
  let cx = x;
  shares.forEach((share, i) => {
    const last = i === shares.length - 1;
    const rw = last ? x + w - cx : Math.floor((free * share) / total);
    out.push({ x: cx, y, w: rw, h });
    cx += rw + gap;
  });
  return out;
}

/** The value a slider takes when touched at screen x: 0 .. max, by the bar inside the rectangle (whole numbers). */
export function sliderValueAt(r: Rect, x: number, max: number, pad = 4): number {
  if (max <= 0) return 0;
  const k = (x - (r.x + pad)) / Math.max(1, r.w - 2 * pad);
  return Math.round(Math.min(1, Math.max(0, k)) * max);
}

/** Where the knob of a slider stands for a value (screen x). */
export function sliderKnobX(r: Rect, value: number, max: number, pad = 4): number {
  const k = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return Math.round(r.x + pad + k * (r.w - 2 * pad));
}

export function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
