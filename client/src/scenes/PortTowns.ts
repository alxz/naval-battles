import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { PORTS } from '../sim/port';
import { hash01 } from '../view/mapDetail';
import { barrelAngle, boatsAt, gullAt, gullCount, hallIndex, houseOf, ownerFlag, ROOFS, sidePiers, storeysOf, townBox, wallHeightM } from '../view/portTown';
import type { Box, House, TownData } from '../view/portTown';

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
      const found = PORTS.find((p) => p.name === town.port);
      if (!found && !town.village) continue; // the test sea (Vitest) has other ports
      // a village has no port: its "anchorage" is the sea end of its pier, and no guns
      const port = found ?? { x: town.pier[2] ?? town.flag.x, y: town.pier[3] ?? town.flag.y, guns: [] as { x: number; y: number }[] };
      const guns = port.guns ?? [];
      const box = townBox(town, guns, BOX_MARGIN_M);
      const key = `town-${town.port}`;
      if (!scene.textures.exists(key)) this.draw(scene, key, town, box, guns, port);
      const image = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0.55);
      const pole = scene.add.graphics().setDepth(0.95);
      if (!town.village) {
        pole.fillStyle(POLE, 1).fillRect(-1, -POLE_PX, 2, POLE_PX);
        pole.fillStyle(0x000000, 0.3).fillEllipse(0, 0, 8, 3);
      }
      const nation = town.village ? null : ownerFlag(town.owner);
      const flag = nation && scene.textures.exists(`flag-${nation}`) ? scene.add.image(0, 0, `flag-${nation}`).setOrigin(0, 0).setScale(FLAG_SCALE).setDepth(0.95) : null;
      const gulls: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k < (town.village ? 2 : gullCount(town.size)); k++) gulls.push(scene.add.image(0, 0, 'gull-a').setDepth(4.2).setVisible(false));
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
    const poly = (pts: readonly { x: number; y: number }[], colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillPoints(pts.map(V), true);
    };
    const P = (x: number, y: number): { x: number; y: number } => ({ x, y });
    // A tree in the three-quarter view: a shadow, a trunk, a round crown with a lit side.
    const tree = (x: number, y: number, r: number, crown = 0x3d7a2c, lit = 0x6fb04a): void => {
      g.fillStyle(0x000000, 0.25).fillEllipse(X(x + r * 0.4), Y(y), r * 2.2 * PX, r * 0.8 * PX);
      rect(x - 0.4, y - r * 1.3, 0.8, r * 1.3, 0x6b4a2a);
      circle(x, y - r * 1.9, r, crown);
      circle(x - r * 0.35, y - r * 2.25, r * 0.5, lit);
    };
    // A coconut palm: a leaning trunk and drooping fronds.
    const palm = (x: number, y: number, h: number): void => {
      g.fillStyle(0x000000, 0.22).fillEllipse(X(x + 1.5), Y(y), 5 * PX, 1.6 * PX);
      const topX = x + 1.2;
      const topY = y - h;
      g.lineStyle(1.1 * PX, 0x8a6a3c, 1).lineBetween(X(x), Y(y), X(topX), Y(topY));
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI + (k / 6) * Math.PI; // from the left, over the top, to the right
        const len = 3.6 + (k % 2) * 0.8;
        const ex = topX + Math.cos(a) * len;
        const ey = topY + Math.sin(a) * len * 0.55 + len * 0.45; // the tips droop
        g.lineStyle(1 * PX, k % 2 === 0 ? 0x6fb04a : 0x3d7a2c, 1).lineBetween(X(topX), Y(topY), X(ex), Y(ey));
      }
      circle(topX, topY + 0.5, 0.7, 0x5b3d1d);
    };
    const plasterOf = (h: House): number => WALLS[Math.floor(hash01(Math.round(h.x), Math.round(h.y), 7) * WALLS.length) % WALLS.length]!;
    const windowAt = (x: number, y: number): void => {
      rect(x - 0.6, y - 0.8, 1.2, 1.7, 0x2f3b46);
      rect(x - 0.6, y - 0.8, 0.5, 0.7, 0x5b7c93);
      rect(x - 1.2, y - 0.9, 0.5, 1.9, 0x6b8f5a); // shutters
      rect(x + 0.7, y - 0.9, 0.5, 1.9, 0x6b8f5a);
    };
    // A house: front wall with a door and windows, a roof of two slopes above it (a hip roof, or a gable when the house is deep).
    const drawHouse = (h: House, isHall: boolean, village: boolean): void => {
      const r1 = hash01(Math.round(h.x), Math.round(h.y), 7);
      const storeys = isHall ? 2 : village ? 1 : storeysOf(h, hash01(Math.round(h.x), Math.round(h.y), 9));
      const H = isHall ? 8.4 : wallHeightM(h, storeys);
      const x0 = h.x - h.w / 2;
      const base = h.y + h.h / 2;
      const wall = isHall ? 0xe3d8bd : village ? 0xd7c49a : plasterOf(h);
      const roof = isHall ? 0x8a3f2a : village ? 0xc9a45a : (ROOFS[h.roof] ?? 0xa4532f);
      const ox = Math.min(4.5, 1.5 + h.h * 0.3); // the depth of the house seen slantwise: its east wall shows
      const oy = -ox * 0.55;
      g.fillStyle(0x000000, 0.3).fillEllipse(X(h.x + 2.5 + ox / 2), Y(base + oy * 0.3 + 0.6), (h.w + ox + 5) * PX, 3 * PX); // shadow on the ground
      rect(x0, base - H, h.w, H, wall);
      poly([P(x0 + h.w, base - H), P(x0 + h.w + ox, base - H + oy), P(x0 + h.w + ox, base + oy), P(x0 + h.w, base)], wall); // the east wall
      poly([P(x0 + h.w, base - H), P(x0 + h.w + ox, base - H + oy), P(x0 + h.w + ox, base + oy), P(x0 + h.w, base)], 0x000000, 0.24);
      poly([P(x0 + h.w + ox, base + oy), P(x0 + h.w + ox, base + oy - 0.9), P(x0 + h.w, base - 0.9), P(x0 + h.w, base)], 0x6a604e); // its foot
      rect(x0, base - 0.9, h.w, 0.9, 0x8a7f6a); // the foot of the wall
      rect(x0 + h.w * 0.8, base - H, h.w * 0.2, H, 0x000000, 0.1); // the shaded side
      const door = x0 + h.w / 2;
      rect(door - 0.9, base - 2.8, 1.8, 2.8, 0x4a3020);
      rect(door - 0.9, base - 2.8, 1.8, 0.5, 0x2c1b10);
      if (isHall) {
        for (let k = -2; k <= 2; k++) if (k !== 0) rect(door + k * 2.2 - 0.7, base - 3, 1.4, 3, 0x2f2a24); // the arcade
        for (let k = -2; k <= 2; k++) windowAt(door + k * 2.6, base - H * 0.72);
      } else {
        const side = Math.max(1, Math.floor((h.w - 3) / 4));
        for (let k = 1; k <= side; k++) {
          for (const sgn of [-1, 1]) windowAt(door + sgn * k * (h.w / (2 * side + 1)) * 1.1, base - (storeys === 2 ? H * 0.3 : H * 0.55));
        }
        if (storeys === 2) for (const sgn of [-1, 0, 1]) windowAt(door + sgn * h.w * 0.28, base - H * 0.75);
      }
      const rise = Math.min(5.5, 1.8 + Math.min(h.w, h.h) * 0.38);
      const top = base - H;
      if (h.w >= h.h * 0.9) {
        const rx = ox / 2;
        const ry = oy / 2;
        poly([P(x0 - 0.8, top), P(x0 + h.w + 0.8, top), P(x0 + h.w - 1.2 + rx, top - rise + ry), P(x0 + 1.2 + rx, top - rise + ry)], roof); // the front slope
        poly([P(x0 + h.w + 0.8, top), P(x0 + h.w + 0.8 + ox, top + oy), P(x0 + h.w - 1.2 + rx, top - rise + ry)], roof); // the east slope, in shade
        poly([P(x0 + h.w + 0.8, top), P(x0 + h.w + 0.8 + ox, top + oy), P(x0 + h.w - 1.2 + rx, top - rise + ry)], 0x000000, 0.28);
        poly([P(x0 - 0.8, top), P(x0 + 1.2 + rx, top - rise + ry), P(x0 + 1.2 + rx, top - rise + ry + 0.5)], 0xffffff, 0.12); // a lit edge on the west hip
        rect(x0 + 1.2 + rx, top - rise + ry - 0.3, h.w - 2.4, 0.6, 0x3a2418); // the ridge
        for (let k = 1; k < rise / 1.1; k++) rect(x0 - 0.8 + k * 0.15 + rx * (k / rise), top - k * 1.1 + ry * (k / rise), h.w + 1.6 - k * 0.3, 0.2, 0x000000, 0.16); // tile courses
        rect(x0 - 0.8, top - 0.5, h.w + 1.6, 0.7, 0x3a2418, 0.55); // the eaves in shade
      } else {
        poly([P(x0, top), P(x0 + h.w, top), P(x0 + h.w / 2, top - h.w * 0.62)], wall); // the gable end
        g.lineStyle(1.3 * PX, roof, 1).lineBetween(X(x0 - 0.6), Y(top + 0.4), X(x0 + h.w / 2), Y(top - h.w * 0.62 - 0.2));
        g.lineStyle(1.3 * PX, roof, 1).lineBetween(X(x0 + h.w + 0.6), Y(top + 0.4), X(x0 + h.w / 2), Y(top - h.w * 0.62 - 0.2));
        poly([P(x0 + h.w / 2, top - h.w * 0.62), P(x0 + h.w / 2 + 1, top - h.w * 0.62 - 1.6), P(x0 + h.w + 0.6, top - 1.2), P(x0 + h.w + 0.6, top + 0.4)], roof); // the far slope
        windowAt(x0 + h.w / 2, top - 1.6);
      }
      if (isHall) {
        rect(h.x - 1.6, top - rise - 4.2, 3.2, 4.2, 0xe3d8bd); // the cupola: a drum, a dome and a vane
        rect(h.x - 0.4, top - rise - 3.3, 0.8, 1.2, 0x2f2a24);
        poly([P(h.x - 2.2, top - rise - 4.2), P(h.x + 2.2, top - rise - 4.2), P(h.x, top - rise - 7.2)], 0xa4532f);
        rect(h.x - 0.2, top - rise - 9, 0.4, 1.9, 0x3b2b1a);
      } else if (r1 < 0.3) {
        rect(x0 + h.w - 3, top - rise - 1.8, 1.4, 2.4, 0x6f6a5f); // a chimney
        rect(x0 + h.w - 3.2, top - rise - 2.1, 1.8, 0.5, 0x3a3a35);
      }
      if (r1 > 0.85 && !village) {
        rect(x0 + h.w + 0.8, base - 0.6, 3.4, 0.6, GARDEN); // a bit of garden with a bush
        circle(x0 + h.w + 2.6, base - 1.2, 1.1, 0x3d7a2c);
      }
    };
    // The church: a nave with a steep roof and a bell tower in front with a spire and a cross.
    const drawChurch = (h: House): void => {
      const x0 = h.x - h.w / 2;
      const base = h.y + h.h / 2;
      const naveH = 7;
      const nave = base - 4;
      g.fillStyle(0x000000, 0.3).fillEllipse(X(h.x + 4), Y(base + 0.2), (h.w + 9) * PX, 3.2 * PX);
      const cox = 4.5;
      const coy = -2.5;
      rect(x0 + 0.5, nave - naveH, h.w - 1, naveH, 0xf0e8d4);
      poly([P(x0 + h.w - 0.5, nave - naveH), P(x0 + h.w - 0.5 + cox, nave - naveH + coy), P(x0 + h.w - 0.5 + cox, nave + coy), P(x0 + h.w - 0.5, nave)], 0xf0e8d4);
      poly([P(x0 + h.w - 0.5, nave - naveH), P(x0 + h.w - 0.5 + cox, nave - naveH + coy), P(x0 + h.w - 0.5 + cox, nave + coy), P(x0 + h.w - 0.5, nave)], 0x000000, 0.22);
      poly([P(x0 + h.w, nave - naveH), P(x0 + h.w + cox, nave - naveH + coy), P(x0 + h.w - 1.4 + cox / 2, nave - naveH - 6.5 + coy / 2)], ROOFS[1] ?? 0x7f3f2a); // the east slope
      poly([P(x0 + h.w, nave - naveH), P(x0 + h.w + cox, nave - naveH + coy), P(x0 + h.w - 1.4 + cox / 2, nave - naveH - 6.5 + coy / 2)], 0x000000, 0.28);
      poly([P(x0, nave - naveH), P(x0 + h.w, nave - naveH), P(x0 + h.w - 1.4, nave - naveH - 6.5), P(x0 + 1.4, nave - naveH - 6.5)], ROOFS[1] ?? 0x7f3f2a);
      rect(x0 + 1.4, nave - naveH - 6.8, h.w - 2.8, 0.6, 0x4a2619);
      for (let k = 1; k < 6; k++) rect(x0 + 0.1 + k * 0.2, nave - naveH - k * 1.1, h.w - 0.2 - k * 0.4, 0.2, 0x000000, 0.18);
      for (const sgn of [-1, 1]) windowAt(h.x + sgn * 4.2, nave - 3.8);
      const tw = 6.4;
      const tH = 15;
      rect(h.x - tw / 2, base - tH, tw, tH, TOWER);
      poly([P(h.x + tw / 2, base - tH), P(h.x + tw / 2 + 2.2, base - tH - 1.2), P(h.x + tw / 2 + 2.2, base - 1.2), P(h.x + tw / 2, base)], TOWER); // the tower's east wall
      poly([P(h.x + tw / 2, base - tH), P(h.x + tw / 2 + 2.2, base - tH - 1.2), P(h.x + tw / 2 + 2.2, base - 1.2), P(h.x + tw / 2, base)], 0x000000, 0.25);
      rect(h.x - tw / 2, base - tH, tw, 0.8, 0xffffff, 0.3);
      rect(h.x - 1.1, base - 3.6, 2.2, 3.6, 0x3a2f25); // the door
      poly([P(h.x - 1.1, base - 3.6), P(h.x + 1.1, base - 3.6), P(h.x, base - 4.8)], 0x3a2f25);
      circle(h.x, base - 8, 1.1, 0x5b7c93); // a round window
      rect(h.x - 1, base - tH + 1.8, 2, 3.2, 0x2a2018); // the belfry opening
      rect(h.x - 0.35, base - tH + 3.2, 0.7, 1.8, 0xc9a24a); // the bell
      poly([P(h.x - tw / 2 - 0.5, base - tH), P(h.x + tw / 2 + 0.5, base - tH), P(h.x, base - tH - 5.6)], 0x7f3f2a);
      rect(h.x - 0.25, base - tH - 8.6, 0.5, 3.2, 0x2a2018); // the cross
      rect(h.x - 0.9, base - tH - 7.8, 1.8, 0.5, 0x2a2018);
    };
    // A round stone watch tower with a lookout parapet and a conical roof.
    const drawTower = (t: { x: number; y: number }): void => {
      g.fillStyle(0x000000, 0.3).fillEllipse(X(t.x + 2.5), Y(t.y + 0.5), 12 * PX, 3 * PX);
      rect(t.x - 4, t.y - 13, 8, 13, TOWER);
      rect(t.x + 1.5, t.y - 13, 2.5, 13, 0x000000, 0.16);
      g.fillStyle(TOWER, 1).fillEllipse(X(t.x), Y(t.y), 8 * PX, 2.4 * PX);
      for (let k = 0; k < 4; k++) rect(t.x - 3.6 + k * 2.4, t.y - 14.6, 1.4, 1.8, STONE); // merlons
      rect(t.x - 4.4, t.y - 13.4, 8.8, 1, STONE_DARK);
      for (const dy of [4.6, 8.4]) rect(t.x - 0.4, t.y - dy, 0.8, 1.6, 0x2a2018); // slits
      poly([P(t.x - 4.8, t.y - 14.5), P(t.x + 4.8, t.y - 14.5), P(t.x, t.y - 21)], 0xa4532f);
      poly([P(t.x - 4.8, t.y - 14.5), P(t.x, t.y - 21), P(t.x - 1.4, t.y - 14.5)], 0xc9714a);
      rect(t.x - 0.2, t.y - 24, 0.4, 3.2, 0x3b2b1a);
    };
    const drawGun = (gun: { x: number; y: number }, dx: number, dy: number, inFort: boolean): void => {
      const gx = gun.x;
      const gy = gun.y - (inFort ? 6 : 0); // on a fort wall it stands on the wall top, 6 m up
      g.fillStyle(0x000000, 0.28).fillEllipse(X(gx + 2), Y(gy + 2.5), 28 * PX, 6 * PX);
      if (!inFort) {
        poly([P(gx - 13, gy + 1), P(gx - 9, gy - 6.5), P(gx + 9, gy - 6.5), P(gx + 13, gy + 1)], 0x8c7850); // the earth bank
        poly([P(gx - 13, gy + 1), P(gx - 9, gy - 6.5), P(gx - 7, gy - 6.5), P(gx - 10.5, gy + 1)], 0xa28c5e); // lit slope
        poly([P(gx + 13, gy + 1), P(gx + 9, gy - 6.5), P(gx + 7, gy - 6.5), P(gx + 10.5, gy + 1)], 0x6d5c3a); // shaded slope
        rect(gx - 9, gy - 7.2, 18, 0.9, 0x5f7d3a); // turf on top
        for (let k = 0; k < 6; k++) rect(gx - 8 + k * 3, gy - 5.6 + (k % 2) * 1.2, 1.4, 1.4, 0x7a6a45); // fascines
      }
      rect(gx - 8, gy - 1.4, 16, 1.6, 0x7a5a38); // the gun platform
      const bx = gx - dx * 3;
      const by = gy - 4.2;
      const mx = gx + dx * 9;
      const my = by + dy * 4.2 - 0.8; // muzzle: toward the viewer means lower on the screen, a little raised
      g.lineStyle(3.2 * PX, BARREL, 1).lineBetween(X(bx), Y(by), X(mx), Y(my));
      g.lineStyle(0.9 * PX, 0x8a8f94, 1).lineBetween(X(bx), Y(by - 0.9), X(mx), Y(my - 0.9));
      for (const t of [0.25, 0.7]) {
        const qx = bx + (mx - bx) * t;
        const qy = by + (my - by) * t;
        rect(qx - 0.4, qy - 1.7, 0.8, 3.4, 0xb08040); // bronze bands
      }
      circle(mx, my, 1.4, 0x0b0b0b); // the muzzle
      poly([P(gx - 5, gy - 3.4), P(gx + 3.5, gy - 3.4), P(gx + 4.5, gy - 0.6), P(gx - 4.5, gy - 0.6)], 0x6b4a2a); // the carriage
      for (const wx of [-2.6, 2.6]) {
        circle(gx + wx, gy - 1.1, 1.8, 0x2b1d10);
        circle(gx + wx, gy - 1.1, 0.7, 0x8a6a3c); // wheels
      }
      const coats = [0xc0392b, 0x2f5fa8, 0xf1ece0] as const;
      [-8.4, 7.2, -5.2].forEach((cx, i) => {
        const fx = gx + cx;
        const fy = gy - (i === 2 ? 2.2 : 0.8);
        rect(fx - 0.7, fy - 1.4, 0.6, 1.6, 0x2a2018); // legs
        rect(fx + 0.1, fy - 1.4, 0.6, 1.6, 0x2a2018);
        rect(fx - 1, fy - 4.2, 2, 2.9, coats[i]!); // the coat
        circle(fx, fy - 5, 0.95, 0xd9b08c); // the head
        rect(fx - 1.1, fy - 6.1, 2.2, 0.8, 0x1f1a14); // the hat
      });
      for (const [bx2, by2] of [[-10.6, 0.3], [-9.4, 0.3], [-10, -0.8]] as const) circle(gx + bx2, gy + by2, 0.7, 0x1c1c1c); // balls
      rect(gx + 9.4, gy - 2.6, 2, 2.6, 0x6b4a2a); // a powder barrel
      rect(gx + 9.4, gy - 2.6, 2, 0.5, 0x3a2412);
      if (!inFort) {
        // the stone parapet in front, with a gap for the barrel
        const gapL = gx + Math.min(0, dx * 9) - 2.6;
        const gapR = gx + Math.max(0, dx * 9) + 2.6;
        for (const [x0, x1] of [[gx - 12, Math.min(gapL, gx - 2)], [Math.max(gapR, gx + 2), gx + 12]] as const) {
          if (x1 <= x0) continue;
          rect(x0, gy + 0.6, x1 - x0, 3.6, STONE);
          rect(x0, gy + 0.6, x1 - x0, 0.8, 0xb4ac96);
          rect(x0, gy + 3.4, x1 - x0, 0.8, STONE_DARK);
          for (let m = x0 + 1; m < x1 - 1; m += 3) rect(m, gy - 0.4, 1.6, 1.1, STONE); // merlons
        }
      }
    };
    // A fort: a walled square with a bastion on each corner, a yard with barracks, a gate; walls 6 m high, shown from the south.
    const drawFort = (f: { x: number; y: number; half: number; face: string }, owner: string): void => {
      const Hw = 6;
      const hf = f.half;
      const T = 5; // wall thickness
      const STONE_LIGHT = 0xb4ac96;
      const STONE_SHADE = 0x6e695c;
      g.fillStyle(0x000000, 0.25).fillEllipse(X(f.x + 3), Y(f.y + hf + 2), (hf * 2 + 22) * PX, 8 * PX);
      rect(f.x - hf - 6, f.y - hf - 6, hf * 2 + 12, hf * 2 + 12, 0xcdb98c, 0.6); // the cleared ground round it
      const bastionTop = (bx: number, by: number): void => {
        poly([P(bx - 10, by - Hw), P(bx, by - Hw - 8), P(bx + 10, by - Hw), P(bx, by - Hw + 8)], STONE_LIGHT);
      };
      const bastionFace = (bx: number, by: number): void => {
        poly([P(bx - 10, by - Hw), P(bx, by - Hw + 8), P(bx + 10, by - Hw), P(bx + 10, by), P(bx, by + 8), P(bx - 10, by)], STONE_SHADE);
        poly([P(bx - 10, by - Hw), P(bx, by - Hw + 8), P(bx, by + 8), P(bx - 10, by)], 0x000000, 0.1);
      };
      // north wall and its bastions (behind), then the yard, then the side walls, the south wall and its bastions (in front)
      for (const sx of [-1, 1]) bastionFace(f.x + sx * hf, f.y - hf);
      rect(f.x - hf, f.y - hf - Hw + T, hf * 2, Hw, STONE_SHADE); // the north wall's inner face
      rect(f.x - hf, f.y - hf - Hw, hf * 2, T, STONE_LIGHT);
      for (const sx of [-1, 1]) bastionTop(f.x + sx * hf, f.y - hf);
      rect(f.x - hf + T, f.y - hf + T - Hw + Hw, hf * 2 - 2 * T, hf * 2 - 2 * T, YARD); // the yard
      rect(f.x - hf + T, f.y - hf + T, hf * 2 - 2 * T, 3, 0x000000, 0.12);
      for (const [bx, by, bw] of [[f.x - hf + T + 3, f.y - hf + T + 5, 15], [f.x + hf - T - 18, f.y - hf + T + 5, 15]] as const) {
        rect(bx, by - 3.6, bw, 3.6, 0xe4dac2); // barracks
        poly([P(bx - 0.6, by - 3.6), P(bx + bw + 0.6, by - 3.6), P(bx + bw - 1, by - 6.8), P(bx + 1, by - 6.8)], 0x8a3f2a);
        for (let k = 0; k < 4; k++) rect(bx + 1.6 + k * 3.6, by - 2.6, 1, 1.4, 0x2f3b46);
      }
      rect(f.x - 0.4, f.y - 14, 0.8, 13, 0x3b2b1a); // the flagstaff
      const flag = owner === 'spain' ? 0xd8a31a : owner === 'france' ? 0xf2f2f2 : 0xe8e8e8;
      rect(f.x + 0.4, f.y - 14, 5, 3.2, flag);
      if (owner === 'england') rect(f.x + 2.4, f.y - 14, 1, 3.2, 0xc4262e);
      if (owner === 'spain') rect(f.x + 0.4, f.y - 13.1, 5, 1.2, 0xc4262e);
      if (owner === 'france') rect(f.x + 0.4, f.y - 14, 1.7, 3.2, 0x2f5fa8);
      for (const sx of [-1, 1]) rect(f.x + sx * (hf - T) - (sx < 0 ? 0 : 0), f.y - hf + T - Hw, T, hf * 2 - T, STONE_LIGHT); // the side walls' tops
      rect(f.x - hf, f.y + hf - T - Hw, hf * 2, T, STONE_LIGHT); // the south wall's top
      rect(f.x - hf, f.y + hf - Hw, hf * 2, Hw, STONE_SHADE); // its outer face
      for (let k = 0; k < Hw; k += 2) rect(f.x - hf, f.y + hf - Hw + k, hf * 2, 0.25, 0x000000, 0.18); // courses
      for (let x = f.x - hf + 2; x < f.x + hf - 2; x += 4) rect(x, f.y + hf - T - Hw - 1.2, 2, 1.2, STONE_LIGHT); // merlons on the south wall
      rect(f.x - 3, f.y + hf - 5.5, 6, 5.5, 0x2a2018); // the gate
      poly([P(f.x - 3, f.y + hf - 5.5), P(f.x + 3, f.y + hf - 5.5), P(f.x, f.y + hf - 7.5)], 0x2a2018);
      for (const sx of [-1, 1]) bastionFace(f.x + sx * hf, f.y + hf);
      for (const sx of [-1, 1]) bastionTop(f.x + sx * hf, f.y + hf);
      for (const sx of [-1, 1]) for (let k = -1; k <= 1; k += 2) rect(f.x + sx * hf + k * 4 - 0.8, f.y + hf - Hw - 1.2, 1.6, 1.2, STONE_LIGHT);
    };
    const [rx0, ry0, rx1, ry1] = town.road;
    const square = rx1 !== undefined && ry1 !== undefined ? { x: rx1, y: ry1 } : { x: town.flag.x, y: town.flag.y };

    const extra: { y: number; draw: () => void }[] = [];
    // 1. Gardens and the town square: a green patch with trees beside the square (large and medium towns).
    if (town.size !== 'small' && !town.village) {
      for (const [dx, dy] of [[-26, 10], [24, -14]] as const) {
        const gx = square.x + dx;
        const gy = square.y + dy;
        g.fillStyle(GARDEN, 1).fillRoundedRect(X(gx - 9), Y(gy - 7), 18 * PX, 14 * PX, 4 * PX);
        for (let k = 0; k < 4; k++) {
          const tx = gx - 5 + k * 3.3;
          const ty = gy + 1 + (k % 2) * 4;
          extra.push({ y: ty, draw: () => tree(tx, ty, 2.2, 0x3f7d3a, 0x6aa84f) });
        }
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
    if (!town.village) {
      circle(square.x, square.y, 14, ROAD);
      circle(square.x, square.y, 3.2, STONE_DARK);
      circle(square.x, square.y, 2.3, 0x4f86b8); // the well
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.4;
        const px = square.x + Math.cos(a) * 11;
        const py = square.y + Math.sin(a) * 11;
        extra.push({ y: py, draw: () => palm(px, py, 8) });
      }
    }
    // 3. Piers (wharves) in the same side view as the houses: a deck of planks, its front face and piles under it, a stack of crates at the root.
    const piers = [town.pier, ...sidePiers(town.pier, town.size)];
    piers.forEach((p, i) => {
      const [px0, py0, px1, py1] = p;
      if (px0 === undefined || py0 === undefined || px1 === undefined || py1 === undefined) return;
      const w = i === 0 ? 4.4 : 3.4;
      const len = Math.hypot(px1 - px0, py1 - py0) || 1;
      g.fillStyle(0x000000, 0.22).fillEllipse(X((px0 + px1) / 2 + 1.5), Y((py0 + py1) / 2 + 2.6), (Math.abs(px1 - px0) + w + 2) * PX, (Math.abs(py1 - py0) + 3) * PX); // shadow on the water
      for (let m = 2; m < len; m += 4.5) {
        const qx = px0 + ((px1 - px0) * m) / len;
        const qy = py0 + ((py1 - py0) * m) / len;
        rect(qx - 0.5, qy + w / 2 - 0.4, 1, 3.4, 0x2c1f12); // piles
      }
      g.lineStyle(w * PX, 0x4a3520, 1).lineBetween(X(px0), Y(py0 + 1.8), X(px1), Y(py1 + 1.8)); // the deck's front face
      g.lineStyle(w * PX, PIER, 1).lineBetween(X(px0), Y(py0), X(px1), Y(py1));
      g.lineStyle((w - 1.2) * PX, PLANKS, 1).lineBetween(X(px0), Y(py0 - 0.2), X(px1), Y(py1 - 0.2));
      rect(px0 - 2.2, py0 - 3.6, 4.4, 3.6, 0x8a5e38); // crates: a front, a top and a lit corner
      rect(px0 - 2.2, py0 - 3.6, 4.4, 1, 0xb28450);
      rect(px0 - 0.2, py0 - 3.6, 0.4, 3.6, 0x4a3520);
    });
    // 4. Boats along the piers, always upright: seen from the side, bow to the left or the right, a ripple under the keel.
    boatsAt(town.pier, town.size).forEach((b, k) => {
      const face = hash01(Math.round(b.x), Math.round(b.y), 31 + k) < 0.5 ? -1 : 1; // which way the bow points on the screen
      const bx = b.x;
      const by = b.y;
      extra.push({
        y: by + 1,
        draw: () => {
          g.fillStyle(0x16324a, 0.4).fillEllipse(X(bx), Y(by + 0.6), (b.kind === 'fishing' ? 12 : 26) * PX, 2.2 * PX); // the water under it
          g.fillStyle(0xffffff, 0.3).fillRect(X(bx - face * 7), Y(by + 1.2), (b.kind === 'fishing' ? 4 : 7) * PX, 0.4 * PX); // a ripple
          const pt = (u: number, v: number): { x: number; y: number } => ({ x: bx + face * u, y: by + v });
          if (b.kind === 'fishing') {
            poly([pt(-4.6, -2.3), pt(5.4, -2.9), pt(3.6, 0.2), pt(-3.4, 0.2)], HULL); // the hull: a rising bow, a low stern
            poly([pt(-4.4, -2.1), pt(5.1, -2.7), pt(4.7, -1.8), pt(-4.1, -1.2)], HULL_LIGHT); // the strake in the light
            rect(bx - 0.4 + face * -0.5, by - 9, 0.8, 7, 0x3b2b1a); // the mast
            poly([pt(-0.5, -8.6), pt(-0.5, -2.8), pt(4.4, -2.9)], SAIL); // a lug sail
            poly([pt(-0.5, -8.6), pt(-0.5, -2.8), pt(0.7, -2.8)], 0x000000, 0.1);
          } else {
            poly([pt(-12, -5.5), pt(12.5, -4.2), pt(10.5, 0.2), pt(-10, 0.2)], HULL); // a sailing ship: a high stern castle, a long hull
            poly([pt(-12, -5.5), pt(-6, -5.5), pt(-6.5, -2.4), pt(-12, -2.4)], HULL_LIGHT);
            for (const u of [-6, -1, 5]) rect(bx + face * u - 0.5, by - 4.4, 1, 0.9, 0x1c1c1c); // gun ports
            poly([pt(-10, -0.9), pt(10.2, -0.9), pt(10.4, 0.2), pt(-10, 0.2)], 0x000000, 0.25);
            for (const u of [-4, 3]) {
              rect(bx + face * u - 0.4, by - 17, 0.8, 13, 0x3b2b1a); // masts
              rect(bx + face * u - 4, by - 15.2, 8, 1.5, SAIL); // furled sails on the yards
              rect(bx + face * u - 4, by - 10.4, 8, 1.2, SAIL);
              rect(bx + face * u - 4, by - 15.2, 8, 0.4, 0x000000, 0.18);
            }
            rect(bx + face * 11 - 0.3, by - 7.2, 0.6, 3, 0x3b2b1a); // the bowsprit stub
          }
        },
      });
    });
    // 5. Everything with a height is drawn in a three-quarter view (the front wall and the roof above it), back to front:
    //    houses, the church, the town hall, trees, the watch tower and the fort.
    const items: { y: number; draw: () => void }[] = [...extra];
    if (town.village) {
      for (let k = 0; k < 6; k++) {
        const hh = houseOf(town.houses[k % town.houses.length]!);
        if (!hh) continue;
        const px = hh.x + (hash01(Math.round(hh.x), k, 21) - 0.5) * 22;
        const py = hh.y + hh.h / 2 + 2 + hash01(Math.round(hh.y), k, 22) * 4;
        items.push({ y: py, draw: () => palm(px, py, 7 + hash01(k, Math.round(hh.y), 23) * 3) });
      }
    }
    const houses = town.houses.map((row) => houseOf(row)).filter((h): h is House => h !== undefined);
    const hall = hallIndex(houses, square, town.size);
    houses.forEach((h, i) => {
      items.push({ y: h.y + h.h / 2, draw: () => (h.church ? drawChurch(h) : drawHouse(h, i === hall, Boolean(town.village))) });
    });
    const tower = town.tower;
    if (tower) items.push({ y: tower.y + 4, draw: () => drawTower(tower) });
    if (town.fort) {
      const f = town.fort;
      items.push({ y: f.y + f.half, draw: () => drawFort(f, town.owner) });
    }
    // Shore guns in the same side view: an earth bank with a turf top, a stone parapet in front with an embrasure, the gun on
    // its carriage (barrel to the sea: left, right, or foreshortened toward you), three men of the crew, balls and a powder barrel.
    for (const gun of guns) {
      const inFort = town.fort !== undefined && Math.abs(gun.x - town.fort.x) <= town.fort.half + 4 && Math.abs(gun.y - town.fort.y) <= town.fort.half + 4;
      const a = barrelAngle(gun, anchorage);
      items.push({ y: inFort && town.fort ? town.fort.y + town.fort.half + 0.5 : gun.y + 4, draw: () => drawGun(gun, Math.cos(a), Math.sin(a), inFort) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    g.generateTexture(key, Math.ceil((box.maxX - box.minX) * PX), Math.ceil((box.maxY - box.minY) * PX));
    g.destroy();
  }
}
