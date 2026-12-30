// M4g (D106, your proposal 8 Dec): the helmsman who goes round the land.
//
// Before, the autopilot (D73) steered straight through your route's points and ran aground on any land between them.
// Now the boatswain at the helm:
//   1. knows only the land on your chart (the islands you have seen) and what his lookout sees on the way (less in fog):
//      an "honest" helmsman, your choice of 8 Dec;
//   2. plans the way to the next point round that land on a water grid (A*, the bots' sim/path.ts), with room to the shore
//      for the size of the ship;
//   3. when the lookout sees new land on the way, plans again (a "LAND AHEAD" message);
//   4. gives the helm back to you when an enemy warship comes close, or when he finds no way (the ship takes in sail).
// The grids of the known land are made from one mask per island (cut once, kept), so learning an island costs a copy
// of the sea's cells, not a new grid. Pure rules: no Phaser, no randomness.
import { AUTOPILOT, SHIP_CLASSES, WORLD } from './data';
import { atOdds } from './fleet';
import { edgeDistance } from './storm';
import { fogAt, fogVisibility } from './fog';
import { COARSE_CELL_M, isOpenAt, STORM_ROUTE_MARGIN_M, COARSE_CLEARANCE_M, GRID_CELL_M, lineIsOpen, planRouteGrids, rasterIsland, routeClearanceM, waterPieces } from './path';
import type { Point, WaterGrid } from './path';
import { contactOf } from './perception';
import type { AutoRoute, HelmParams, Island, ShipState, World } from './types';

/** The land a helmsman always knows: the edge of the chart (reef) and the port works (piers, moored boats). */
export function alwaysKnown(island: Island): boolean {
  return island.kind === 'reef' || island.kind === 'structure';
}

/** The islands this helmsman knows. */
export function knownIslands(islands: readonly Island[], known: readonly string[] = []): Island[] {
  const names = new Set(known);
  return islands.filter((i) => alwaysKnown(i) || names.has(i.name));
}

// --- The grids of the known land -------------------------------------------------------------------------------------

interface Mask {
  c0: number;
  r0: number;
  w: number;
  h: number;
  bits: Uint8Array; // 1 = closed by this island (its land and the room round it)
}

const masks = new WeakMap<Island, Map<string, Mask>>();
const bases = new Map<string, WaterGrid>();

/**
 * The sea with no islands, per cell size and room to the shore; made once. Only the storm band at its edge is closed
 * (as on the bots' grid: the band, STORM_ROUTE_MARGIN_M more, and the room to the shore). No distance to land is kept
 * (`landDist` all far): these grids are for planning only, not for landClearM.
 */
function baseGrid(cellM: number, clearanceM: number): WaterGrid {
  const key = `${cellM}|${clearanceM}`;
  let g = bases.get(key);
  if (!g) {
    const cols = Math.max(1, Math.ceil((WORLD.maxX - WORLD.minX) / cellM));
    const rows = Math.max(1, Math.ceil((WORLD.maxY - WORLD.minY) / cellM));
    const open = new Uint8Array(cols * rows).fill(1);
    const band = WORLD.stormBandM ?? 0;
    if (band > 0) {
      const closed = band + STORM_ROUTE_MARGIN_M + clearanceM;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) if (edgeDistance(WORLD.minX + (c + 0.5) * cellM, WORLD.minY + (r + 0.5) * cellM) < closed) open[r * cols + c] = 0;
    }
    g = { cellM, minX: WORLD.minX, minY: WORLD.minY, cols, rows, open, landDist: new Float32Array(cols * rows).fill(1e9) };
    bases.set(key, g);
  }
  return g;
}

/** The cells one island closes on a grid like `base` (its land, then a disc of `clearanceM` round every land cell); made once. */
export function islandMask(island: Island, base: WaterGrid, clearanceM: number): Mask {
  const key = `${base.cellM}|${clearanceM}|${base.minX}|${base.minY}`;
  let byKey = masks.get(island);
  if (!byKey) {
    byKey = new Map();
    masks.set(island, byKey);
  }
  const ready = byKey.get(key);
  if (ready) return ready;
  const cellM = base.cellM;
  const reach = Math.ceil(clearanceM / cellM);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of island.points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const c0 = Math.floor((minX - base.minX) / cellM) - reach - 1;
  const r0 = Math.floor((minY - base.minY) / cellM) - reach - 1;
  const w = Math.floor((maxX - base.minX) / cellM) + reach + 2 - c0;
  const h = Math.floor((maxY - base.minY) / cellM) + reach + 2 - r0;
  const land = new Uint8Array(w * h);
  rasterIsland(island.points, base.minX + c0 * cellM, base.minY + r0 * cellM, cellM, w, h, (cell) => (land[cell] = 1));
  const disc: [number, number][] = [];
  for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) if (Math.hypot(dr, dc) * cellM <= clearanceM) disc.push([dr, dc]);
  const bits = land.slice();
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      if (!land[r * w + c]) continue;
      // Only a shore cell (water among its 8 neighbours) spreads its disc: the discs of inner cells fall on land or on a shore cell's disc.
      if (r > 0 && r < h - 1 && c > 0 && c < w - 1) {
        let inner = true;
        for (let dr = -1; dr <= 1 && inner; dr++) for (let dc = -1; dc <= 1; dc++) if (!land[(r + dr) * w + c + dc]) inner = false;
        if (inner) continue;
      }
      for (const [dr, dc] of disc) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < h && cc >= 0 && cc < w) bits[rr * w + cc] = 1;
      }
    }
  const mask = { c0, r0, w, h, bits };
  byKey.set(key, mask);
  return mask;
}

