import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';

// Squadrons 3 (your idea 9 Dec): the minimap's frame is an old map scroll: parchment strips at the sides and a rolled rod above
// and below, the rods a little wider than the map (see MAP_FRAME). Plain pixels, drawn once when the map moves.
const OUT = 0x3b2410;
const DARK = 0x8a5f2c;
const MID = 0xb98a4a;
const LIGHT = 0xd9bd85;
const HI = 0xf0dcab;
/** The rows of a rod, top to bottom: outline, shade, highlight, parchment, shadow, outline (a small one on a compact phone). */
const ROD: readonly number[] = [OUT, MID, HI, LIGHT, DARK, OUT];
const ROD_SMALL: readonly number[] = [OUT, HI];

/** Draw the scroll round `map` (the sea's box, screen px): the sides MAP_FRAME.x wide, the rods MAP_FRAME.y high. */
export function drawMapScroll(g: Phaser.GameObjects.Graphics, map: Rect, frame: { x: number; y: number }): void {
  const fx = frame.x;
  const rod = frame.y >= 6 ? ROD : ROD_SMALL;
  const x0 = Math.round(map.x);
  const y0 = Math.round(map.y);
  const w = Math.round(map.w);
  const h = Math.round(map.h);
  // The sides: a strip of parchment with a dark edge on the map side (a little shadow) and an outline outside.
  for (const left of [true, false]) {
    const cols = fx >= 4 ? (left ? [OUT, LIGHT, DARK] : [DARK, LIGHT, OUT]) : left ? [OUT, DARK] : [DARK, OUT];
    const sx = left ? x0 - cols.length : x0 + w;
    cols.forEach((c, i) => g.fillStyle(c, 1).fillRect(sx + i, y0, 1, h));
  }
  // The rods: above and below, FX px wider than the sides; the corners are rounded and the ends show a little curl.
  for (const top of [true, false]) {
    const ry = top ? y0 - rod.length : y0 + h;
    const rx = x0 - fx;
    const rw = w + 2 * fx;
    rod.forEach((c, i) => {
      const inset = i === 0 || i === rod.length - 1 ? 1 : 0;
      g.fillStyle(c, 1).fillRect(rx + inset, ry + i, rw - 2 * inset, 1);
    });
    // The curl at both ends: a dark spiral dot.
    if (rod.length < 6) continue;
    g.fillStyle(OUT, 1);
    g.fillRect(rx + 1, ry + 2, 1, 2);
    g.fillRect(rx + rw - 2, ry + 2, 1, 2);
    g.fillStyle(DARK, 1);
    g.fillRect(rx + 2, ry + 3, 1, 1);
    g.fillRect(rx + rw - 3, ry + 3, 1, 1);
  }
}
