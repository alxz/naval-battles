// M3b (D83): the storm band at the edge of the open area. The rest of the Caribbean is closed for now;
// a band of fog and a current that pushes ships back lies in front of the reef wall (a thin strip of
// "land" along the edge, see reefs() in sim/data.ts). Bots treat the band as a shore (sim/path.ts, sim/bot.ts).
import stormJson from '../data/storm.json';
import { WORLD } from './data';
import type { ShipState, WorldBounds } from './types';

export interface StormParams {
  pushMps: number; // the current at the wall, towards the middle of the sea (it grows with the depth)
  fogDepth: number; // fog of this strength at the wall (1 = thick); it thins out towards the inner edge
}

export const STORM: StormParams = stormJson;

/** How far inside the open area's edge a point lies, in metres (negative outside). */
export function edgeDistance(x: number, y: number, w: WorldBounds = WORLD): number {
  return Math.min(x - w.minX, w.maxX - x, y - w.minY, w.maxY - y);
}

/** How deep in the storm band a point is: 0 outside the band, 1 at the wall. */
export function stormDepth(x: number, y: number, w: WorldBounds = WORLD): number {
  const band = w.stormBandM ?? 0;
  if (band <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - edgeDistance(x, y, w) / band));
}

/** The fog the storm adds at a point (0 outside the band; the inner half is only haze). */
export function stormFog(x: number, y: number, p: StormParams = STORM, w: WorldBounds = WORLD): number {
  return Math.min(1, stormDepth(x, y, w) * p.fogDepth);
}

/** The current at a point: metres per second towards the middle of the open area (0 outside the band). */
export function stormCurrent(x: number, y: number, p: StormParams = STORM, w: WorldBounds = WORLD): { x: number; y: number } {
  const depth = stormDepth(x, y, w);
  if (depth <= 0) return { x: 0, y: 0 };
  // Away from the nearest edge (at a corner, from both).
  const band = w.stormBandM ?? 0;
  const push = (d: number): number => Math.max(0, 1 - d / band);
  const vx = push(x - w.minX) - push(w.maxX - x);
  const vy = push(y - w.minY) - push(w.maxY - y);
  const len = Math.hypot(vx, vy) || 1;
  return { x: (vx / len) * p.pushMps * depth, y: (vy / len) * p.pushMps * depth };
}

/** One step for one ship: the current of the storm band moves it (nothing outside the band). */
export function pushShip(ship: ShipState, dt: number, p: StormParams = STORM, w: WorldBounds = WORLD): void {
  const c = stormCurrent(ship.x, ship.y, p, w);
  ship.x += c.x * dt;
  ship.y += c.y * dt;
}
