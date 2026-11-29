// M3b (review 28 Nov, plan checklist "a large port is a large town; flags by owner"): the pure part of a port
// town's picture. tools/build_map.py places the houses, the road, the pier and the flag pole on the land
// (data/mapPicture.json, `towns`); scenes/PortTowns.ts draws them. Nothing here changes the rules.

import { NATIONS } from '../sim/nation';
import type { Nation } from '../sim/nation';

/** One town as tools/build_map.py writes it. A house row: [x, y, width, height, 'house' | 'church', roof 0-3]. */
export interface TownData {
  port: string;
  owner: string;
  size: string;
  flag: { x: number; y: number };
  pier: number[];
  road: number[];
  houses: (number | string)[][];
}

export interface House {
  x: number;
  y: number;
  w: number;
  h: number;
  church: boolean;
  roof: number;
}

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
  return { x, y, w, h, church: kind === 'church', roof: typeof roof === 'number' ? ((roof % ROOFS.length) + ROOFS.length) % ROOFS.length : 0 };
}

/** The box (metres) that holds the whole town picture: houses, road, pier, flag pole and the shore guns. */
export function townBox(town: TownData, guns: readonly { x: number; y: number }[], marginM = 14): Box {
  const xs: number[] = [town.flag.x];
  const ys: number[] = [town.flag.y];
  for (const row of town.houses) {
    const h = houseOf(row);
    if (!h) continue;
    xs.push(h.x - h.w / 2, h.x + h.w / 2);
    ys.push(h.y - h.h / 2, h.y + h.h / 2);
  }
  for (const line of [town.pier, town.road]) {
    for (let i = 0; i + 1 < line.length; i += 2) {
      xs.push(line[i]!);
      ys.push(line[i + 1]!);
    }
  }
  for (const g of guns) {
    xs.push(g.x);
    ys.push(g.y);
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