/** A grid of these islands made from the empty sea and their masks (`landDist` is the empty sea's: not for landClearM). */
export function maskedGrid(islands: readonly Island[], cellM: number, clearanceM: number): WaterGrid {
  const base = baseGrid(cellM, clearanceM);
  const open = base.open.slice();
  for (const island of islands) {
    const m = islandMask(island, base, clearanceM);
    for (let r = 0; r < m.h; r++) {
      const gr = m.r0 + r;
      if (gr < 0 || gr >= base.rows) continue;
      for (let c = 0; c < m.w; c++) {
        const gc = m.c0 + c;
        if (gc >= 0 && gc < base.cols && m.bits[r * m.w + c]) open[gr * base.cols + gc] = 0;
      }
    }
  }
  return { ...base, open };
}

export interface HelmGrids {
  fine: WaterGrid;
  coarse: { grid: WaterGrid; piece: Int32Array; sea: number };
}

/** SO-1: a round place to keep out of (a hostile village, a whirlpool). */
export interface HelmCircle {
  x: number;
  y: number;
  r: number;
  name: string;
}

export function circleKey(circles: readonly HelmCircle[]): string {
  return circles.map((c) => `|${Math.round(c.x)},${Math.round(c.y)},${c.r}`).join('');
}

/** A copy of the grid with these circles closed. */
function closeCircles(g: WaterGrid, circles: readonly HelmCircle[]): WaterGrid {
  const open = g.open.slice();
  for (const c of circles) {
    const c0 = Math.max(0, Math.floor((c.x - c.r - g.minX) / g.cellM));
    const c1 = Math.min(g.cols - 1, Math.floor((c.x + c.r - g.minX) / g.cellM));
    const r0 = Math.max(0, Math.floor((c.y - c.r - g.minY) / g.cellM));
    const r1 = Math.min(g.rows - 1, Math.floor((c.y + c.r - g.minY) / g.cellM));
    for (let r = r0; r <= r1; r++) for (let k = c0; k <= c1; k++) if (Math.hypot(g.minX + (k + 0.5) * g.cellM - c.x, g.minY + (r + 0.5) * g.cellM - c.y) <= c.r) open[r * g.cols + k] = 0;
  }
  return { ...g, open };
}

const known = new Map<string, HelmGrids>();

/** The fine and coarse grids of the land a helmsman knows, for a hull that needs `clearanceM` (the last few are kept). */
export function helmGrids(islands: readonly Island[], names: readonly string[], clearanceM: number, circles: readonly HelmCircle[] = []): HelmGrids {
  const list = knownIslands(islands, names);
  const key = `${clearanceM}|${islands.length}|${list.map((i) => i.name).sort().join(',')}${circleKey(circles)}`;
  let g = known.get(key);
  if (!g && circles.length > 0) {
    // SO-1: the same grids with the circles closed (copied: the plain ones stay as they are)
    const plain = helmGrids(islands, names, clearanceM);
    g = { fine: closeCircles(plain.fine, circles), coarse: { ...plain.coarse, grid: closeCircles(plain.coarse.grid, circles) } };
    known.set(key, g);
  }
  if (!g) {
    const coarse = maskedGrid(list, COARSE_CELL_M, COARSE_CLEARANCE_M);
    g = { fine: maskedGrid(list, GRID_CELL_M, clearanceM), coarse: { grid: coarse, ...waterPieces(coarse) } };
    known.set(key, g);
  }
  while (known.size > 6) known.delete(known.keys().next().value!);
  return g;
}

// --- The lookout ----------------------------------------------------------------------------------------------------

function distanceToPolygon(x: number, y: number, poly: readonly Point[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j]!;
    const b = poly[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
  }
  return best;
}

