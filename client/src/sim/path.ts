// Finding a way round the land (M3 step 6c).
//
// Until now a bot steered straight at its goal and turned away when land came near (avoidLand).
// That fails where the land lies between: a harbour at the end of an inlet, a deep bay, the far
// side of an island. Your logs: bots circling for minutes in the Isla Verde harbour, or nosing
// into the bay north-west of it, because the straight line to the enemy or to the inlet crossed land.
//
// So the sea is cut into square cells (a "water grid", made once for a set of islands):
//   a cell is open when its middle is at least `clearanceM` metres from any land.
// A* (the classic shortest-path search) then finds a chain of open cells from the ship to the goal,
// and the chain is pulled tight into a few straight legs (each leg stays on open cells).
// Bots use it only when the straight line to the goal is blocked; in open sea nothing changes.

import { WORLD } from './data';
import { edgeDistance } from './storm';
import type { Island } from './types';

export interface WaterGrid {
  cellM: number;
  minX: number;
  minY: number;
  cols: number;
  rows: number;
  /** 1 = open water (far enough from land), 0 = land or too close to it. */
  open: Uint8Array;
  /**
   * M3 step 6e (speed): for each cell, the distance to the nearest land cell, in cells, measured
   * along the grid (steps of 1 and diagonals of 1.414). A step along the grid is never shorter than
   * the straight line, so landClearM() divides by 1.0824 (the worst case) and subtracts a cell and a
   * half: what it returns is never more than the true free radius.
   */
  landDist: Float32Array;
}

export interface Point {
  x: number;
  y: number;
}

/** Cell size and room to the shore of the bots' grid. */
export const GRID_CELL_M = 10;
export const GRID_CLEARANCE_M = 16;

/** Metres beyond the storm band's inner edge that a route keeps clear of (a hull and some room). */
export const STORM_ROUTE_MARGIN_M = 90;

/**
 * M4g (helmsman): the cells of one island's land on a grid (origin minX / minY, cols x rows): each row's middle line
 * crossing the island's edges, plus the cells its edges pass through (thin things: a pier, a moored boat).
 * Was the inner loop of buildWaterGrid; the helmsman uses it for one island at a time.
 */
export function rasterIsland(poly: readonly Point[], minX: number, minY: number, cellM: number, cols: number, rows: number, mark: (cell: number) => void): void {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of poly) {
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  const r0 = Math.max(0, Math.floor((y0 - minY) / cellM));
  const r1 = Math.min(rows - 1, Math.ceil((y1 - minY) / cellM));
  for (let r = r0; r <= r1; r++) {
    const y = minY + (r + 0.5) * cellM;
    const xs: number[] = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[j]!;
      const b = poly[i]!;
      if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k]! - minX) / cellM - 0.5));
      const c1 = Math.min(cols - 1, Math.floor((xs[k + 1]! - minX) / cellM - 0.5));
      for (let c = c0; c <= c1; c++) mark(r * cols + c);
    }
  }
  // Thin things (a pier, a moored boat) may miss every cell middle: close the cells their edges
  // pass through (sampled every half cell; M3 step 6e, before only the corners).
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j]!;
    const b = poly[i]!;
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (cellM / 2)));
    for (let k = 0; k <= steps; k++) {
      const c = Math.floor((a.x + ((b.x - a.x) * k) / steps - minX) / cellM);
      const r = Math.floor((a.y + ((b.y - a.y) * k) / steps - minY) / cellM);
      if (c >= 0 && c < cols && r >= 0 && r < rows) mark(r * cols + c);
    }
  }
}

/**
 * The water grid of these islands: every cell whose middle is on land is closed, then every cell
 * within `clearanceM` of a closed one is closed too (a disc round each land cell).
 */
