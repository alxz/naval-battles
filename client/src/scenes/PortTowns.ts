import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { PORTS } from '../sim/port';
import { hash01 } from '../view/mapDetail';
import { barrelAngle, boatsAt, fortSite, gullAt, gullCount, houseOf, local, ownerFlag, ROOFS, sidePiers, starPoints, towerSite, townBox } from '../view/portTown';
import type { Box, TownData } from '../view/portTown';

// M3b (review 28 Nov): the port towns of the Caribbean map, drawn once into one picture per town (the same
// way as the map tiles: Graphics, then generateTexture), and the owner's flag on a pole, drawn at screen size
// so it reads at any zoom. Where the houses stand is decided by tools/build_map.py (data/mapPicture.json).
// A picture only: the shore guns' rules are in sim/law.ts, the port's in sim/port.ts.

const PX = 2; // texture pixels per metre (houses of 6-12 m need more than one pixel a metre)
const ROAD = 0xc7a36a;
const PIER = 0x6f5233;
const PLANKS = 0x9a774a;
const TOWER = 0xcfc4a8;
const STONE = 0x8d8878;
const STONE_DARK = 0x5f5b50;
const BARREL = 0x1c1c1c;
const POLE = 0x3b2b1a;
const FLAG_SCALE = 2; // the flag pictures of scenes/ShipBars.ts (14 x 10) at twice their size
const POLE_PX = 26;
const BOX_MARGIN_M = 40; // room round the town for the fort, the boats at the piers and the shore guns
const BRICK = 0x9a5a3e;
const BRICK_DARK = 0x6a3b2b;
const BRICK_LIGHT = 0xbf7a56;
const YARD = 0xc9b48a;
const GARDEN = 0x6aa84f;
const PATH = 0xb8945a;
const WALLS = [0xe4dac2, 0xe9d3a6, 0xd9c3b5, 0xcfd6c4] as const; // plaster: cream, ochre, pale pink, pale green
const HULL = 0x5a3a22;
const HULL_LIGHT = 0x8a5e38;
const SAIL = 0xf3ecd8;

interface Placed {
  image: Phaser.GameObjects.Image;
  box: Box;
  pole: Phaser.GameObjects.Graphics;
  flag: Phaser.GameObjects.Image | null;
  flagX: number;
  flagY: number;
  centre: { x: number; y: number };
  gulls: Phaser.GameObjects.Image[];
}

export class PortTowns {
  private readonly placed: Placed[] = [];