const boxes = new WeakMap<Island, { minX: number; minY: number; maxX: number; maxY: number }>();
function boxOf(island: Island): { minX: number; minY: number; maxX: number; maxY: number } {
  let b = boxes.get(island);
  if (!b) {
    b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    for (const p of island.points) {
      b.minX = Math.min(b.minX, p.x);
      b.minY = Math.min(b.minY, p.y);
      b.maxX = Math.max(b.maxX, p.x);
      b.maxY = Math.max(b.maxY, p.y);
    }
    boxes.set(island, b);
  }
  return b;
}

/** The islands the lookout sees now that the helmsman did not know: land within lookoutM (shorter in fog). */
export function lookout(world: World, ship: ShipState, knownNames: readonly string[], islands: readonly Island[], p: HelmParams = AUTOPILOT.helm): string[] {
  const range = p.lookoutM * fogVisibility(fogAt(world.fog, world.wind, ship.x, ship.y));
  const names = new Set(knownNames);
  const seen: string[] = [];
  for (const island of islands) {
    if (alwaysKnown(island) || names.has(island.name)) continue;
    const b = boxOf(island);
    const dx = Math.max(b.minX - ship.x, 0, ship.x - b.maxX);
    const dy = Math.max(b.minY - ship.y, 0, ship.y - b.maxY);
    if (Math.hypot(dx, dy) > range) continue;
    if (distanceToPolygon(ship.x, ship.y, island.points) <= range) seen.push(island.name);
  }
  return seen;
}

// --- The helmsman's decision ------------------------------------------------------------------------------------------

/** Is an enemy warship within `enemyM` (one the ship sees, when ships keep sight lists)? Traders, struck ships and prizes are no danger. */
export function enemyNear(world: World, ship: ShipState, p: HelmParams = AUTOPILOT.helm): boolean {
  return world.ships.some((o) => {
    if (o.id === ship.id || o.sunk || o.team === ship.team || o.struck || o.prizeOf) return false;
    if (SHIP_CLASSES[o.shipClass]?.trader) return false;
    if (Math.hypot(o.x - ship.x, o.y - ship.y) > p.enemyM) return false;
    if (world.fleet && !atOdds(world, ship, o)) return false; // NAV-2: a warship at peace with him: he keeps all his sails, and waits for his companion
    return !world.sight || !!contactOf(world, ship.id, o.id)?.visible;
  });
}

/** Do the legs from the ship on to the end stay on open water of this grid? */
function legsOpen(g: WaterGrid, ship: Point, legs: readonly Point[], skipM: number): boolean {
  let from: Point = ship;
  for (const pt of legs) {
    if (!lineIsOpen(g, from, pt, skipM)) return false;
    from = pt;
  }
  return true;
}

/** Does the way from the ship along the legs run through this circle? */
function crossesCircle(ship: Point, legs: readonly Point[], c: HelmCircle): boolean {
  let from = ship;
  for (const to of legs) {
    if (distanceToPolygon(c.x, c.y, [from, to]) <= c.r) return true;
    from = to;
  }
  return false;
}

export type HelmStep = { target: Point; grid: WaterGrid } | { abort: 'noWay' | 'aground' } | { arrived: true };

/**
 * One think of the helmsman for `route` (its next point is `next`): look round, plan when needed, and say where to steer
 * now (the next turning point), or give the helm back. Changes the route's plan and pushes `helm` events.
 */
