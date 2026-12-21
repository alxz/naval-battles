// HC-3 (your wish 21 Dec): the way the helmsman is taking you along the chart route, as a line of points for the game window:
// from the ship round the land he knows (legs) to the next point, then on through the later points. A course by a click has no route points.
import type { AutoRoute } from '../sim/types';

export interface Pt {
  x: number;
  y: number;
}

/** The ship, then the turning points to the next route point, then each later point (with its turning points). Empty without points. */
export function routePolyline(ship: Pt, route: Pick<AutoRoute, 'points' | 'legs' | 'legsFor' | 'later'> | undefined): Pt[] {
  if (!route || route.points.length === 0) return [];
  const first = route.points[0]!;
  const legsFit = !!route.legs && route.legs.length > 0 && !!route.legsFor && route.legsFor.x === first.x && route.legsFor.y === first.y;
  const out: Pt[] = [{ x: ship.x, y: ship.y }];
  if (legsFit) out.push(...route.legs!.map((p) => ({ x: p.x, y: p.y })));
  else out.push({ x: first.x, y: first.y });
  for (let k = 1; k < route.points.length; k++) {
    for (const p of route.later?.[k - 1] ?? []) out.push({ x: p.x, y: p.y });
    out.push({ x: route.points[k]!.x, y: route.points[k]!.y });
  }
  return out;
}

/** Cut a polyline to the first `maxM` metres (the game window shows no more). */
export function clipPolyline(line: readonly Pt[], maxM: number): Pt[] {
  const out: Pt[] = [];
  let left = maxM;
  for (let i = 0; i < line.length; i++) {
    const p = line[i]!;
    if (i === 0) {
      out.push({ x: p.x, y: p.y });
      continue;
    }
    const q = line[i - 1]!;
    const len = Math.hypot(p.x - q.x, p.y - q.y);
    if (len >= left) {
      const k = len > 0 ? left / len : 0;
      out.push({ x: q.x + (p.x - q.x) * k, y: q.y + (p.y - q.y) * k });
      return out;
    }
    left -= len;
    out.push({ x: p.x, y: p.y });
  }
  return out;
}
