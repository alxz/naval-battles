// The chart (sea map), "Open Sea" package A. Plain data and plain functions, no Phaser.
//
// What the chart knows is what you have seen:
//   - an island appears once it has been on your screen;
//   - the reef round the sea is known from the start (it is the edge of the chart);
//   - an enemy is drawn where you saw it last. While it is on the screen the mark follows it;
//     when it leaves the screen the mark stays where it was and turns pale.
// This knowledge lives in the scene for now. When saves come (M6) it moves into the saved game.

import { bounds } from '../sim/geometry';
import type { Island, ShipState, WorldBounds } from '../sim/types';
import type { Rect } from './hudLayout';

/** A rectangle of sea in game metres (what the screen shows). */
export interface SeaRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Where a ship was when we last saw it. */
export interface Sighting {
  shipId: number;
  shipClass: string;
  x: number;
  y: number;
  headingRad: number;
  inSight: boolean; // on the screen now
  sunk: boolean;
  nation?: string; // M4c-2: the flag seen on it when it was last in sight with the flag visible (400 m or the spyglass): the chart draws it
  prize?: boolean; // M4c-2: a friend that is a prize of yours (the chart says 'prize'; other friends say 'friend')
  friend?: boolean; // M4e-5b: your own prize (your team): green on the chart and the minimap, always where it is now
}

export interface ChartState {
  known: string[]; // names of the islands seen so far
  sightings: Sighting[];
}

/**
 * A new chart. The big islands are on it from the start (other captains charted them long ago),
 * and so is the port's island; the small ones you find yourself.
 */
export function newChart(islands: readonly Island[] = []): ChartState {
  return { known: islands.filter((i) => i.kind === 'big' || i.port !== undefined || i.ports !== undefined).map((i) => i.name), sightings: [] };
}

function inside(p: { x: number; y: number }, r: SeaRect): boolean {
  return p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY;
}

/** Add every island that shows on the screen now (its box reaches into the view). */
export function discover(state: ChartState, islands: readonly Island[], view: SeaRect): void {
  for (const island of islands) {
    if (island.kind === 'reef' || island.kind === 'structure' || state.known.includes(island.name)) continue;
    const b = bounds(island.points);
    if (b.minX <= view.maxX && b.maxX >= view.minX && b.minY <= view.maxY && b.maxY >= view.minY) state.known.push(island.name);
  }
}

/** AUD-1a: the islands of a kept battle go back on the chart. The names come from a saved text, so only islands of this sea count. */
export function putBack(state: ChartState, islands: readonly Island[], names: unknown): void {
  if (!Array.isArray(names)) return;
  for (const island of islands) if (names.includes(island.name) && !state.known.includes(island.name)) state.known.push(island.name);
}

/** Is this island on the chart? The reef always is. */
export function isKnown(state: ChartState, island: Island): boolean {
  return island.kind === 'reef' || state.known.includes(island.name);
}

/**
 * Update the marks of the other ships: one in sight is marked where it is now;
 * one out of sight keeps its old mark (if it has one) and is no longer "in sight".
 */
export function updateSightings(state: ChartState, others: readonly ShipState[], view: SeaRect, seen: (ship: ShipState) => boolean = (ship) => inside(ship, view), friendTeam?: number, flagOf?: (ship: ShipState) => string | undefined): void {
  // `seen`: is this ship in sight now? (Default: it is on the screen. M4b step 3: in a battle, the viewer's contact list says.)
  // M4e-5b (your test 6 Dec): a ship of your own team (your prize under your flag) is marked as a friend; you know where your
  // own prize crew sails, so its mark follows it even out of sight.
  for (const ship of others) {
    const old = state.sightings.find((s) => s.shipId === ship.id);
    const friend = friendTeam !== undefined && ship.team === friendTeam && !ship.sunk;
    const inSight = seen(ship);
    if (inSight || friend) {
      const now: Sighting = { shipId: ship.id, shipClass: ship.shipClass, x: ship.x, y: ship.y, headingRad: ship.headingRad, inSight, sunk: ship.sunk };
      if (friend) {
        now.friend = true;
        if (ship.prizeOf) now.prize = true;
      }
      const nation = inSight ? flagOf?.(ship) : undefined; // out of sight: the last flag seen stays
      if (nation) now.nation = nation;
      if (old) {
        Object.assign(old, now);
        if (!friend) {
          delete old.friend;
          delete old.prize;
        }
      } else state.sightings.push(now);
    } else if (old) {
      old.inSight = false;
      delete old.friend;
    }
  }
}

