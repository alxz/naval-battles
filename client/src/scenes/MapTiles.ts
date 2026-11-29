import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { ISLANDS, WORLD } from '../sim/data';
import { bounds } from '../sim/geometry';
import type { Island } from '../sim/types';
import { STORM } from '../sim/storm';
import { cliffAt, crossings, detailAt, dryness, hash01, insideRow } from '../view/mapDetail';

// M3b: the picture of the Caribbean map. The coast is far too big for one picture (15 x 7 km at 1 pixel
// per metre), so it is cut into tiles of 512 m. A tile's picture is drawn the first time it comes near the
// view (a shallow rim, the sand of the real shore line, then grass, trees and hills from the contour loops
// of tools/build_map.py), kept for a while and thrown away when far from the view. Only the polygons that
// touch a tile are drawn into it. The land for collisions is always the polygon, never the picture.

const TILE_M = 512;
const NEAR_TILES = 1; // tiles built beyond the edge of the view
const KEEP_TEXTURES = 36; // finished tile textures kept (about 1 MB each)
const BUILDS_PER_FRAME = 2;
const RIM_M = 22; // pale shallow water round the shore (half the stroke width)
const COLOURS = { rim: 0x57a8d8, rim2: 0x4a9bcc, sand: 0xe8d29a, grass: 0x5f9e4b, trees: 0x4c8a3c, hills: 0x3f7236, rock: 0x3c4a52, foam: 0xdfeef7 } as const;
const DETAIL_STEP_M = 11; // review 28 Nov: one spot for a tree, bush or rock every 11 m (view/mapDetail.ts)
const DETAIL = {
  tree: 0x2f6128, treeLight: 0x5d9a48, bush: 0x467f37, grass: 0x78b35c, rock: 0x8f8d77, rockDark: 0x4f5a3f,
  palmFrond: 0x6fb04a, palmDark: 0x3d7a2c, trunk: 0x8a6a3c, cactus: 0x7fae62, cactusDark: 0x4f7d3e,
  baycedar: 0x7a9c72, baycedarLight: 0xa3bd95, lignum: 0x24523a, lignumFlower: 0x7aa6e8,
  peakLight: 0xa39f88, peakDark: 0x5f5f50, cliff: 0x8a7b62, cliffDark: 0x5a4d3a, cliffLight: 0xb4a583,
} as const;
const LAYER_COLOUR: Record<string, number> = { grass: COLOURS.grass, trees: COLOURS.trees, hills: COLOURS.hills };

interface Shape {
  kind: 'land' | 'rock' | 'loop';
  layer?: string;
  points: { x: number; y: number }[];
}

interface Tile {
  key: string;
  tx: number;
  ty: number;
  shapes: Shape[];
  image?: Phaser.GameObjects.Image;
  lastUsed: number;
}

