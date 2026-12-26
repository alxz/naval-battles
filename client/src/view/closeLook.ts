// MOB-3b (your wish 26 Dec): a closer look with two fingers at a picture: the field of a village, the painting of a port. Pure: no Phaser, no page.

export interface Look {
  zoom: number; // 1 = the whole picture
  x: number; // where the picture's corner lies from the frame's corner, pixels
  y: number;
}

export const WHOLE: Look = { zoom: 1, x: 0, y: 0 };

/** The picture always covers its frame of w x h. */
export function keepIn(v: Look, w: number, h: number, max: number): Look {
  const zoom = Math.min(max, Math.max(1, v.zoom));
  const at = (p: number, size: number): number => Math.min(0, Math.max(size - size * zoom, p));
  return { zoom, x: at(v.x, w), y: at(v.y, h) };
}

/** Zoom to `zoom`; the point (px, py) of the frame stays under the fingers. */
export function lookCloser(v: Look, zoom: number, px: number, py: number, w: number, h: number, max: number): Look {
  const next = Math.min(max, Math.max(1, zoom));
  const k = next / v.zoom;
  return keepIn({ zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h, max);
}
