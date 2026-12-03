// M3b (review 28 Nov, plan checklist "a large port is a large town; flags by owner"): the pure part of a port
// town's picture. tools/build_map.py places the houses, the road, the pier and the flag pole on the land
// (data/mapPicture.json, `towns`); scenes/PortTowns.ts draws them. Nothing here changes the rules.

import { NATIONS } from '../sim/nation';
import type { Nation } from '../sim/nation';

/** One town as tools/build_map.py writes it. A house row: [x, y, width, height, 'house' | 'church' | 'hall' | 'noble' | 'warehouse', roof 0-3]. */
export interface TownData {
  port: string;
  owner: string;
  size: string;
  flag: { x: number; y: number };
  pier: number[];
  /** M3b 3i: the streets: [x0, y0, x1, y1, width] (a waterfront street, a main street from the pier, cross streets). */
  streets: number[][];
  /** M3b 3i: squares and churchyards: [x, y, w, h, 'square' | 'yard' | 'market']. */
  plazas: (number | string)[][];
  houses: (number | string)[][];
  /** M3b 3f: a walled fort (large ports): its middle, half its side, the wall that faces the sea. */
  fort?: Fort;
  /** M3b 3g: the watch tower of a large or medium town, 16 m inland of a shore gun (not on it). */
  tower?: { x: number; y: number };
  /** M3b 3z: fields of sugar cane inland of the town: [x, y, w, h] in metres. */
  fields?: number[][];
  /** M3b 3f: a fishing village on an island (no flag of its own, no guns, no gulls). */
  village?: boolean;
  /** M3b 3h: for each shore gun (same order as the port's guns) the bearing, radians, it is aimed at: along the longest open water towards the anchorage. */
  gunAim?: number[];
  /** M3b 3ad: the breastwork round each shore gun (same order as the guns): 0 none (the old earth bank), 1 a ring of sandbags and stones, 2 a mighty stone-and-earth breastwork. */
  gunWorks?: number[];
  /** M3b 3ad: small piers of an outpost (barracks beside a lone gun): [x0, y0, x1, y1], the first point on land. */
  extraPiers?: number[][];
}

export interface Fort {
  x: number;
  y: number;
  half: number;
  face: string;
  /** 3ab: a water ditch round the wall (the pirate haven). */
  moat?: boolean;
}

export interface House {
  x: number;
  y: number;
  w: number;
  h: number;
  church: boolean;
  /** M3b 3h: 'house', 'church', 'hall' (the town hall of a large port) or 'noble' (a nobleman's house beside it). */
  kind: HouseKind;
  roof: number;
}

export type HouseKind = 'house' | 'church' | 'hall' | 'noble' | 'warehouse' | 'barracks';

export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Roof colours (terracotta, dark tile, ochre, grey thatch), picked by the roof number of a house. */
export const ROOFS: readonly number[] = [0xa4532f, 0x7f3f2a, 0xb87332, 0x7d6f5c];

/** A house row of the data as a house (bad rows give null). */
export function houseOf(row: readonly (number | string)[]): House | null {
  const [x, y, w, h, kind, roof] = row;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof w !== 'number' || typeof h !== 'number') return null;
  const k: HouseKind = kind === 'church' || kind === 'hall' || kind === 'noble' || kind === 'warehouse' || kind === 'barracks' ? kind : 'house';
  return { x, y, w, h, church: k === 'church', kind: k, roof: typeof roof === 'number' ? ((roof % ROOFS.length) + ROOFS.length) % ROOFS.length : 0 };
}

/** The box (metres) that holds the whole town picture: houses, streets, pier, flag pole and the shore guns. */
export function townBox(town: TownData, guns: readonly { x: number; y: number }[], marginM = 14): Box {
  const xs: number[] = [town.flag.x];
  const ys: number[] = [town.flag.y];
  for (const row of town.houses) {
    const h = houseOf(row);
    if (!h) continue;
    xs.push(h.x - h.w / 2, h.x + h.w / 2);
    ys.push(h.y - h.h / 2, h.y + h.h / 2);
  }
  const lines = [town.pier, ...(town.extraPiers ?? []), ...(town.streets ?? []).map((l) => l.slice(0, 4))];
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i += 2) {
      xs.push(line[i]!);
      ys.push(line[i + 1]!);
    }
  }
  for (const pl of town.plazas ?? []) {
    const [px, py, pw, ph] = pl as number[];
    xs.push(px! - pw! / 2, px! + pw! / 2);
    ys.push(py! - ph! / 2, py! + ph! / 2);
  }
  for (const g of guns) {
    xs.push(g.x - 16, g.x + 16);
    ys.push(g.y - 16, g.y + 16);
  }
  if (town.fort) {
    const f = town.fort;
    xs.push(f.x - f.half - 10, f.x + f.half + 10);
    ys.push(f.y - f.half - 20, f.y + f.half + 10);
  }
  return { minX: Math.min(...xs) - marginM, minY: Math.min(...ys) - marginM, maxX: Math.max(...xs) + marginM, maxY: Math.max(...ys) + marginM };
}