export function buildWaterGrid(islands: readonly Island[], cellM = GRID_CELL_M, clearanceM = GRID_CLEARANCE_M): WaterGrid {
  // The whole sea (data/world.json), and any land beyond it.
  let minX = WORLD.minX;
  let minY = WORLD.minY;
  let maxX = WORLD.maxX;
  let maxY = WORLD.maxY;
  for (const island of islands)
    for (const p of island.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  const cols = Math.max(1, Math.ceil((maxX - minX) / cellM));
  const rows = Math.max(1, Math.ceil((maxY - minY) / cellM));
  const land = new Uint8Array(cols * rows);
  // Land: scan each island row by row (rasterIsland).
  for (const island of islands) rasterIsland(island.points, minX, minY, cellM, cols, rows, (cell) => (land[cell] = 1));
  // M3b (D83): the storm band at the edge is a shore for the bots. M3b 3c (headless seed 777: a frigate lay in the
  // 50 m strip between the north coast of Cuba and the band): the band counts STORM_ROUTE_MARGIN_M wider for a
  // route, so a strip narrower than a ship is closed.
  if ((WORLD.stormBandM ?? 0) > 0) {
    const closed = (WORLD.stormBandM ?? 0) + STORM_ROUTE_MARGIN_M;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) if (edgeDistance(minX + (c + 0.5) * cellM, minY + (r + 0.5) * cellM) < closed) land[r * cols + c] = 1;
  }
  // Distance to land, in cells (two sweeps: from the top left, then from the bottom right).
  const landDist = new Float32Array(cols * rows);
  for (let i = 0; i < landDist.length; i++) landDist[i] = land[i] ? 0 : 1e9;
  const relax = (r: number, c: number, dr: number, dc: number, w: number): void => {
    const rr = r + dr;
    const cc = c + dc;
    if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) return;
    const d = landDist[rr * cols + cc]! + w;
    if (d < landDist[r * cols + c]!) landDist[r * cols + c] = d;
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      relax(r, c, 0, -1, 1);
      relax(r, c, -1, 0, 1);
      relax(r, c, -1, -1, Math.SQRT2);
      relax(r, c, -1, 1, Math.SQRT2);
    }
  for (let r = rows - 1; r >= 0; r--)
    for (let c = cols - 1; c >= 0; c--) {
      relax(r, c, 0, 1, 1);
      relax(r, c, 1, 0, 1);
      relax(r, c, 1, 1, Math.SQRT2);
      relax(r, c, 1, -1, Math.SQRT2);
    }
  // Room to the shore: a disc of radius clearanceM round each land cell.
  const reach = Math.ceil(clearanceM / cellM);
  const disc: number[][] = [];
  for (let dr = -reach; dr <= reach; dr++)
    for (let dc = -reach; dc <= reach; dc++) if (Math.hypot(dr, dc) * cellM <= clearanceM) disc.push([dr, dc]);
  const open = new Uint8Array(cols * rows).fill(1);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!land[r * cols + c]) continue;
      for (const [dr, dc] of disc) {
        const rr = r + dr!;
        const cc = c + dc!;
        if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) open[rr * cols + cc] = 0;
      }
    }
  return { cellM, minX, minY, cols, rows, open, landDist };
}

/**
 * At least this many metres of water round the point (M3 step 6e): a quick "no land near" answer
 * for touchesLand and the bots' look-ahead. Never more than the true distance to land; 0 off the grid.
 */
export function landClearM(g: WaterGrid, x: number, y: number): number {
  const c = Math.floor((x - g.minX) / g.cellM);
  const r = Math.floor((y - g.minY) / g.cellM);
  if (c < 0 || c >= g.cols || r < 0 || r >= g.rows) return 0;
  return Math.max(0, (g.landDist[r * g.cols + c]! / 1.0824 - 1.5) * g.cellM);
}

const grids = new WeakMap<readonly Island[], Map<number, WaterGrid>>();

/**
 * The bots' grid for this set of islands, made the first time it is asked for.
 * M3b 3e: `clearanceM` is the room a route keeps to the shore; a frigate (hull reach 43 m) needs more than a
 * sloop (19 m): with the same 16 m for all, frigates ran aground 49 times an hour on routes along coasts.
 */
export function waterGridFor(islands: readonly Island[], clearanceM = GRID_CLEARANCE_M): WaterGrid {
  let byClearance = grids.get(islands);
  if (!byClearance) {
    byClearance = new Map();
    grids.set(islands, byClearance);
  }
  let grid = byClearance.get(clearanceM);
  if (!grid) {
    grid = buildWaterGrid(islands, GRID_CELL_M, clearanceM);
    byClearance.set(clearanceM, grid);
  }
  return grid;
}

/**
 * The room to the shore a route keeps for a hull of this size: its reach (half the diagonal), rounded UP to steps of 5 m, never under the default.
 * M3b 3j: it was rounded to the nearest step, so a fluyt (reach 32.5 m) got 30 m and touched the shore on a route it kept to the letter.
 */
export function routeClearanceM(length: number, beam: number): number {
  return Math.max(GRID_CLEARANCE_M, Math.ceil(Math.hypot(length, beam) / 2 / 5) * 5);
}