/** Draws the land of the map in tiles. update() is called every frame with the camera's view in metres. */
export class MapTiles {
  private readonly tiles = new Map<string, Tile>();
  private readonly built: string[] = []; // keys of tiles whose texture exists, oldest first
  private frame = 0;
  private readonly storm: Phaser.GameObjects.Graphics;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const land = ISLANDS.filter((i) => i.kind !== 'reef' && i.kind !== 'structure');
    const shapes: { box: ReturnType<typeof bounds>; shape: Shape }[] = [];
    for (const island of land) shapes.push({ box: bounds(island.points), shape: { kind: island.kind === 'rock' ? 'rock' : 'land', points: island.points } });
    for (const layer of mapPicture.layers) {
      for (const flat of layer.loops) {
        const points: { x: number; y: number }[] = [];
        for (let i = 0; i + 1 < flat.length; i += 2) points.push({ x: flat[i]!, y: flat[i + 1]! });
        shapes.push({ box: bounds(points), shape: { kind: 'loop', layer: layer.name, points } });
      }
    }
    // Which shapes touch which tile (with room for the rim).
    for (const { box, shape } of shapes) {
      const x0 = Math.floor((box.minX - RIM_M) / TILE_M);
      const x1 = Math.floor((box.maxX + RIM_M) / TILE_M);
      const y0 = Math.floor((box.minY - RIM_M) / TILE_M);
      const y1 = Math.floor((box.maxY + RIM_M) / TILE_M);
      for (let ty = y0; ty <= y1; ty++)
        for (let tx = x0; tx <= x1; tx++) {
          const key = `maptile-${tx}-${ty}`;
          let tile = this.tiles.get(key);
          if (!tile) {
            tile = { key, tx, ty, shapes: [], lastUsed: 0 };
            this.tiles.set(key, tile);
          }
          tile.shapes.push(shape);
        }
    }
    this.storm = scene.add.graphics().setDepth(0.6);
  }

  /** s = screen pixels per metre; (scrollX, scrollY, width, height) = the camera, in screen pixels. */
  update(s: number, scrollX: number, scrollY: number, width: number, height: number): void {
    this.frame++;
    const minX = scrollX / s;
    const minY = scrollY / s;
    const maxX = (scrollX + width) / s;
    const maxY = (scrollY + height) / s;
    const t0x = Math.floor(minX / TILE_M) - NEAR_TILES;
    const t1x = Math.floor(maxX / TILE_M) + NEAR_TILES;
    const t0y = Math.floor(minY / TILE_M) - NEAR_TILES;
    const t1y = Math.floor(maxY / TILE_M) + NEAR_TILES;
    let builds = 0;
    for (let ty = t0y; ty <= t1y; ty++)
      for (let tx = t0x; tx <= t1x; tx++) {
        const tile = this.tiles.get(`maptile-${tx}-${ty}`);
        if (!tile) continue;
        const inView = tx >= t0x + NEAR_TILES && tx <= t1x - NEAR_TILES && ty >= t0y + NEAR_TILES && ty <= t1y - NEAR_TILES;
        if (!this.scene.textures.exists(tile.key)) {
          // Tiles in view first; one that is only near waits for a quiet frame.
          if (builds >= BUILDS_PER_FRAME && !inView) continue;
          if (builds >= BUILDS_PER_FRAME * 3) continue;
          this.build(tile);
          builds++;
        }
        tile.lastUsed = this.frame;
        if (!tile.image) tile.image = this.scene.add.image(0, 0, tile.key).setOrigin(0, 0).setDepth(0.5);
        tile.image.setPosition(tx * TILE_M * s, ty * TILE_M * s).setScale(s).setVisible(true);
      }
    // Hide the tiles that are not near the view; free the oldest textures.
    for (const tile of this.tiles.values()) {
      if (tile.image && tile.lastUsed !== this.frame) {
        tile.image.destroy();
        delete tile.image;
      }
    }
    while (this.built.length > KEEP_TEXTURES) {
      const key = this.built.shift()!;
      const tile = this.tiles.get(key);
      if (tile?.image) {
        this.built.push(key); // still on the screen: keep it, try the next
        if (this.built.every((k) => this.tiles.get(k)?.image)) break;
        continue;
      }
      this.scene.textures.remove(key);
    }
    this.drawStorm(s);
  }

  /** The storm band at the edge of the open area: dark, streaky water that gets darker towards the reef wall. */
  private drawStorm(s: number): void {
    const band = WORLD.stormBandM ?? 0;
    const g = this.storm;
    g.clear();
    if (band <= 0) return;
    const steps = 8;
    const sx = (x: number): number => x * s; // the camera scrolls the whole scene, so these are world pixels
    const sy = (y: number): number => y * s;
    for (let i = 0; i < steps; i++) {
      const outer = band * (1 - i / steps); // from the inner edge of the band towards the wall
      const inner = band * (1 - (i + 1) / steps);
      const alpha = Math.min(0.85, (0.08 + 0.1 * (i + 1)) * Math.min(1, STORM.fogDepth));
      g.fillStyle(0x1b2a3a, alpha);
      const x0 = WORLD.minX + inner;
      const x1 = WORLD.maxX - inner;
      const y0 = WORLD.minY + inner;
      const y1 = WORLD.maxY - inner;
      const o0x = WORLD.minX + outer;
      const o1x = WORLD.maxX - outer;
      const o0y = WORLD.minY + outer;
      const o1y = WORLD.maxY - outer;
      // Four strips of this ring (north and south full width, west and east between them).
      g.fillRect(sx(o0x), sy(o0y), (o1x - o0x) * s, (y0 - o0y) * s);
      g.fillRect(sx(o0x), sy(y1), (o1x - o0x) * s, (o1y - y1) * s);
      g.fillRect(sx(o0x), sy(y0), (x0 - o0x) * s, (y1 - y0) * s);
      g.fillRect(sx(x1), sy(y0), (o1x - x1) * s, (y1 - y0) * s);
    }
  }

  /** Draws one tile into a texture (the same way Islands.drawTexture does: Graphics, then generateTexture). */
  private build(tile: Tile): void {
    const ox = tile.tx * TILE_M;
    const oy = tile.ty * TILE_M;
    const pts = (shape: Shape): Phaser.Math.Vector2[] => shape.points.map((p) => new Phaser.Math.Vector2(p.x - ox, p.y - oy));
    const g = this.scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    const lands = tile.shapes.filter((sh) => sh.kind !== 'loop');
    // 1. shallow water round every shore: two strokes, wide and pale first
    for (const [w, colour] of [[RIM_M * 2, COLOURS.rim], [RIM_M, COLOURS.rim2]] as const) {
      g.lineStyle(w, colour, 1);
      for (const sh of lands) g.strokePoints(pts(sh), true, true);
    }
    // 2. sand: the real shore line (rocks: foam and dark stone)
    for (const sh of lands) {
      g.fillStyle(sh.kind === 'rock' ? COLOURS.rock : COLOURS.sand, 1);
      g.fillPoints(pts(sh), true);
      if (sh.kind === 'rock') {
        g.lineStyle(3, COLOURS.foam, 1);
        g.strokePoints(pts(sh), true, true);
      }
    }
    // 2b. cliffs: stretches of the shore where the land ends in a rocky wall (your wish of 29 Nov)
    for (const sh of lands) if (sh.kind === 'land') this.cliffs(g, sh, ox, oy);
    // 3. grass, trees, hills (each layer lies inside the one before it)
    for (const layer of mapPicture.layers) {
      g.fillStyle(LAYER_COLOUR[layer.name] ?? COLOURS.grass, 1);
      for (const sh of tile.shapes) if (sh.kind === 'loop' && sh.layer === layer.name) g.fillPoints(pts(sh), true);
    }
    this.details(g, tile, ox, oy);
    g.generateTexture(tile.key, TILE_M, TILE_M);
    g.destroy();
    this.built.push(tile.key);
  }

  /** Cliffs along the shore of one island where `cliffAt` says so: boulders and broken rock, in 12 m pieces. */
  private cliffs(g: Phaser.GameObjects.Graphics, sh: Shape, ox: number, oy: number): void {
    const p = sh.points;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[j]!;
      const b = p[i]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 1) continue;
      const pieces = Math.max(1, Math.round(len / 12));
      for (let k = 0; k < pieces; k++) {
        const t0 = k / pieces;
        const t1 = (k + 1) / pieces;
        const x0 = a.x + (b.x - a.x) * t0;
        const y0 = a.y + (b.y - a.y) * t0;
        const x1 = a.x + (b.x - a.x) * t1;
        const y1 = a.y + (b.y - a.y) * t1;
        if (!cliffAt((x0 + x1) / 2, (y0 + y1) / 2)) continue;
        // Boulders and broken rock along the edge: dark under, grey, a light top; never a straight band.
        const cx = (x0 + x1) / 2 - ox;
        const cy = (y0 + y1) / 2 - oy;
        const seedX = Math.round((x0 + x1) / 2);
        const seedY = Math.round((y0 + y1) / 2);
        for (let n = 0; n < 3; n++) {
          const bx = cx + (hash01(seedX, seedY, 30 + n) - 0.5) * 12;
          const by = cy + (hash01(seedX, seedY, 40 + n) - 0.5) * 12;
          const w = 5 + 5 * hash01(seedX, seedY, 50 + n);
          const h = 4 + 4 * hash01(seedX, seedY, 60 + n);
          g.fillStyle(DETAIL.cliffDark, 1).fillRect(bx - w / 2 + 1.5, by - h / 2 + 1.5, w, h);
          g.fillStyle(DETAIL.cliff, 1).fillRect(bx - w / 2, by - h / 2, w, h);
          g.fillStyle(DETAIL.cliffLight, 1).fillRect(bx - w / 2, by - h / 2, w * 0.6, h * 0.4);
        }
      }
    }
  }

  /**
   * Review 28 Nov: trees in the woods, bushes and lighter tufts on the grass, rocks on the hills. A spot every
   * DETAIL_STEP_M, moved a little by a hash; what grows there depends on the deepest picture layer it lies in.
   */
  private details(g: Phaser.GameObjects.Graphics, tile: Tile, ox: number, oy: number): void {
    const layers = mapPicture.layers.map((layer) => tile.shapes.filter((sh) => sh.kind === 'loop' && sh.layer === layer.name).map((sh) => sh.points));
    if (layers.every((l) => l.length === 0)) return;
    // Spots on one grid for the whole map, plus a ring of the neighbours' spots, so a tree on the edge of a tile
    // is drawn whole on both tiles (no seam).
    const step = DETAIL_STEP_M;
    const margin = 8;
    const gy0 = Math.floor((oy - margin) / step);
    const gy1 = Math.floor((oy + TILE_M + margin) / step);
    const gx0 = Math.floor((ox - margin) / step);
    const gx1 = Math.floor((ox + TILE_M + margin) / step);
    for (let gy = gy0; gy <= gy1; gy++) {
      const y = (gy + 0.5) * step;
      const rows = layers.map((loops) => (loops.length > 0 ? crossings(loops, y) : []));
      for (let gx = gx0; gx <= gx1; gx++) {
        const x = (gx + 0.2 + 0.6 * hash01(gx, gy, 1)) * step;
        const yy = y + (hash01(gx, gy, 2) - 0.5) * 0.6 * step;
        let layer = -1;
        rows.forEach((xs, i) => {
          if (xs.length > 0 && insideRow(xs, x)) layer = i;
        });
        const what = detailAt(layer, hash01(gx, gy, 3), dryness(x, yy));
        if (!what) continue;
        const px = x - ox;
        const py = yy - oy;
        const size = 0.7 + 0.6 * hash01(gx, gy, 4);
        if (what === 'tree') {
          g.fillStyle(0x000000, 0.25).fillCircle(px + 2, py + 2, 5 * size);
          g.fillStyle(DETAIL.tree, 1).fillCircle(px, py, 5 * size);
          g.fillStyle(DETAIL.treeLight, 1).fillCircle(px - 1.5 * size, py - 1.5 * size, 2.2 * size);
        } else if (what === 'bush') {
          g.fillStyle(DETAIL.bush, 1).fillCircle(px, py, 3 * size);
        } else if (what === 'palm') {
          // A coconut palm seen from above: a star of fronds round a small trunk.
          const r = 5.5 * size;
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + hash01(gx, gy, 5) * 3;
            g.lineStyle(2, k % 2 === 0 ? DETAIL.palmFrond : DETAIL.palmDark, 1).lineBetween(px, py, px + Math.cos(a) * r, py + Math.sin(a) * r);
          }
          g.fillStyle(DETAIL.trunk, 1).fillCircle(px, py, 1.4);
        } else if (what === 'cactus') {
          g.fillStyle(DETAIL.cactusDark, 1).fillRect(px - 1, py - 4, 3, 8).fillRect(px - 4, py - 2, 3, 2).fillRect(px + 2, py - 3, 3, 2);
          g.fillStyle(DETAIL.cactus, 1).fillRect(px - 1, py - 4, 2, 7).fillRect(px - 4, py - 2, 2, 2).fillRect(px + 2, py - 3, 2, 2);
        } else if (what === 'baycedar') {
          g.fillStyle(DETAIL.baycedar, 1).fillCircle(px, py, 3.5 * size);
          g.fillStyle(DETAIL.baycedarLight, 1).fillCircle(px - 1, py - 1, 1.6 * size);
        } else if (what === 'lignum') {
          g.fillStyle(0x000000, 0.25).fillCircle(px + 2, py + 2, 4.5 * size);
          g.fillStyle(DETAIL.lignum, 1).fillCircle(px, py, 4.5 * size);
          g.fillStyle(DETAIL.lignumFlower, 1);
          for (let k = 0; k < 4; k++) g.fillRect(px + (hash01(gx, gy, 10 + k) - 0.5) * 6 * size, py + (hash01(gx, gy, 20 + k) - 0.5) * 6 * size, 1.2, 1.2);
        } else if (what === 'peak') {
          // A rocky peak: a light slope in the sun (west) and a dark one in the shade, ridge-wise.
          const h = (9 + 8 * hash01(gx, gy, 6)) * size;
          const w = h * 0.9;
          g.fillStyle(DETAIL.peakDark, 1).fillTriangle(px, py - h, px, py + h * 0.35, px + w, py + h * 0.35);
          g.fillStyle(DETAIL.peakLight, 1).fillTriangle(px, py - h, px, py + h * 0.35, px - w, py + h * 0.35);
        } else if (what === 'grass') {
          g.fillStyle(DETAIL.grass, 1).fillRect(px, py, 2, 2);
        } else {
          g.fillStyle(DETAIL.rockDark, 1).fillRect(px - 2 * size + 1, py - 1.5 * size + 1, 4 * size, 3 * size);
          g.fillStyle(DETAIL.rock, 1).fillRect(px - 2 * size, py - 1.5 * size, 4 * size, 3 * size);
        }
      }
    }
  }
}

/** Is this island drawn by the tiles (map land) and not by its own picture? */
export function drawnByTiles(island: Island): boolean {
  return island.kind !== 'reef' && island.kind !== 'structure' && !island.picture;
}