/** The direction (radians, 0 = east, clockwise) a shore gun's barrel points: at the anchorage it guards. */
export function barrelAngle(gun: { x: number; y: number }, anchorage: { x: number; y: number }): number {
  return Math.atan2(anchorage.y - gun.y, anchorage.x - gun.x);
}

/** The flag of a port's owner, or null when the owner is not a nation with a flag. */
export function ownerFlag(owner: string | undefined): Nation | null {
  return NATIONS.find((n) => n === owner) ?? null;
}

// ---- M3b 3e (your test 29 Nov: the ports looked unconvincing): the pure helpers of the richer port picture ----

export interface Pt {
  x: number;
  y: number;
}

/** A point of a local frame: u forward (along `angleRad`), v to the right of it, round `origin`. */
export function local(origin: Pt, angleRad: number, u: number, v: number): Pt {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return { x: origin.x + u * c - v * s, y: origin.y + u * s + v * c };
}

/** The other piers of a town, side by side with the first (16 m apart, shorter): 2 more for a large town, 1 for a medium one, none for a small one. */
export function sidePiers(pier: readonly number[], size: string): number[][] {
  const [x0, y0, x1, y1] = pier;
  if (x0 === undefined || y0 === undefined || x1 === undefined || y1 === undefined) return [];
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 1) return [];
  const nx = -(y1 - y0) / length; // across the pier
  const ny = (x1 - x0) / length;
  const count = size === 'large' ? 2 : size === 'medium' ? 1 : 0;
  const out: number[][] = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const shorter = i === 0 ? 0.8 : 0.62;
    const off = 16 * side;
    out.push([x0 + nx * off, y0 + ny * off, x0 + nx * off + ((x1 - x0) * shorter), y0 + ny * off + ((y1 - y0) * shorter)]);
  }
  return out;
}

export interface Boat {
  x: number;
  y: number;
  angleRad: number;
  kind: 'fishing';
}

/** Boats lying along the piers: fishing boats by every pier (3y: the sailing ships are real ship sprites now, see quayShips). A fixed pattern, no dice. */
export function boatsAt(pier: readonly number[], size: string): Boat[] {
  const piers = [pier, ...sidePiers(pier, size)];
  const out: Boat[] = [];
  piers.forEach((p, i) => {
    const [x0, y0, x1, y1] = p;
    if (x0 === undefined || y0 === undefined || x1 === undefined || y1 === undefined) return;
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    const ux = (x1 - x0) / length;
    const uy = (y1 - y0) / length;
    const nx = -uy;
    const ny = ux;
    const angle = Math.atan2(uy, ux);
    out.push({ x: x0 + ux * length * 0.55 + nx * 7, y: y0 + uy * length * 0.55 + ny * 7, angleRad: angle + 0.15 * (i - 1), kind: 'fishing' });
    if (size !== 'small' && i !== 1) out.push({ x: x1 + ux * 12, y: y1 + uy * 12, angleRad: angle + Math.PI / 2 + 0.1 * i, kind: 'fishing' });
  });
  return out;
}

/** Storeys of a house: most have one, some one in six two (a bigger plan raises the odds). `roll` is a 0..1 hash. */
export function storeysOf(house: House, roll: number): number {
  return roll < 0.12 + (house.w * house.h > 80 ? 0.2 : 0) ? 2 : 1;
}

/** The wall height in metres for the oblique (three-quarter) picture: 3.4 m a storey, a church nave 7 m. */
export function wallHeightM(house: House, storeys: number): number {
  return house.church ? 7 : 3.4 * storeys + 0.6;
}

/** The bearing a shore gun is aimed at: the data's `gunAim` when the map tool wrote one, else straight at the anchorage. */
export function gunBearing(town: TownData, index: number, gun: Pt, anchorage: Pt): number {
  const a = town.gunAim?.[index];
  return typeof a === 'number' ? a : barrelAngle(gun, anchorage);
}

/** How many gulls fly over a town. */
export function gullCount(size: string): number {
  return size === 'large' ? 7 : size === 'medium' ? 5 : 3;
}

/**
 * A gull's place at a time: a slow loop round the harbour with a wobble, each bird with its own size of loop, speed and
 * start (`k`, `n` = its number and the flock's size). Pure of the clock, so it is testable.
 */