function cellOf(g: WaterGrid, x: number, y: number): { c: number; r: number } {
  return { c: Math.floor((x - g.minX) / g.cellM), r: Math.floor((y - g.minY) / g.cellM) };
}

/** Is this point in an open cell? (Outside the grid counts as closed.) */
export function isOpenAt(g: WaterGrid, x: number, y: number): boolean {
  const { c, r } = cellOf(g, x, y);
  return c >= 0 && c < g.cols && r >= 0 && r < g.rows && g.open[r * g.cols + c] === 1;
}

/**
 * Does the straight line from a to b stay on open cells? Checked every half cell.
 * The first and last `skipM` metres are not checked (a ship may lie close to a shore, a goal may be in a harbour).
 */
export function lineIsOpen(g: WaterGrid, a: Point, b: Point, skipM = 0): boolean {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.ceil(length / (g.cellM / 2));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const along = t * length;
    if (along < skipM || length - along < skipM) continue;
    if (!isOpenAt(g, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
}

/** The nearest open cell to a point (rings of growing size), or null if none within `maxCells`. */
function nearestOpenCell(g: WaterGrid, x: number, y: number, maxCells = 30, accept?: (cell: number) => boolean): number | null {
  const { c, r } = cellOf(g, x, y);
  for (let ring = 0; ring <= maxCells; ring++) {
    let best: number | null = null;
    let bestD = Infinity;
    for (let dr = -ring; dr <= ring; dr++)
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr >= g.rows || cc < 0 || cc >= g.cols || !g.open[rr * g.cols + cc]) continue;
        if (accept && !accept(rr * g.cols + cc)) continue;
        const d = dr * dr + dc * dc;
        if (d < bestD) {
          bestD = d;
          best = rr * g.cols + cc;
        }
      }
    if (best !== null) return best;
  }
  return null;
}

function middleOf(g: WaterGrid, cell: number): Point {
  return { x: g.minX + ((cell % g.cols) + 0.5) * g.cellM, y: g.minY + (Math.floor(cell / g.cols) + 0.5) * g.cellM };
}

/**
 * M3 step 6e (speed): A* leans this much harder toward the goal than plain A*. The way found may be
 * up to this share longer than the shortest one (in practice a few per cent, and it is pulled tight
 * afterwards), but the search looks at far fewer cells: a long way round an island took up to 11 ms.
 */
const HEURISTIC_WEIGHT = 1.4;

interface SearchBuffers {
  n: number;
  generation: number;
  cost: Float32Array;
  score: Float32Array;
  came: Int32Array;
  done: Uint8Array;
  stamp: Uint32Array;
}
/** One set of arrays per grid size (M3b: the fine grid and the coarse one take turns). */
const buffersBySize = new Map<number, SearchBuffers>();

/** The A* arrays for a grid of n cells, made once per grid size. */
function searchBuffers(n: number): SearchBuffers {
  let b = buffersBySize.get(n);
  if (!b || b.generation > 4e9) {
    b = { n, generation: 0, cost: new Float32Array(n), score: new Float32Array(n), came: new Int32Array(n), done: new Uint8Array(n), stamp: new Uint32Array(n) };
    buffersBySize.set(n, b);
  }
  return b;
}

/** A small binary heap of cell numbers, ordered by a score array. */
class Heap {
  private items: number[] = [];
  private readonly score: Float32Array;
  constructor(score: Float32Array) {
    this.score = score;
  }
  get size(): number {
    return this.items.length;
  }
  push(cell: number): void {
    const a = this.items;
    a.push(cell);
    let i = a.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (this.score[a[up]!]! <= this.score[a[i]!]!) break;
      [a[up], a[i]] = [a[i]!, a[up]!];
      i = up;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.score[a[l]!]! < this.score[a[m]!]!) m = l;
        if (r < a.length && this.score[a[r]!]! < this.score[a[m]!]!) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}

/**
 * The way from `from` to `to` over open water: a list of points (turning points, then the goal),
 * not counting the start. Null if there is no way (or the search gave up after `maxCells` cells).
 * A start or goal on a closed cell (close to a shore) begins and ends at the nearest open cell.
 */
