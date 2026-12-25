// UI-10: a brush for pixel pictures painted by code: shapes with curves, thick lines, ovals, a mask, a dark outline. Every pixel is either
// painted or not (no soft edges), so a picture stays pixel art when the page makes it bigger. Pure: no Phaser, no page.

/** A point of an outline: [x, y] a straight line there; [x1, y1, x2, y2, x, y] a curve (Bezier) with two handles. */
export type Stop = readonly [number, number] | readonly [number, number, number, number, number, number];
type Xy = readonly [number, number];
const CURVE_STEPS = 14;

function flat(stops: readonly Stop[]): Xy[] {
  const out: Xy[] = [];
  for (const s of stops) {
    if (s.length === 2) {
      out.push(s);
      continue;
    }
    const [x1, y1, x2, y2, x, y] = s;
    const [x0, y0] = out[out.length - 1]!;
    for (let i = 1; i <= CURVE_STEPS; i++) {
      const t = i / CURVE_STEPS;
      const u = 1 - t;
      out.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y]);
    }
  }
  return out;
}

export class PixelPaint {
  readonly w: number;
  readonly h: number;
  readonly rgba: Uint8ClampedArray;
  private masks: Uint8Array[] = [];
  private dx = 0;
  private dy = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.rgba = new Uint8ClampedArray(w * h * 4);
  }

  /** Everything after this is painted so far to the side. */
  shift(dx: number, dy: number): void {
    this.dx = dx;
    this.dy = dy;
  }

  private put(x: number, y: number, c: readonly [number, number, number]): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const mask = this.masks[this.masks.length - 1];
    const i = y * this.w + x;
    if (mask && !mask[i]) return;
    this.rgba[i * 4] = c[0];
    this.rgba[i * 4 + 1] = c[1];
    this.rgba[i * 4 + 2] = c[2];
    this.rgba[i * 4 + 3] = 255;
  }

  private inside(stops: readonly Stop[], each: (x: number, y: number) => void): void {
    const pts = flat(stops).map(([x, y]): Xy => [x + this.dx, y + this.dy]);
    const top = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1]))));
    const low = Math.min(this.h - 1, Math.ceil(Math.max(...pts.map((p) => p[1]))));
    for (let y = top; y <= low; y++) {
      const cross: { x: number; way: number }[] = [];
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length]!;
        const yc = y + 0.5;
        if (a[1] <= yc === b[1] <= yc) return;
        cross.push({ x: a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), way: b[1] > a[1] ? 1 : -1 });
      });
      cross.sort((p, q) => p.x - q.x);
      let wind = 0;
      cross.forEach((c, i) => {
        wind += c.way;
        const next = cross[i + 1];
        if (wind === 0 || !next) return;
        for (let x = Math.max(0, Math.ceil(c.x - 0.5)); x < Math.min(this.w, next.x - 0.5 + 1e-9); x++) each(x, y);
      });
    }
  }

  fill(colour: string, stops: readonly Stop[]): void {
    const c = rgb(colour);
    this.inside(stops, (x, y) => this.put(x, y, c));
  }

  line(colour: string, width: number, stops: readonly Stop[]): void {
    const c = rgb(colour);
    const r = Math.max(0.5, width / 2);
    const pts = flat(stops).map(([x, y]): Xy => [x + this.dx, y + this.dy]);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]!;
      const [bx, by] = pts[i]!;
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
      for (let y = Math.floor(Math.min(ay, by) - r); y <= Math.max(ay, by) + r; y++) {
        for (let x = Math.floor(Math.min(ax, bx) - r); x <= Math.max(ax, bx) + r; x++) {
          const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x + 0.5 - ax) * (bx - ax) + (y + 0.5 - ay) * (by - ay)) / len2));
          if (Math.hypot(x + 0.5 - ax - t * (bx - ax), y + 0.5 - ay - t * (by - ay)) <= r) this.put(x, y, c);
        }
      }
    }
  }

  oval(colour: string, cx: number, cy: number, rx: number, ry = rx): void {
    const c = rgb(colour);
    const x0 = cx + this.dx;
    const y0 = cy + this.dy;
    for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) if (((x + 0.5 - x0) / rx) ** 2 + ((y + 0.5 - y0) / ry) ** 2 <= 1) this.put(x, y, c);
  }

  box(colour: string, x: number, y: number, w = 1, h = 1): void {
    const c = rgb(colour);
    const x0 = Math.round(x + this.dx);
    const y0 = Math.round(y + this.dy);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x0 + i, y0 + j, c);
  }

  /** Paint only inside this shape until `endClip`. */
  clip(stops: readonly Stop[]): void {
    const mask = new Uint8Array(this.w * this.h);
    this.inside(stops, (x, y) => void (mask[y * this.w + x] = 1));
    this.masks.push(mask);
  }

  endClip(): void {
    this.masks.pop();
  }

  /** A dark line round everything painted so far (on a layer with nothing behind it). */
  outline(colour: string): void {
    const c = rgb(colour);
    const full = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < this.w && y < this.h && this.rgba[(y * this.w + x) * 4 + 3] === 255;
    const edge: Xy[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!full(x, y) && (full(x + 1, y) || full(x - 1, y) || full(x, y + 1) || full(x, y - 1))) edge.push([x, y]);
    for (const [x, y] of edge) this.put(x, y, c);
  }

  /** Another layer of the same size on top. */
  lay(layer: PixelPaint): void {
    for (let i = 0; i < this.rgba.length; i += 4) if (layer.rgba[i + 3] === 255) this.rgba.set(layer.rgba.subarray(i, i + 4), i);
  }
}

const known = new Map<string, readonly [number, number, number]>();
function rgb(colour: string): readonly [number, number, number] {
  let c = known.get(colour);
  if (!c) known.set(colour, (c = [parseInt(colour.slice(1, 3), 16), parseInt(colour.slice(3, 5), 16), parseInt(colour.slice(5, 7), 16)]));
  return c;
}

/** Dithering: the step 0..15/16 at which this pixel goes over to the next colour (a 4 x 4 pattern): soft skies with few colours. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dithered(colours: readonly string[], k: number, x: number, y: number): string {
  const at = Math.max(0, Math.min(colours.length - 1, k));
  const i = Math.floor(at);
  return colours[Math.min(colours.length - 1, i + (at - i > (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 ? 1 : 0))]!;
}

/** Numbers that look thrown but are the same every time (grain of wood, clouds of sand): the picture never flickers. */
export function grain(seed: number): (n: number) => number {
  let s = seed >>> 0;
  return (n) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 4294967296) * n);
  };
}