  /** Make it after scenes/ShipBars.ts: the flag pictures (`flag-<nation>`) are made there. */
  constructor(scene: Phaser.Scene) {
    this.makeGullTextures(scene);
    const towns: readonly TownData[] = mapPicture.towns ?? [];
    for (const town of towns) {
      const port = PORTS.find((p) => p.name === town.port);
      if (!port) continue; // the test sea (Vitest) has other ports
      const guns = port.guns ?? [];
      const box = townBox(town, guns, BOX_MARGIN_M);
      const key = `town-${town.port}`;
      if (!scene.textures.exists(key)) this.draw(scene, key, town, box, guns, port);
      const image = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0.55);
      const pole = scene.add.graphics().setDepth(0.95);
      pole.fillStyle(POLE, 1).fillRect(-1, -POLE_PX, 2, POLE_PX);
      pole.fillStyle(0x000000, 0.3).fillEllipse(0, 0, 8, 3);
      const nation = ownerFlag(town.owner);
      const flag = nation && scene.textures.exists(`flag-${nation}`) ? scene.add.image(0, 0, `flag-${nation}`).setOrigin(0, 0).setScale(FLAG_SCALE).setDepth(0.95) : null;
      const gulls: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k < gullCount(town.size); k++) gulls.push(scene.add.image(0, 0, 'gull-a').setDepth(4.2).setVisible(false));
      const centre = { x: (town.road[2] ?? town.flag.x) * 0.5 + port.x * 0.5, y: (town.road[3] ?? town.flag.y) * 0.5 + port.y * 0.5 };
      this.placed.push({ image, box, pole, flag, flagX: town.flag.x, flagY: town.flag.y, centre, gulls });
    }
  }

  /** Two tiny gull pictures (wings up, wings down), made once. */
  private makeGullTextures(scene: Phaser.Scene): void {
    if (scene.textures.exists('gull-a')) return;
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 1).fillRect(3, 0, 2, 1).fillRect(2, 1, 1, 1);
    g.generateTexture('gull-a', 5, 2);
    g.clear();
    g.fillStyle(0xe8edf0, 1).fillRect(0, 1, 2, 1).fillRect(3, 1, 2, 1).fillRect(2, 0, 1, 2);
    g.generateTexture('gull-b', 5, 2);
    g.destroy();
  }

  /** s = screen pixels per metre; seconds = the clock of the world (the gulls fly by it). */
  update(s: number, seconds = 0): void {
    for (const p of this.placed) {
      p.gulls.forEach((gull, k) => {
        const at = gullAt(p.centre, k, p.gulls.length, seconds);
        gull.setPosition(Math.round(at.x * s), Math.round(at.y * s)).setTexture(at.flap ? 'gull-a' : 'gull-b').setScale(Math.max(1, s)).setVisible(true);
      });
      p.image.setPosition(p.box.minX * s, p.box.minY * s).setScale(s / PX);
      const x = Math.round(p.flagX * s);
      const y = Math.round(p.flagY * s);
      p.pole.setPosition(x, y);
      p.flag?.setPosition(x + 1, y - POLE_PX);
    }
  }

  private draw(scene: Phaser.Scene, key: string, town: TownData, box: Box, guns: readonly { x: number; y: number }[], anchorage: { x: number; y: number }): void {
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    const X = (x: number): number => (x - box.minX) * PX;
    const Y = (y: number): number => (y - box.minY) * PX;
    const V = (p: { x: number; y: number }): Phaser.Math.Vector2 => new Phaser.Math.Vector2(X(p.x), Y(p.y));
    const circle = (x: number, y: number, r: number, colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillCircle(X(x), Y(y), r * PX);
    };
    const rect = (x: number, y: number, w: number, h: number, colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillRect(X(x), Y(y), w * PX, h * PX);
    };
    const [rx0, ry0, rx1, ry1] = town.road;
    const square = rx1 !== undefined && ry1 !== undefined ? { x: rx1, y: ry1 } : { x: town.flag.x, y: town.flag.y };

    // 1. Gardens and the town square: a green patch with trees beside the square (large and medium towns).
    if (town.size !== 'small') {
      for (const [dx, dy] of [[-26, 10], [24, -14]] as const) {
        const gx = square.x + dx;
        const gy = square.y + dy;
        g.fillStyle(GARDEN, 1).fillRoundedRect(X(gx - 9), Y(gy - 7), 18 * PX, 14 * PX, 4 * PX);
        for (let k = 0; k < 4; k++) circle(gx - 5 + k * 3.3, gy - 2 + (k % 2) * 4, 2.2, 0x3f7d3a);
      }
    }
    // 2. Streets: the road from the shore, a thin path from every house to the square, the square with a well and palms.
    for (const row of town.houses) {
      const h = houseOf(row);
      if (h && !h.church) g.lineStyle(1.6 * PX, PATH, 1).lineBetween(X(h.x), Y(h.y), X(square.x), Y(square.y));
    }
    if (rx0 !== undefined && ry0 !== undefined && rx1 !== undefined && ry1 !== undefined) {
      g.lineStyle(5 * PX, ROAD, 1).lineBetween(X(rx0), Y(ry0), X(rx1), Y(ry1));
    }
    circle(square.x, square.y, 14, ROAD);
    circle(square.x, square.y, 3.2, STONE_DARK);
    circle(square.x, square.y, 2.3, 0x4f86b8); // the well
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.4;
      circle(square.x + Math.cos(a) * 11, square.y + Math.sin(a) * 11, 2, 0x3d7a2c);
      circle(square.x + Math.cos(a) * 11 - 0.5, square.y + Math.sin(a) * 11 - 0.5, 1, 0x6fb04a);
    }
    // 3. Piers (wharves): a main pier and side piers, planks over dark posts, with a stack of crates at the root.
    const piers = [town.pier, ...sidePiers(town.pier, town.size)];
    piers.forEach((p, i) => {
      const [px0, py0, px1, py1] = p;
      if (px0 === undefined || py0 === undefined || px1 === undefined || py1 === undefined) return;
      g.lineStyle((i === 0 ? 5 : 4) * PX, PIER, 1).lineBetween(X(px0), Y(py0), X(px1), Y(py1));
      g.lineStyle((i === 0 ? 3 : 2) * PX, PLANKS, 1).lineBetween(X(px0), Y(py0), X(px1), Y(py1));
      const len = Math.hypot(px1 - px0, py1 - py0) || 1;
      for (let m = 4; m < len; m += 5) circle(px0 + ((px1 - px0) * m) / len + 2.4, py0 + ((py1 - py0) * m) / len, 0.6, 0x2c1f12); // posts
      rect(px0 - 2, py0 - 2, 4, 4, 0x8a5e38); // crates
      rect(px0 - 1, py0 - 1, 2, 2, 0xb28450);
    });
    // 4. Boats along the piers: fishing boats with a small sail, and sailing ships (hull, two masts with furled-white sails).
    for (const b of boatsAt(town.pier, town.size)) {
      const at = { x: b.x, y: b.y };
      const poly = (pts: readonly [number, number][], colour: number): void => {
        g.fillStyle(colour, 1).fillPoints(pts.map(([u, v]) => V(local(at, b.angleRad, u, v))), true);
      };
      if (b.kind === 'fishing') {
        poly([[-4, -1.6], [3, -1.6], [5, 0], [3, 1.6], [-4, 1.6]], HULL);
        poly([[-3, -1], [3, -1], [4, 0], [3, 1], [-3, 1]], HULL_LIGHT);
        poly([[-1, 0], [2, -2.2], [2, 0]], SAIL);
      } else {
        g.fillStyle(0x000000, 0.22);
        poly([[-12, -3.6], [9, -3.6], [13, 0], [9, 3.6], [-12, 3.6]], 0x1b2a3a); // the water-line shadow
        poly([[-11, -3], [8, -3], [12, 0], [8, 3], [-11, 3]], HULL);
        poly([[-10, -2], [8, -2], [11, 0], [8, 2], [-10, 2]], HULL_LIGHT);
        for (const u of [-4, 3]) {
          poly([[u - 1, -5.5], [u + 1, -5.5], [u + 1, 5.5], [u - 1, 5.5]], SAIL); // furled sail on the yard
          const m = V(local(at, b.angleRad, u, 0));
          g.fillStyle(0x2c1f12, 1).fillCircle(m.x, m.y, 0.9 * PX);
        }
      }
    }
    // 5. Houses: plaster walls, a roof of two slopes (one in the sun), a ridge, some with a chimney or a yard.
    for (const row of town.houses) {
      const h = houseOf(row);
      if (!h) continue;
      const x = h.x - h.w / 2;
      const y = h.y - h.h / 2;
      const r1 = hash01(Math.round(h.x), Math.round(h.y), 7);
      g.fillStyle(0x000000, 0.28).fillRect(X(x) + 2 * PX, Y(y) + 2 * PX, h.w * PX, h.h * PX);
      if (h.church) {
        const wall = WALLS[0];
        rect(x, y, h.w, h.h, wall);
        rect(x + 1, y + 6, h.w - 2, h.h - 7, ROOFS[1] ?? 0x7f3f2a); // the nave roof
        rect(x + h.w / 2 - 0.4, y + 6, 0.8, h.h - 7, 0x4a2619); // ridge
        rect(x + h.w / 2 - 3.5, y - 1, 7, 7, TOWER); // the tower
        rect(x + h.w / 2 - 3.5, y - 1, 7, 1.2, 0xffffff, 0.35);
        rect(x + h.w / 2 - 1, y + 1.5, 2, 2.5, 0x3a2f25); // belfry window
        rect(x + h.w / 2 - 0.3, y - 3.5, 0.6, 2.8, 0x3a2f25); // the cross
        rect(x + h.w / 2 - 1.2, y - 2.6, 2.4, 0.6, 0x3a2f25);
        continue;
      }
      rect(x, y, h.w, h.h, WALLS[Math.floor(r1 * WALLS.length) % WALLS.length]!);
      const roof = ROOFS[h.roof] ?? 0xa4532f;
      const wide = h.w >= h.h;
      if (wide) {
        rect(x + 0.5, y + 0.8, h.w - 1, h.h / 2 - 0.8, roof);
        rect(x + 0.5, y + h.h / 2, h.w - 1, h.h / 2 - 0.8, roof);
        g.fillStyle(0x000000, 0.25).fillRect(X(x + 0.5), Y(y + h.h / 2), (h.w - 1) * PX, (h.h / 2 - 0.8) * PX);
        rect(x + 0.5, y + h.h / 2 - 0.3, h.w - 1, 0.6, 0x3a2418); // ridge
      } else {
        rect(x + 0.8, y + 0.5, h.w / 2 - 0.8, h.h - 1, roof);
        rect(x + h.w / 2, y + 0.5, h.w / 2 - 0.8, h.h - 1, roof);
        g.fillStyle(0x000000, 0.25).fillRect(X(x + h.w / 2), Y(y + 0.5), (h.w / 2 - 0.8) * PX, (h.h - 1) * PX);
        rect(x + h.w / 2 - 0.3, y + 0.5, 0.6, h.h - 1, 0x3a2418);
      }
      if (r1 < 0.3) rect(x + h.w - 2.5, y + 1.5, 1.2, 1.2, 0x6f6a5f); // a chimney
      if (r1 > 0.85) {
        rect(x + h.w + 0.5, y, 3, h.h * 0.6, GARDEN); // a small yard with a tree
        circle(x + h.w + 2, y + 1.5, 1.3, 0x3d7a2c);
      }
    }
    // 6. A fort in a large town: a star with brick walls, a yard, barracks and bastions (the guns stand on its tips).
    const fort = fortSite(guns, town.size);
    if (fort) {
      const toward = barrelAngle(fort, anchorage);
      const pts = starPoints(fort, 20, 12.5, 5, toward + Math.PI / 5);
      g.fillStyle(0x000000, 0.3).fillPoints(pts.map((p) => V({ x: p.x + 2.5, y: p.y + 2.5 })), true);
      g.fillStyle(BRICK_DARK, 1).fillPoints(pts.map(V), true);
      g.fillStyle(BRICK, 1).fillPoints(starPoints(fort, 17.5, 10.8, 5, toward + Math.PI / 5).map(V), true);
      g.fillStyle(BRICK_LIGHT, 1).fillPoints(starPoints(fort, 15, 9, 5, toward + Math.PI / 5).map(V), true);
      circle(fort.x, fort.y, 9.5, YARD);
      rect(fort.x - 6, fort.y - 6, 12, 3.2, 0x8a4a35); // barracks
      rect(fort.x - 6, fort.y + 3, 12, 3.2, 0x8a4a35);
      rect(fort.x - 0.4, fort.y - 2.8, 0.8, 5.6, 0x3b2b1a); // flagstaff
    }
    // 7. A watch tower: round stone, a dark ring, a conical roof seen from above.
    const tower = towerSite(guns, town.size);
    if (tower) {
      circle(tower.x + 1.8, tower.y + 1.8, 5.2, 0x000000, 0.3);
      circle(tower.x, tower.y, 5.2, STONE_DARK);
      circle(tower.x, tower.y, 4.2, TOWER);
      circle(tower.x, tower.y, 3, 0xa4532f);
      circle(tower.x - 0.8, tower.y - 0.8, 1.2, 0xc9714a);
    }
    // 8. Shore guns, as they stood: a stone parapet open to the front, a carriage on two wheels, a bronze-banded barrel,
    //    three men of the crew (red, blue and white coats), a pile of balls and a powder barrel.
    for (const gun of guns) {
      const a = barrelAngle(gun, anchorage);
      const at = (u: number, v: number): { x: number; y: number } => local(gun, a, u, v);
      circle(gun.x, gun.y, 8.4, STONE_DARK);
      circle(gun.x, gun.y, 7.2, STONE);
      // the yard inside, open to the front
      g.fillStyle(YARD, 1).fillCircle(X(at(1.2, 0).x), Y(at(1.2, 0).y), 5.8 * PX);
      g.fillStyle(YARD, 1).fillPoints([at(0, -4.8), at(9, -4.8), at(9, 4.8), at(0, 4.8)].map(V), true);
      // wheels, carriage, barrel
      g.fillStyle(0x2b1d10, 1).fillPoints([at(-2.5, -3.3), at(1.5, -3.3), at(1.5, -2.2), at(-2.5, -2.2)].map(V), true);
      g.fillStyle(0x2b1d10, 1).fillPoints([at(-2.5, 2.2), at(1.5, 2.2), at(1.5, 3.3), at(-2.5, 3.3)].map(V), true);
      g.fillStyle(0x6b4a2a, 1).fillPoints([at(-4, -1.8), at(1, -1.8), at(1, 1.8), at(-4, 1.8)].map(V), true);
      const b0 = V(at(-2.5, 0));
      const b1 = V(at(9, 0));
      g.lineStyle(2.8 * PX, BARREL, 1).lineBetween(b0.x, b0.y, b1.x, b1.y);
      const h0 = V(at(-1, -0.7));
      const h1 = V(at(8.5, -0.7));
      g.lineStyle(0.7 * PX, 0x8a8f94, 1).lineBetween(h0.x, h0.y, h1.x, h1.y); // a light line along the barrel
      for (const u of [1.5, 5]) {
        const c0 = V(at(u, -1.5));
        const c1 = V(at(u, 1.5));
        g.lineStyle(0.8 * PX, 0xb08040, 1).lineBetween(c0.x, c0.y, c1.x, c1.y); // bronze bands
      }
      const crew: [number, number, number][] = [[-6.2, -3.4, 0xc0392b], [-6.6, 3.4, 0x2f5fa8], [-9, 0, 0xf1ece0]];
      for (const [u, v, coat] of crew) {
        const p = at(u, v);
        circle(p.x, p.y, 1.5, coat);
        circle(p.x, p.y, 0.8, 0xd9b08c); // the head
      }
      for (const [u, v] of [[-3.5, 5.6], [-2.5, 6.4], [-4.5, 6.4], [-3.5, 7.2]] as const) circle(at(u, v).x, at(u, v).y, 0.8, 0x1c1c1c); // balls
      circle(at(-8.2, -6).x, at(-8.2, -6).y, 1.4, 0x6b4a2a); // a powder barrel
      circle(at(-8.2, -6).x, at(-8.2, -6).y, 0.6, 0x3a2412);
    }
    g.generateTexture(key, Math.ceil((box.maxX - box.minX) * PX), Math.ceil((box.maxY - box.minY) * PX));
    g.destroy();
  }
}