export function findRoute(g: WaterGrid, from: Point, to: Point, maxCells = 60000, accept?: (cell: number) => boolean): Point[] | null {
  const start = nearestOpenCell(g, from.x, from.y, 30, accept);
  const goal = nearestOpenCell(g, to.x, to.y, 30, accept);
  if (start === null || goal === null) return null;
  // M3 step 6e (speed): the search's arrays are made once and reused; a cell's numbers count only
  // when its stamp is this search's (before, four arrays of 240,000 cells were made for every
  // search: the garbage collector had to clear about 4 MB each time).
  const n = g.cols * g.rows;
  const b = searchBuffers(n);
  const gen = ++b.generation;
  const { cost, score, came, done, stamp } = b;
  const touch = (cell: number): void => {
    if (stamp[cell] !== gen) {
      stamp[cell] = gen;
      cost[cell] = Infinity;
      score[cell] = Infinity;
      came[cell] = -1;
      done[cell] = 0;
    }
  };
  const gc = goal % g.cols;
  const gr = Math.floor(goal / g.cols);
  const guess = (cell: number): number => {
    const dc = Math.abs((cell % g.cols) - gc);
    const dr = Math.abs(Math.floor(cell / g.cols) - gr);
    return Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr); // octile distance, in cells
  };
  touch(start);
  touch(goal);
  cost[start] = 0;
  score[start] = HEURISTIC_WEIGHT * guess(start);
  const heap = new Heap(score);
  heap.push(start);
  let seen = 0;
  while (heap.size > 0) {
    const cell = heap.pop();
    if (done[cell]) continue;
    done[cell] = 1;
    if (cell === goal) break;
    if (++seen > maxCells) return null;
    const c = cell % g.cols;
    const r = Math.floor(cell / g.cols);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr >= g.rows || cc < 0 || cc >= g.cols) continue;
        const next = rr * g.cols + cc;
        if (!g.open[next]) continue;
        touch(next);
        if (done[next]) continue;
        // A diagonal step may not cut a closed corner.
        if (dr !== 0 && dc !== 0 && (!g.open[r * g.cols + cc] || !g.open[rr * g.cols + c])) continue;
        const step = dr !== 0 && dc !== 0 ? Math.SQRT2 : 1;
        const tentative = cost[cell]! + step;
        if (tentative < cost[next]!) {
          cost[next] = tentative;
          came[next] = cell;
          score[next] = tentative + HEURISTIC_WEIGHT * guess(next);
          heap.push(next);
        }
      }
  }
  if (!done[goal]) return null;
  const cells: number[] = [];
  for (let cell = goal; cell !== -1; cell = came[cell]!) cells.push(cell);
  cells.reverse();
  // Pull the chain tight: from each turning point, go to the farthest cell still in a straight open line.
  const points = cells.map((cell) => middleOf(g, cell));
  const route: Point[] = [];
  let at = 0;
  while (at < points.length - 1) {
    let far = at + 1;
    for (let k = at + 2; k < points.length; k++) {
      if (!lineIsOpen(g, points[at]!, points[k]!)) break;
      far = k;
    }
    route.push(points[far]!);
    at = far;
  }
  if (route.length === 0) route.push(middleOf(g, goal));
  return route;
}

/**
 * M3b (D48): the coarse navigation grid for long trips round islands: cells of 40 m and 64 m of room to
 * the shore (the fine grid asks 16 m, so a way found here is open on the fine grid too).
 * 15 x 7 km is only about 70,000 cells, so a whole crossing of the map is one cheap search.
 */
export const COARSE_CELL_M = 40;
export const COARSE_CLEARANCE_M = 64;
/** Trips longer than this (metres, straight line) are planned on the coarse grid first. */
export const COARSE_FROM_M = 700;
/** The most fine cells a search for the first or last leg of a long trip may look at (about 2 km of coast). */
export const STITCH_CELLS = 20000;

interface CoarseGrid {
  grid: WaterGrid;
  /** Per cell: the number of its piece of open water (-1 = closed). */
  piece: Int32Array;
  /** The number of the biggest piece (the open sea). */
  sea: number;
}

const coarseGrids = new WeakMap<readonly Island[], CoarseGrid>();

/** Numbers the pieces of open water of a grid (cells joined side to side) and finds the biggest. */
export function waterPieces(g: WaterGrid): { piece: Int32Array; sea: number } {
  const piece = new Int32Array(g.cols * g.rows).fill(-1);
  let sea = -1;
  let seaSize = 0;
  let next = 0;
  const stack: number[] = [];
  for (let i = 0; i < piece.length; i++) {
    if (!g.open[i] || piece[i]! >= 0) continue;
    const id = next++;
    let size = 0;
    piece[i] = id;
    stack.push(i);
    while (stack.length > 0) {
      const cell = stack.pop()!;
      size++;
      const c = cell % g.cols;
      const r = (cell - c) / g.cols;
      const near = [c > 0 ? cell - 1 : -1, c < g.cols - 1 ? cell + 1 : -1, r > 0 ? cell - g.cols : -1, r < g.rows - 1 ? cell + g.cols : -1];
      for (const k of near) {
        if (k >= 0 && g.open[k] && piece[k]! < 0) {
          piece[k] = id;
          stack.push(k);
        }
      }
    }
    if (size > seaSize) {
      seaSize = size;
      sea = id;
    }
  }
  return { piece, sea };
}

