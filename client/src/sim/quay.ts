// 13c (your test 12 Dec): the ships that lie at a port's quay are real, solid things: the same list feeds the picture (scenes/PortTowns.ts)
// and the land of the sim (their hulls are 'structure' islands: other ships cannot sail through them, and the bots' routes go round).
// A small port has two ships, a medium one three, a large one four, of different classes. Pure: no Phaser, no dice (a fixed pattern).
import { pointInPolygon } from './geometry';

export interface QuayShip {
  x: number;
  y: number;
  /** The way the bow points: out to sea, off the pier (0 = east, clockwise). */
  headingRad: number;
  shipClass: string;
}

export interface QuayDims {
  length: number;
  beam: number;
}

/** The classes a port of this size keeps at its quay, in the order they lie (the first ones are used when fewer are wanted). */
const POOL: Readonly<Record<string, readonly string[]>> = {
  small: ['sloop', 'brigantine'],
  medium: ['fluyt', 'caravel', 'brigantine'],
  large: ['frigate', 'fluyt', 'caravel', 'brigantine'],
};

/** How far apart the sterns lie along the shore (metres): ships lie 45 degrees off the pier, so the hulls stay 37 m apart. */
const SPACING_M = 52;
/** 13d (your test 13 Dec: ships in the way at Port Royal and Santiago): the first ships lie this far to either side of the pier's line, so the lane to the pier stays open. */
export const LANE_HALF_M = 48;

/**
 * Where the quay ships lie: half turned (45 degrees) off the pier, sterns 14 m out along the pier, spread along the shore. The pool is
 * turned by a number from the pier's place, so neighbouring ports do not keep the same ships in the same order.
 */
export function quayLayout(pier: readonly number[], size: string, dims: Readonly<Record<string, QuayDims>>): QuayShip[] {
  const [x0, y0, x1, y1] = pier;
  const pool = POOL[size];
  if (!pool || x0 === undefined || y0 === undefined || x1 === undefined || y1 === undefined) return [];
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 1) return [];
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  const nx = -uy;
  const ny = ux;
  const turn = Math.abs(Math.round(x0 * 7 + y0 * 3)) % pool.length;
  const n = pool.length === 2 ? 2 : size === 'large' ? 4 : size === 'medium' ? 3 : 2;
  const out: QuayShip[] = [];
  for (let k = 0; k < n; k++) {
    const shipClass = pool[(k + turn) % pool.length]!;
    const half = (dims[shipClass]?.length ?? 50) / 2;
    // 13d: the ships lie in pairs to the two sides of the pier's line (none on it), each leaning its bow away from the lane
    const side = k % 2 === 0 ? -1 : 1;
    const lat = side * (LANE_HALF_M + Math.floor(k / 2) * SPACING_M);
    const heading = Math.atan2(uy, ux) + side * (Math.PI / 4);
    const sx = x0 + ux * 14 + nx * lat;
    const sy = y0 + uy * 14 + ny * lat;
    out.push({ x: sx + Math.cos(heading) * half, y: sy + Math.sin(heading) * half, headingRad: heading, shipClass });
  }
  return out;
}

/** MP 19: the places given by hand (data/moorings.json) for a port whose ships would be in the way round its pier. */
export function mooredShips(table: Readonly<Record<string, unknown>>, port: string): QuayShip[] | null {
  const list = table[port];
  if (!Array.isArray(list)) return null;
  return (list as { x: number; y: number; headingDeg: number; shipClass: string }[]).map((m) => ({ x: m.x, y: m.y, headingRad: (m.headingDeg * Math.PI) / 180, shipClass: m.shipClass }));
}

/** The hull as a polygon (a long hexagon with a pointed bow), a little inside the picture so that a ship may pass close. */
export function quayPolygon(q: QuayShip, dims: Readonly<Record<string, QuayDims>>): { x: number; y: number }[] {
  const d = dims[q.shipClass] ?? { length: 50, beam: 14 };
  const halfL = (d.length * 0.92) / 2;
  const halfB = (d.beam * 0.9) / 2;
  const c = Math.cos(q.headingRad);
  const s = Math.sin(q.headingRad);
  const at = (a: number, b: number): { x: number; y: number } => ({ x: Math.round(q.x + c * a - s * b), y: Math.round(q.y + s * a + c * b) });
  return [at(halfL, 0), at(halfL * 0.45, halfB), at(-halfL, halfB), at(-halfL, -halfB), at(halfL * 0.45, -halfB)];
}

/** The ships that really lie on water: one whose stern, middle or bow would stand on land (a bent shore) is left out, picture and hull alike. */
export function quayOnWater(ships: readonly QuayShip[], dims: Readonly<Record<string, QuayDims>>, land: readonly (readonly { x: number; y: number }[])[]): QuayShip[] {
  return ships.filter((q) => {
    const d = dims[q.shipClass]?.length ?? 50;
    const pts = [-0.5, -0.25, 0, 0.25, 0.5].map((f) => ({ x: q.x + Math.cos(q.headingRad) * d * f, y: q.y + Math.sin(q.headingRad) * d * f }));
    return !pts.some((p) => land.some((poly) => pointInPolygon(p, poly)));
  });
}
