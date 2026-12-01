// 3m: the shapes of the Christmas island (look only). Pure: lakes and mountain ranges come from a hash and
// the island's outline, so every tile of the map draws the same ones. scenes/MapTiles.ts and WinterIsland.ts draw them.
import { distanceToSegment } from '../sim/geometry';
import { hash01 } from './mapDetail';

export interface Pt {
  x: number;
  y: number;
}
export interface Lake {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
export interface Peak {
  x: number;
  y: number;
  h: number; // height of the picture, in pixels
}

const LAKE_CELL_M = 130;

/** The frozen lakes whose centre lies in the cells round the box; each stays inside the island and off the mountains. */
export function lakesNear(box: { minX: number; minY: number; maxX: number; maxY: number }, inside: (p: Pt) => boolean, onMountain: (p: Pt) => boolean): Lake[] {
  const out: Lake[] = [];
  const x0 = Math.floor((box.minX - 40) / LAKE_CELL_M);
  const x1 = Math.floor((box.maxX + 40) / LAKE_CELL_M);
  const y0 = Math.floor((box.minY - 40) / LAKE_CELL_M);
  const y1 = Math.floor((box.maxY + 40) / LAKE_CELL_M);
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      if (hash01(cx, cy, 21) < 0.4) continue;
      const rx = 18 + 26 * hash01(cx, cy, 24); // 18 to 44 m
      const ry = rx * (0.5 + 0.3 * hash01(cx, cy, 25));
      const x = (cx + 0.25 + 0.5 * hash01(cx, cy, 22)) * LAKE_CELL_M;
      const y = (cy + 0.25 + 0.5 * hash01(cx, cy, 23)) * LAKE_CELL_M;
      const ok = [[0, 0], [rx, 0], [-rx, 0], [0, ry], [0, -ry]].every(([dx, dy]) => inside({ x: x + dx!, y: y + dy! }) && !onMountain({ x: x + dx!, y: y + dy! }));
      if (ok) out.push({ x, y, rx, ry });
    }
  return out;
}

export function inLake(lakes: readonly Lake[], x: number, y: number, margin = 0): boolean {
  return lakes.some((l) => ((x - l.x) / (l.rx + margin)) ** 2 + ((y - l.y) / (l.ry + margin)) ** 2 <= 1);
}

/**
 * Two mountain ranges across the island: a long one along its long axis through the middle, a shorter one branching
 * off at an angle. Peaks stand every ~12 m, higher in the middle of a range; none within `shoreM` of the shore.
 */
export function mountainRanges(polygon: readonly Pt[], inside: (p: Pt) => boolean, shoreM = 70): Peak[] {
  if (polygon.length < 3) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sx = 0;
  let sy = 0;
  for (const p of polygon) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    sx += p.x;
    sy += p.y;
  }
  // The middle of the island: the mean of the outline, moved to the nearest inside point on the long axis if needed.
  const long = maxX - minX >= maxY - minY ? { x: 1, y: 0 } : { x: 0, y: 1 };
  let c: Pt = { x: sx / polygon.length, y: sy / polygon.length };
  if (!inside(c)) {
    for (let r = 20; r < 2000 && !inside(c); r += 20) {
      for (const a of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const t = { x: c.x + Math.cos((a * Math.PI) / 4) * r, y: c.y + Math.sin((a * Math.PI) / 4) * r };
        if (inside(t)) {
          c = t;
          break;
        }
      }
    }
  }
  const farFromShore = (p: Pt): boolean => {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) if (distanceToSegment(p, polygon[j]!, polygon[i]!) < shoreM) return false;
    return true;
  };
  const peaks: Peak[] = [];
  const range = (dir: Pt, from: number, to: number, base: number, salt: number): void => {
    const span = to - from;
    for (let d = from; d <= to; d += 14) {
      const k = Math.floor(d / 14);
      const wobble = (hash01(k, salt, 31) - 0.5) * 40 * Math.sin((d / 150) * 1.3 + salt); // the ridge meanders
      const p = { x: c.x + dir.x * d - dir.y * wobble, y: c.y + dir.y * d + dir.x * wobble };
      if (!inside(p) || !farFromShore(p)) continue;
      const bell = Math.max(0, 1 - ((d - (from + span / 2)) / (span / 2)) ** 2); // 0 at the ends, 1 in the middle
      const h = base * (0.45 + 0.55 * bell) * (0.8 + 0.4 * hash01(k, salt, 32));
      const side = (hash01(k, salt, 33) - 0.5) * 36;
      peaks.push({ x: p.x - dir.y * side, y: p.y + dir.x * side, h });
    }
  };
  range(long, -420, 420, 26, 1);
  const a = 0.6;
  range({ x: long.x * Math.cos(a) - long.y * Math.sin(a), y: long.x * Math.sin(a) + long.y * Math.cos(a) }, 0, 360, 20, 2);
  return peaks.sort((p, q) => p.y - q.y);
}

/** Is this spot on a mountain (a peak within `width` metres)? Used to keep trees off the mountains. */
export function onMountain(peaks: readonly Peak[], x: number, y: number, width = 42): boolean {
  return peaks.some((p) => Math.abs(p.x - x) < width && Math.abs(p.y - y) < width && Math.hypot(p.x - x, p.y - y) < width);
}