function coarseFor(islands: readonly Island[]): CoarseGrid {
  let coarse = coarseGrids.get(islands);
  if (!coarse) {
    const grid = buildWaterGrid(islands, COARSE_CELL_M, COARSE_CLEARANCE_M);
    coarse = { grid, ...waterPieces(grid) };
    coarseGrids.set(islands, coarse);
  }
  return coarse;
}

export function coarseGridFor(islands: readonly Island[]): WaterGrid {
  return coarseFor(islands).grid;
}

/**
 * The way from `from` to `to` for a bot (M3b): short trips on the fine grid, long trips on the coarse one.
 * Review 28 Nov: the coarse trip starts and ends on the open sea (the biggest piece of coarse water,
 * never a pocket among rocks or in a harbour), and its first and last legs are planned on the fine grid
 * when the straight line is not open (a ship close to a shore, a port inside a harbour). Before, a start
 * near a shore could be moved to a coarse cell on the other side of a spit, and a start among rocks
 * found no way at all (the bot then steered straight at its goal).
 */
/** `skipM`: the first and last metres of a leg not checked (a ship may lie close to a shore; bots.json routeSkipM). */
export function planRoute(islands: readonly Island[], from: Point, to: Point, skipM = 20, clearanceM = GRID_CLEARANCE_M): Point[] | null {
  const way = planRouteOn(waterGridFor(islands, clearanceM), islands, from, to, skipM);
  // A big ship that finds no way with its room to the shore (a narrow channel) tries the default room.
  return way ?? (clearanceM > GRID_CLEARANCE_M ? planRouteOn(waterGridFor(islands), islands, from, to, skipM) : null);
}

function planRouteOn(fine: WaterGrid, islands: readonly Island[], from: Point, to: Point, skipM: number): Point[] | null {
  return planRouteGrids(fine, Math.hypot(to.x - from.x, to.y - from.y) > COARSE_FROM_M ? coarseFor(islands) : null, from, to, skipM);
}

/** M4g: the same plan on given grids (the helmsman's grids of the land he knows): `coarse` for long trips, may be null. */
export function planRouteGrids(fine: WaterGrid, coarse: { grid: WaterGrid; piece: Int32Array; sea: number } | null, from: Point, to: Point, skipM: number): Point[] | null {
  if (coarse && Math.hypot(to.x - from.x, to.y - from.y) > COARSE_FROM_M) {
    const onSea = (cell: number): boolean => coarse.piece[cell] === coarse.sea;
    const far = findRoute(coarse.grid, from, to, 80000, onSea);
    const startCell = nearestOpenCell(coarse.grid, from.x, from.y, 30, onSea);
    if (far && far.length > 0 && startCell !== null) return stitchRoute(fine, from, middleOf(coarse.grid, startCell), far, to, skipM);
  }
  return findRoute(fine, from, to);
}

/** Joins a coarse way to the real start and goal with fine legs where the straight line is not open. */
function stitchRoute(fine: WaterGrid, from: Point, entry: Point, far: Point[], to: Point, skipM: number): Point[] {
  const route: Point[] = [];
  // `entry` is where the coarse way begins (the coarse cell the start was moved to); far[0] may be a long way on.
  if (!lineIsOpen(fine, from, far[0]!, skipM)) {
    if (!lineIsOpen(fine, from, entry, skipM)) {
      const lead = findRoute(fine, from, entry, STITCH_CELLS);
      if (lead) route.push(...lead);
    } else {
      route.push(entry);
    }
  }
  route.push(...far);
  const last = route[route.length - 1]!;
  if (!lineIsOpen(fine, last, to, skipM)) {
    const tail = findRoute(fine, last, to, STITCH_CELLS);
    if (tail) route.push(...tail);
  } else if (Math.hypot(last.x - to.x, last.y - to.y) > fine.cellM) {
    route.push({ x: to.x, y: to.y });
  }
  return route;
}