export function gullAt(centre: Pt, k: number, n: number, seconds: number): { x: number; y: number; flap: boolean } {
  const phase = (k / n) * Math.PI * 2;
  const radius = 40 + 18 * ((k * 5) % 4);
  const speed = 0.16 + 0.03 * (k % 3);
  const dir = k % 2 === 0 ? 1 : -1;
  const a = phase + dir * speed * seconds;
  const wobble = 1 + 0.25 * Math.sin(seconds * 0.7 + k);
  return { x: centre.x + Math.cos(a) * radius * wobble, y: centre.y + Math.sin(a) * radius * 0.6 * wobble, flap: Math.floor(seconds * 4 + k) % 2 === 0 };
}

/**
 * M3b 3i (your wish 30 Nov: the hall stood in the forest): the ground the town covers, as rectangles. No tree, bush or rock is
 * drawn there: a margin round every building, a strip along every street, the squares and churchyards.
 */
export function townClearRects(town: TownData, marginM = 7): Box[] {
  const out: Box[] = [];
  for (const row of town.houses) {
    const h = houseOf(row);
    if (!h) continue;
    out.push({ minX: h.x - h.w / 2 - marginM, minY: h.y - h.h / 2 - marginM - 6, maxX: h.x + h.w / 2 + marginM, maxY: h.y + h.h / 2 + marginM });
  }
  for (const [x0, y0, x1, y1, wd] of town.streets ?? []) {
    const m = (wd ?? 4) / 2 + 5;
    out.push({ minX: Math.min(x0!, x1!) - m, minY: Math.min(y0!, y1!) - m, maxX: Math.max(x0!, x1!) + m, maxY: Math.max(y0!, y1!) + m });
  }
  for (const pl of town.plazas ?? []) {
    const [px, py, pw, ph] = pl as number[];
    out.push({ minX: px! - pw! / 2 - 5, minY: py! - ph! / 2 - 5, maxX: px! + pw! / 2 + 5, maxY: py! + ph! / 2 + 5 });
  }
  for (const [fx, fy, fw, fh] of town.fields ?? []) out.push({ minX: fx! - 2, minY: fy! - 2 - 8, maxX: fx! + fw! + 2, maxY: fy! + fh! + 2 });
  if (town.fort) out.push({ minX: town.fort.x - town.fort.half - 14, minY: town.fort.y - town.fort.half - 24, maxX: town.fort.x + town.fort.half + 14, maxY: town.fort.y + town.fort.half + 14 });
  return out;
}

/** Is this point in a cleared rectangle? */
export function isCleared(rects: readonly Box[], x: number, y: number): boolean {
  return rects.some((r) => x >= r.minX && x <= r.maxX && y >= r.minY && y <= r.maxY);
}

export interface QuayShip {
  x: number;
  y: number;
  /** The way the bow points: out to sea, along the pier (0 = east, clockwise). */
  headingRad: number;
  shipClass: 'fluyt' | 'caravel';
}

/**
 * M3b 3y (your wish 2 Dec): the ships lying at a town's piers are the real ship pictures, standing still. Two for a medium or a large
 * town (none for a small one), each lying half-turned (45 degrees) off the pier, stern 14 m off the shore, so the way a ship lies follows the pier,
 * that is the port's own direction. A fluyt on one side of the main pier, a caravel on the other (sterns 30 m either side of it).
 * `lengths` = the length of each class in metres.
 */
export function quayShips(pier: readonly number[], size: string, lengths: Readonly<Record<string, number>>): QuayShip[] {
  const [x0, y0, x1, y1] = pier;
  if (size === 'small' || x0 === undefined || y0 === undefined || x1 === undefined || y1 === undefined) return [];
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 1) return [];
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  const nx = -uy;
  const ny = ux;
  // 3aa (your note 2 Dec: the side view is a poor angle): half a turn, a 3/4 view: both ships lie 45 degrees off the pier, bows to the same side.
  const heading = Math.atan2(uy, ux) - Math.PI / 4;
  const dx = Math.cos(heading);
  const dy = Math.sin(heading);
  const sterns = [30, -30]; // the sideways place of each stern, 14 m out along the pier
  const classes: ('fluyt' | 'caravel')[] = ['fluyt', 'caravel'];
  return sterns.map((lat, k) => {
    const shipClass = classes[k]!;
    const half = (lengths[shipClass] ?? 50) / 2;
    const sx = x0 + ux * 14 + nx * lat;
    const sy = y0 + uy * 14 + ny * lat;
    return { x: sx + dx * half, y: sy + dy * half, headingRad: heading, shipClass };
  });
}