/** Forget the marks of these ships (wrecks that have melted away). */
export function forget(state: ChartState, shipIds: readonly number[]): void {
  if (shipIds.length > 0) state.sightings = state.sightings.filter((s) => !shipIds.includes(s.shipId));
}

/** How the sea fits into a panel on the screen: metres -> panel pixels, keeping the shape. */
export interface ChartFit {
  scale: number; // pixels per metre
  x: number; // screen x of the sea's west edge
  y: number; // screen y of the sea's north edge
}

export function chartFit(world: WorldBounds, panel: Rect): ChartFit {
  const w = world.maxX - world.minX;
  const h = world.maxY - world.minY;
  const scale = Math.min(panel.w / w, panel.h / h);
  return { scale, x: panel.x + (panel.w - w * scale) / 2, y: panel.y + (panel.h - h * scale) / 2 };
}

/** A place in the sea (metres) as a point on the chart (screen pixels). */
export function toChart(fit: ChartFit, world: WorldBounds, p: { x: number; y: number }): { x: number; y: number } {
  return { x: fit.x + (p.x - world.minX) * fit.scale, y: fit.y + (p.y - world.minY) * fit.scale };
}

/** The other way (M3 step 7c: a click on the minimap): a point on the chart as a place in the sea, kept inside the sea. */
export function fromChart(fit: ChartFit, world: WorldBounds, p: { x: number; y: number }): { x: number; y: number } {
  const x = world.minX + (p.x - fit.x) / fit.scale;
  const y = world.minY + (p.y - fit.y) / fit.scale;
  return { x: Math.max(world.minX, Math.min(world.maxX, x)), y: Math.max(world.minY, Math.min(world.maxY, y)) };
}

/**
 * The part of the sea the camera shows, as a rectangle on the chart or minimap (M3 step 4b):
 * centre and half sizes in metres. Clipped to the sea, so it never leaves the map; at least 2 x 2 pixels.
 */
export function viewFrame(
  fit: ChartFit,
  world: WorldBounds,
  centre: { x: number; y: number },
  halfW: number,
  halfH: number,
): Rect {
  const left = Math.max(world.minX, centre.x - halfW);
  const right = Math.min(world.maxX, centre.x + halfW);
  const top = Math.max(world.minY, centre.y - halfH);
  const bottom = Math.min(world.maxY, centre.y + halfH);
  const a = toChart(fit, world, { x: left, y: top });
  const b = toChart(fit, world, { x: Math.max(left, right), y: Math.max(top, bottom) });
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  return { x, y, w: Math.max(2, Math.round(b.x) - x), h: Math.max(2, Math.round(b.y) - y) };
}

/**
 * D73 (route editing): which route point is under the finger? The nearest one within `radiusPx` of the tap
 * (chart pixels), as an index, or -1. Points are given on the chart already.
 */
