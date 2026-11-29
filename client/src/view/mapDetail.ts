// M3b (review 28 Nov: "the map is not as nice as before, no terrain"): small things scattered over the map's
// land when a tile is drawn (scenes/MapTiles.ts): trees in the woods, bushes on the grass, rocks on the hills.
// Pure and repeatable: the same tile always gets the same trees (an integer hash, no Math.random).

export interface P {
  x: number;
  y: number;
}

/** A number in [0, 1) from two integers and a salt (integer arithmetic only, like the hashes in sim/). */
export function hash01(ix: number, iy: number, salt: number): number {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(salt | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Where the line y = `y` crosses the edges of these loops, sorted (inside = between the 1st and 2nd, 3rd and 4th, ...). */
export function crossings(loops: readonly (readonly P[])[], y: number): number[] {
  const xs: number[] = [];
  for (const loop of loops) {
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const a = loop[j]!;
      const b = loop[i]!;
      if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
  }
  return xs.sort((p, q) => p - q);
}

/** Is x inside, given the sorted crossings of its row? */
export function insideRow(xs: readonly number[], x: number): boolean {
  let n = 0;
  for (const c of xs) {
    if (c > x) break;
    n++;
  }
  return n % 2 === 1;
}

/**
 * What grows at a spot, by the deepest picture layer it lies in (index into the layers, -1 = sand or water).
 * Your wish of 29 Nov (the islands looked alike): coconut palms by the shore, and in the dry parts of the map cactus,
 * bay cedar (grey-green scrub) and lignum vitae (dark, with blue flowers); on the high hills rock and peaks.
 */
export type Detail = 'tree' | 'bush' | 'grass' | 'rock' | 'palm' | 'cactus' | 'baycedar' | 'lignum' | 'peak' | null;

/** How dry this part of the map is, 0 (wet) to 1 (dry): one value for every square of DRY_CELL_M, so a coast has one character. */
export const DRY_CELL_M = 1400;
export function dryness(x: number, y: number): number {
  return hash01(Math.floor(x / DRY_CELL_M), Math.floor(y / DRY_CELL_M), 77);
}

type Segments = readonly (readonly [Detail, number])[];

function pick(segments: Segments, roll: number): Detail {
  let edge = 0;
  for (const [kind, width] of segments) {
    edge += width;
    if (roll < edge) return kind;
  }
  return null;
}

/** Chances per layer (grass, trees, hills); `dry` in [0, 1] (see `dryness`). The widths are shares of the roll, in order. */
export function detailAt(layer: number, roll: number, dry = 0.5): Detail {
  const cactus = dry > 0.55 ? 0.07 * dry : 0;
  if (layer === 0) return pick([['palm', 0.09], ['cactus', cactus], ['baycedar', 0.06 * dry], ['bush', 0.08], ['grass', 0.2]], roll);
  if (layer === 1) return pick([['lignum', 0.06 * dry], ['baycedar', 0.07 * dry], ['palm', 0.03], ['tree', 0.4], ['bush', 0.1]], roll);
  if (layer >= 2) return pick([['peak', 0.03], ['lignum', 0.03 * dry], ['tree', 0.36], ['rock', 0.08]], roll);
  return null;
}

/** Is a cliff drawn here on the shore? One square of CLIFF_CELL_M is cliffy or not (about one in four), so the cliffs come in stretches. */
export const CLIFF_CELL_M = 260;
export function cliffAt(x: number, y: number): boolean {
  return hash01(Math.floor(x / CLIFF_CELL_M), Math.floor(y / CLIFF_CELL_M), 91) < 0.24;
}

/** Cliffs and boulders are kept off the shore of a port or a village (your wish of 29 Nov): is this point within `radiusM` of any town? */
export function nearTown(x: number, y: number, towns: readonly { x: number; y: number }[], radiusM: number): boolean {
  return towns.some((t) => Math.hypot(t.x - x, t.y - y) <= radiusM);
}

/** How far from a town the shore stays free of cliffs, metres. */
export const TOWN_CLEAR_M = 450;
