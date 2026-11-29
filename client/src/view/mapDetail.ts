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

/** What grows at a spot, by the deepest picture layer it lies in (index into the layers, -1 = sand or water). */
export type Detail = 'tree' | 'bush' | 'grass' | 'rock' | null;

/** Chances per layer: grass, trees, hills. */
export function detailAt(layer: number, roll: number): Detail {
  if (layer === 0) return roll < 0.1 ? 'bush' : roll < 0.3 ? 'grass' : null;
  if (layer === 1) return roll < 0.55 ? 'tree' : roll < 0.65 ? 'bush' : null;
  if (layer >= 2) return roll < 0.45 ? 'tree' : roll < 0.52 ? 'rock' : null;
  return null;
}
