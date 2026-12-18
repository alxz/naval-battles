import type Phaser from 'phaser';

/** LS-5b (your wish 18 Dec): messages as old scrolls: yellow-brown paper, rolled edges, an embossed border, a cord and a wax seal. */
export const INK = { good: '#2f5a1e', bad: '#8a2a1a', goodDim: '#4f6a3a', badDim: '#7a4a3a', title: '#4a2c10', plain: '#3a2410' };

const PAPER = 0xe8d3a2;
const PAPER_LIGHT = 0xf3e4bc;
const PAPER_DARK = 0xc9ac72;
const ROD = 0x8a5a2b;
const ROD_LIGHT = 0xb98446;
const ROD_DARK = 0x5a3818;

/**
 * Draw a scroll into `g`: paper with a fibre shade, two rolled rods at top and bottom (with knobs), an embossed double border,
 * a cord across the top right and a wax seal in the corner (`seal` is its colour: green for good news, red for bad).
 * `rod` is the height of a roll in pixels. Pure drawing, no state.
 */
export function drawScroll(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, seal: number, rod = 6, sealTop = false): void {
  const iy = y + rod - 1;
  const ih = h - 2 * (rod - 1);
  // the paper, a light top edge and a dark foot so it looks curved
  g.fillStyle(PAPER, 1);
  g.fillRect(x + 2, iy, w - 4, ih);
  g.fillStyle(PAPER_LIGHT, 0.7);
  g.fillRect(x + 2, iy, w - 4, 3);
  g.fillStyle(PAPER_DARK, 0.55);
  g.fillRect(x + 2, iy + ih - 3, w - 4, 3);
  g.fillStyle(PAPER_DARK, 0.35);
  g.fillRect(x + 2, iy, 3, ih);
  g.fillRect(x + w - 5, iy, 3, ih);
  // embossed border: a dark line and a light one just inside it
  g.lineStyle(1, 0x7a5a2a, 0.9);
  g.strokeRect(x + 6.5, iy + 4.5, w - 13, ih - 9);
  g.lineStyle(1, 0xfff4d0, 0.7);
  g.strokeRect(x + 7.5, iy + 5.5, w - 15, ih - 11);
  // the two rolls
  for (const ry of [y, y + h - rod]) {
    g.fillStyle(ROD_DARK, 1);
    g.fillRoundedRect(x, ry, w, rod, 3);
    g.fillStyle(ROD, 1);
    g.fillRoundedRect(x + 1, ry + 1, w - 2, rod - 2, 2);
    g.fillStyle(ROD_LIGHT, 0.9);
    g.fillRect(x + 4, ry + 1, w - 8, 1);
    g.fillStyle(ROD_DARK, 1);
    g.fillCircle(x + 1, ry + rod / 2, rod / 2 + 1);
    g.fillCircle(x + w - 1, ry + rod / 2, rod / 2 + 1);
    g.fillStyle(ROD_LIGHT, 1);
    g.fillCircle(x + 1, ry + rod / 2, rod / 2 - 1);
    g.fillCircle(x + w - 1, ry + rod / 2, rod / 2 - 1);
  }
  // the cord: a loop hanging over the top roll at the right and a knot
  const cx = x + Math.round(w * (sealTop ? 0.66 : 0.82));
  g.lineStyle(2, 0x6a3a1a, 1);
  g.lineBetween(cx, y + 1, cx - 4, y + rod + 6);
  g.lineBetween(cx + 4, y + 1, cx + 7, y + rod + 7);
  g.fillStyle(0x6a3a1a, 1);
  g.fillCircle(cx + 1, y + rod / 2, 2);
  // the wax seal at the bottom left of the paper
  const sx = sealTop ? x + Math.round(w * 0.5) : x + 15;
  const sy = sealTop ? iy + 13 : iy + ih - 11;
  g.fillStyle(seal, 1);
  g.fillCircle(sx, sy, 6);
  g.fillStyle(0xffffff, 0.25);
  g.fillCircle(sx - 2, sy - 2, 2);
  g.lineStyle(1, 0x000000, 0.45);
  g.strokeCircle(sx, sy, 6);
  g.strokeCircle(sx, sy, 3);
}
