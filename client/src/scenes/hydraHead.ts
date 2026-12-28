import type Phaser from 'phaser';

export interface Skin {
  edge: number;
  skin: number;
  light: number;
  belly: number;
}
type Point = readonly [number, number];
type Place = (r: number, u: number) => [number, number];

const BIG = 1.5; // metres for one unit of the drawing
const HORN = 0xe8d9a8;
const HORN_DARK = 0x8a744a;

/**
 * HYD-1: a dragon head in three-quarter view: it looks at you and a little to `way` (1 right, -1 left), so both angry eyes are seen.
 * Drawn from the back to the front: horns, fins, lower jaw, skull, muzzle, fangs, eyes, brows. `r0, u0`: the end of the neck.
 * `g` is the paint in the light of the day, `glow` shines through the night (the eyes, the fire).
 */
export function drawDragonHead(g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics, at: Place, r0: number, u0: number, way: number, open: boolean, c: Skin, k: number): void {
  const put = (r: number, u: number): [number, number] => at(r0 + r * BIG * way, u0 + u * BIG);
  const poly = (colour: number, pts: readonly Point[], to = g): void => {
    to.fillStyle(colour, 1);
    to.beginPath();
    pts.forEach(([r, u], i) => (i === 0 ? to.moveTo(...put(r, u)) : to.lineTo(...put(r, u))));
    to.closePath();
    to.fillPath();
  };
  const dot = (colour: number, r: number, u: number, size: number, to = g): void => {
    to.fillStyle(colour, 1);
    to.fillCircle(...put(r, u), Math.max(0.5, size * BIG * k));
  };
  // two long horns, swept back; the far one is shorter
  poly(c.edge, [[-6, 5], [-9, 9.5], [-14.5, 14.6], [-7.4, 12.4], [-1.4, 7.4]]);
  poly(HORN, [[-4.8, 6], [-8.4, 9.8], [-12.6, 13.2], [-7.2, 11.2], [-2.4, 7.4]]);
  poly(HORN_DARK, [[-4.8, 6], [-8.4, 9.8], [-12.6, 13.2], [-7.6, 9.6]]);
  poly(c.edge, [[3, 7], [3.4, 11.4], [1.6, 15.6], [7, 11.8], [8, 6]]);
  poly(HORN, [[4, 7.4], [4.4, 11.2], [3.4, 13.6], [6.2, 11], [7, 6.6]]);
  // fins behind the cheeks
  poly(c.edge, [[-5, 4], [-13, 6.4], [-9.8, 2.6], [-13.4, 0.4], [-9, -1.2], [-11, -5], [-4, -3.4]]);
  poly(c.light, [[-5, 3], [-11, 5], [-8.4, 2], [-11.2, 0.4], [-7.6, -1.6], [-9, -3.8], [-4, -2.6]]);
  poly(c.edge, [[8, 4], [12.8, 5.4], [11.2, 2.2], [13, -0.4], [9, -1]]);
  // the lower jaw, and the red mouth
  const j = open ? -13.4 : -9.4;
  poly(c.edge, [[-3.6, -3], [-1.4, j + 1.4], [3.4, j - 1.4], [9, j - 0.8], [11, j + 2.4], [9.8, -3]]);
  poly(c.belly, [[-2, -4], [-0.4, j + 1.8], [3.8, j - 0.2], [8.4, j + 0.2], [9.8, j + 2.4], [8.8, -4]]);
  poly(0x7a1c1c, [[-1.4, -3.4], [0.6, j + 3], [4.2, j + 1.8], [8, j + 2], [9, -4]]);
  // the skull and the cheeks
  poly(c.edge, [[-7.6, 3.4], [-5, 7.6], [0, 9.4], [6, 8.4], [9.8, 4.6], [10, 0], [8, -3.4], [-3.6, -4.8], [-7.6, -1.6]]);
  poly(c.skin, [[-6.2, 3], [-4.2, 6.4], [0.2, 8], [5.4, 7.1], [8.6, 4], [8.8, 0.4], [7, -2.4], [-3, -3.6], [-6.3, -1]]);
  // the muzzle comes at you
  poly(c.edge, [[0, 3.4], [-1.8, -3.6], [-1.6, -7.2], [2.4, -9], [8, -8.8], [11.2, -6.4], [10.4, -2.4], [6.4, 3.8]]);
  poly(c.skin, [[1, 3], [-0.6, -3.6], [-0.4, -6.4], [3, -7.8], [7.6, -7.6], [10, -5.8], [9.2, -2.4], [5.6, 3.4]]);
  poly(c.light, [[1.6, 7.2], [1.8, 1], [2.4, -5], [5.6, -5.4], [7.6, -4.6], [5.4, 1], [4.4, 7]]);
  // nostrils, fangs
  dot(c.edge, 2.6, -5.6, 0.9);
  dot(c.edge, 7.6, -5.4, 0.9);
  for (const [r, u, long] of [[-0.6, -7, 4], [2.4, -8.2, 2.2], [7, -8.2, 2.2], [9.8, -6.8, 4]] as const) poly(0xfffbe8, [[r - 1, u], [r + 1, u], [r, u - long]]);
  // the eyes: almonds in dark sockets, a slit, and a brow that comes down to the nose
  const eye = (pts: readonly Point[], socket: readonly Point[], slit: readonly Point[], brow: readonly Point[]): void => {
    poly(0x160a06, socket);
    poly(0xffc22e, pts, glow);
    poly(0xd8200c, slit, glow);
    poly(c.edge, brow, glow);
  };
  eye([[-5.2, 3.2], [-2.4, 3], [0.4, 0.2], [-2.8, -0.2]], [[-6.2, 4.4], [1.4, 1.8], [1, -0.8], [-3.2, -1.2]], [[-2.9, 3], [-1.7, 2.8], [-2, -0.1], [-2.6, -0.2]], [[-7, 6], [-5.6, 3.4], [1.4, 0.4], [1.4, 2.8]]);
  eye([[9, 3.2], [7.4, 3], [5.8, 0.6], [8, 0]], [[9.8, 4.4], [5, 2], [5.2, -0.2], [8.4, -1]], [[8, 3], [7.1, 2.8], [7.2, 0.3], [7.7, 0.1]], [[10.6, 5.8], [9.6, 3.6], [5, 0.8], [4.8, 3]]);
  if (!open) return;
  dot(0xff8a2a, 4.6, -11, 4, glow);
  dot(0xfff0a0, 4.6, -11, 2.1, glow);
}