export function pointAt(points: readonly { x: number; y: number }[], tap: { x: number; y: number }, radiusPx: number): number {
  let best = -1;
  let bestD = radiusPx;
  points.forEach((pt, i) => {
    const d = Math.hypot(pt.x - tap.x, pt.y - tap.y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** The route with point `index` moved to `to`. Out of range: the route as it is. Pure, for the screen. */
export function movePoint(points: readonly { x: number; y: number }[], index: number, to: { x: number; y: number }): { x: number; y: number }[] {
  return points.map((pt, i) => (i === index ? { x: to.x, y: to.y } : { x: pt.x, y: pt.y }));
}

/** A label on the chart: its top-left corner and size in pixels. */
export interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Do two boxes touch or overlap (with `gap` pixels of air between them)? */
export function boxesOverlap(a: LabelBox, b: LabelBox, gap = 1): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

/**
 * M3b 3d (your test, 29 Nov: San Juan lay on top of the name of Puerto Rico): the first of the candidate
 * places (top-left corners, best first) where a label of this size touches no box in `placed`. The box is added
 * to `placed` and returned; null when every place is taken (the label is left out). With `force` the first
 * place is used even if it is taken (a port's name is never left out).
 */
export function placeLabel(placed: LabelBox[], w: number, h: number, candidates: readonly { x: number; y: number }[], force = false): LabelBox | null {
  for (const c of candidates) {
    const box = { x: c.x, y: c.y, w, h };
    if (!placed.some((p) => boxesOverlap(box, p))) {
      placed.push(box);
      return box;
    }
  }
  const first = candidates[0];
  if (force && first) {
    const box = { x: first.x, y: first.y, w, h };
    placed.push(box);
    return box;
  }
  return null;
}

// ---- M4d-3 (your wish 4 Dec): zoom the chart (pinch, wheel, [+] [-]) and drag it. ----

/** The zoom steps of the chart. */
export const CHART_ZOOMS: readonly number[] = [1, 1.5, 2, 3, 4];

/** The next step up (+1) or down (-1) from `index`, kept inside the list. */
export function stepChartZoom(index: number, dir: 1 | -1): number {
  return Math.max(0, Math.min(CHART_ZOOMS.length - 1, index + dir));
}

/**
 * The fit at a zoom: `base` is the whole sea in the panel (zoom 1); at more, the sea is bigger and `centre` (sea metres) is
 * in the middle of the panel, but the picture never leaves a gap at the edges (when the sea is bigger than the panel on an axis),
 * and when it is still smaller it stays centred.
 */
export function zoomedFit(base: ChartFit, world: WorldBounds, panel: Rect, zoom: number, centre: { x: number; y: number }): ChartFit {
  const scale = base.scale * zoom;
  const w = (world.maxX - world.minX) * scale;
  const h = (world.maxY - world.minY) * scale;
  const axis = (size: number, panelPos: number, panelSize: number, c: number, min: number): number => {
    if (size <= panelSize) return panelPos + (panelSize - size) / 2;
    const raw = panelPos + panelSize / 2 - (c - min) * scale;
    return Math.max(panelPos + panelSize - size, Math.min(panelPos, raw));
  };
  return { scale, x: axis(w, panel.x, panel.w, centre.x, world.minX), y: axis(h, panel.y, panel.h, centre.y, world.minY) };
}

/** The centre (sea metres) that keeps the sea place `sea` under the screen point `at` when the scale becomes `scale`. */
export function centreKeeping(sea: { x: number; y: number }, at: { x: number; y: number }, panel: Rect, scale: number): { x: number; y: number } {
  return { x: sea.x + (panel.x + panel.w / 2 - at.x) / scale, y: sea.y + (panel.y + panel.h / 2 - at.y) / scale };
}

/** Clip a segment to a rectangle (Liang-Barsky); null when nothing of it is inside. */
export function clipSegment(a: { x: number; y: number }, b: { x: number; y: number }, r: Rect): [{ x: number; y: number }, { x: number; y: number }] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const edges: [number, number][] = [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return null;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }
  return [{ x: a.x + t0 * dx, y: a.y + t0 * dy }, { x: a.x + t1 * dx, y: a.y + t1 * dy }];
}

/** Clip a polygon to a rectangle (Sutherland-Hodgman); empty when it is all outside. */
export function clipPolygon(points: readonly { x: number; y: number }[], r: Rect): { x: number; y: number }[] {
  type P = { x: number; y: number };
  let out: P[] = points.slice();
  const edges: { inside: (p: P) => boolean; cut: (a: P, b: P) => P }[] = [
    { inside: (p) => p.x >= r.x, cut: (a, b) => ({ x: r.x, y: a.y + ((b.y - a.y) * (r.x - a.x)) / (b.x - a.x) }) },
    { inside: (p) => p.x <= r.x + r.w, cut: (a, b) => ({ x: r.x + r.w, y: a.y + ((b.y - a.y) * (r.x + r.w - a.x)) / (b.x - a.x) }) },
    { inside: (p) => p.y >= r.y, cut: (a, b) => ({ x: a.x + ((b.x - a.x) * (r.y - a.y)) / (b.y - a.y), y: r.y }) },
    { inside: (p) => p.y <= r.y + r.h, cut: (a, b) => ({ x: a.x + ((b.x - a.x) * (r.y + r.h - a.y)) / (b.y - a.y), y: r.y + r.h }) },
  ];
  for (const e of edges) {
    const input = out;
    out = [];
    input.forEach((cur, i) => {
      const prev = input[(i + input.length - 1) % input.length]!;
      const curIn = e.inside(cur);
      const prevIn = e.inside(prev);
      if (curIn) {
        if (!prevIn) out.push(e.cut(prev, cur));
        out.push(cur);
      } else if (prevIn) out.push(e.cut(prev, cur));
    });
    if (out.length === 0) break;
  }
  return out;
}

/** Is this point inside the rectangle shrunk by `pad`? (Labels, marks and flags leave the chart when it is zoomed.) */
export function insideRect(p: { x: number; y: number }, r: Rect, pad = 0): boolean {
  return p.x >= r.x + pad && p.x <= r.x + r.w - pad && p.y >= r.y + pad && p.y <= r.y + r.h - pad;
}