export function helmStep(world: World, route: AutoRoute, ship: ShipState, next: Point, islands: readonly Island[], dt: number, p: HelmParams = AUTOPILOT.helm, circles: readonly HelmCircle[] = []): HelmStep {
  // An enemy warship comes close: the autopilot stays on, the ship only sails slower (enemySailsFactor, see thinkAutopilot);
  // one note when it first comes into view (one already near when the route was set gives none).
  const near = enemyNear(world, ship, p);
  const wasNear = route.nearEnemy;
  route.nearEnemy = near;
  if (near && wasNear === false) world.events.push({ type: 'helm', shipId: ship.id, what: 'enemy' });
  // Aground again and again (a shore he could not see in time, a channel too tight for this hull): the helm is yours.
  if (ship.aground && route.wasAground === false) route.groundings = (route.groundings ?? 0) + 1; // (aground when the route was set: not counted)
  route.wasAground = ship.aground;
  if ((route.groundings ?? 0) >= p.groundingsToGiveUp) {
    world.events.push({ type: 'helm', shipId: ship.id, what: 'aground' });
    return { abort: 'aground' };
  }
  const params = SHIP_CLASSES[ship.shipClass];
  const hullRoom = params ? routeClearanceM(params.length, params.beam) : 20;
  // Room to tack: the plan keeps shoreRoomM more than the hull needs; a passage too narrow for that is planned with the hull's room only.
  const room = Math.ceil(Math.max(p.shoreRoomM, (params?.length ?? 0) * p.shoreRoomLengths) / 5) * 5; // steps of 5 m: few grids
  const clearanceFor = (narrow: boolean | undefined): number => (narrow ? hullRoom : hullRoom + room);
  route.known ??= [];
  // SO-1: a circle more or less (a village shown hostile, a whirlpool gone): plan again when the way ahead runs through one.
  const ring = circleKey(circles);
  if ((route.circles ?? '') !== ring) {
    const crossed = circles.find((c) => crossesCircle(ship, route.legs ?? [], c));
    if (crossed) {
      if (route.circles !== undefined || route.legs) world.events.push({ type: 'helm', shipId: ship.id, what: 'round', island: crossed.name });
      delete route.legs;
    }
    route.circles = ring;
  }
  let grids = helmGrids(islands, route.known, clearanceFor(route.narrow), circles);
  // The checks of the way (new land on it, a ship pushed off it, the look ahead) use the hull's own room: inside the wider
  // room of a plan every line would look closed (a ship near a shore would plan again and again).
  let safe = helmGrids(islands, route.known, hullRoom);
  // The lookout.
  route.lookSeconds = (route.lookSeconds ?? p.lookEverySeconds) + dt;
  if (route.lookSeconds >= p.lookEverySeconds) {
    route.lookSeconds = 0;
    const seen = lookout(world, ship, route.known, islands, p);
    if (seen.length > 0) {
      route.known.push(...seen);
      grids = helmGrids(islands, route.known, clearanceFor(route.narrow), circles);
      safe = helmGrids(islands, route.known, hullRoom);
      if (route.legs && !legsOpen(safe.fine, ship, route.legs, p.skipM)) {
        world.events.push({ type: 'helm', shipId: ship.id, what: 'land', island: seen[0]! });
        delete route.legs; // the new land lies on the way: plan again
        route.replanSeconds = Infinity;
      }
    }
  }
  route.replanSeconds = (route.replanSeconds ?? Infinity) + dt;
  const samePoint = route.legsFor && route.legsFor.x === next.x && route.legsFor.y === next.y;
  if (route.legs && samePoint) {
    // Turning points behind: crossed off (reached, or the line to the one after is open).
    while (route.legs.length > 1 && (Math.hypot(route.legs[0]!.x - ship.x, route.legs[0]!.y - ship.y) <= p.legArriveM || lineIsOpen(grids.fine, ship, route.legs[1]!, p.skipM))) route.legs.shift();
    // Pushed off the way (a tack, the wind, a ship in the way): plan again, not more often than replanEverySeconds.
    if (!lineIsOpen(safe.fine, ship, route.legs[0]!, p.skipM) && route.replanSeconds >= p.replanEverySeconds) delete route.legs;
  }
  if (!route.legs || !samePoint) {
    route.narrow = false;
    grids = helmGrids(islands, route.known, clearanceFor(false), circles);
    if (lineIsOpen(grids.fine, ship, next, p.skipM)) route.legs = [{ x: next.x, y: next.y }];
    else {
      let way = planRouteGrids(grids.fine, grids.coarse, ship, next, p.skipM);
      if (!way || way.length === 0) {
        route.narrow = true; // a narrow passage: the hull's own room
        grids = helmGrids(islands, route.known, clearanceFor(true), circles);
        way = planRouteGrids(grids.fine, grids.coarse, ship, next, p.skipM);
      }
      if ((!way || way.length === 0) && circles.length > 0) {
        grids = helmGrids(islands, route.known, clearanceFor(true)); // SO-1: the circles shut the only passage: through, then
        way = planRouteGrids(grids.fine, grids.coarse, ship, next, p.skipM);
      }
      if (!way || way.length === 0) {
        world.events.push({ type: 'helm', shipId: ship.id, what: 'noWay' });
        return { abort: 'noWay' };
      }
      if (isOpenAt(grids.fine, next.x, next.y)) way[way.length - 1] = { x: next.x, y: next.y }; // the last leg ends on your point itself (when it is open water)
      route.legs = way;
    }
    route.legsFor = { x: next.x, y: next.y };
    route.replanSeconds = 0;
    // For the chart: the way between the later points too (planned again with each new plan).
    route.later = route.points.slice(1).map((pt, k) => {
      const from = route.points[k]!;
      if (lineIsOpen(grids.fine, from, pt, p.skipM)) return [];
      const way = planRouteGrids(grids.fine, grids.coarse, from, pt, p.skipM);
      return way ? way.slice(0, -1) : [];
    });
  }
  // Your point lies in water he cannot reach (on land, in a closed harbour): the nearest open water counts as the point.
  const last = route.legs[0]!;
  if (route.legs.length === 1 && (last.x !== next.x || last.y !== next.y) && Math.hypot(last.x - ship.x, last.y - ship.y) <= p.legArriveM) return { arrived: true };
  return { target: last, grid: safe.fine };
}
