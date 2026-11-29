import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { PORTS } from '../sim/port';
import { barrelAngle, houseOf, ownerFlag, ROOFS, townBox } from '../view/portTown';
import type { Box, TownData } from '../view/portTown';

// M3b (review 28 Nov): the port towns of the Caribbean map, drawn once into one picture per town (the same
// way as the map tiles: Graphics, then generateTexture), and the owner's flag on a pole, drawn at screen size
// so it reads at any zoom. Where the houses stand is decided by tools/build_map.py (data/mapPicture.json).
// A picture only: the shore guns' rules are in sim/law.ts, the port's in sim/port.ts.

const PX = 2; // texture pixels per metre (houses of 6-12 m need more than one pixel a metre)
const ROAD = 0xc7a36a;
const PIER = 0x6f5233;
const PLANKS = 0x9a774a;
const WALL = 0xe4dac2;
const TOWER = 0xcfc4a8;
const STONE = 0x8d8878;
const STONE_DARK = 0x5f5b50;
const BARREL = 0x1c1c1c;
const POLE = 0x3b2b1a;
const FLAG_SCALE = 2; // the flag pictures of scenes/ShipBars.ts (14 x 10) at twice their size
const POLE_PX = 26;

interface Placed {
  image: Phaser.GameObjects.Image;
  box: Box;
  pole: Phaser.GameObjects.Graphics;
  flag: Phaser.GameObjects.Image | null;
  flagX: number;
  flagY: number;
}

export class PortTowns {
  private readonly placed: Placed[] = [];

  /** Make it after scenes/ShipBars.ts: the flag pictures (`flag-<nation>`) are made there. */
  constructor(scene: Phaser.Scene) {
    const towns: readonly TownData[] = mapPicture.towns ?? [];
    for (const town of towns) {
      const port = PORTS.find((p) => p.name === town.port);
      if (!port) continue; // the test sea (Vitest) has other ports
      const guns = port.guns ?? [];
      const box = townBox(town, guns);
      const key = `town-${town.port}`;
      if (!scene.textures.exists(key)) this.draw(scene, key, town, box, guns, port);
      const image = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0.55);
      const pole = scene.add.graphics().setDepth(0.95);
      pole.fillStyle(POLE, 1).fillRect(-1, -POLE_PX, 2, POLE_PX);
      pole.fillStyle(0x000000, 0.3).fillEllipse(0, 0, 8, 3);
      const nation = ownerFlag(town.owner);
      const flag = nation && scene.textures.exists(`flag-${nation}`) ? scene.add.image(0, 0, `flag-${nation}`).setOrigin(0, 0).setScale(FLAG_SCALE).setDepth(0.95) : null;
      this.placed.push({ image, box, pole, flag, flagX: town.flag.x, flagY: town.flag.y });
    }
  }

  /** s = screen pixels per metre. */
  update(s: number): void {
    for (const p of this.placed) {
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
    // The road from the shore into the town, and the pier out over the water.
    const [rx0, ry0, rx1, ry1] = town.road;
    if (rx0 !== undefined && ry0 !== undefined && rx1 !== undefined && ry1 !== undefined) {
      g.lineStyle(5 * PX, ROAD, 1).lineBetween(X(rx0), Y(ry0), X(rx1), Y(ry1));
      g.fillStyle(ROAD, 1).fillCircle(X(rx1), Y(ry1), 14 * PX); // the town square
    }
    const [px0, py0, px1, py1] = town.pier;
    if (px0 !== undefined && py0 !== undefined && px1 !== undefined && py1 !== undefined) {
      g.lineStyle(5 * PX, PIER, 1).lineBetween(X(px0), Y(py0), X(px1), Y(py1));
      g.lineStyle(2 * PX, PLANKS, 1).lineBetween(X(px0), Y(py0), X(px1), Y(py1));
    }
    // Houses: a shadow, the roof, a darker ridge along the long side, a light edge on the sunny side.
    for (const row of town.houses) {
      const h = houseOf(row);
      if (!h) continue;
      const x = X(h.x - h.w / 2);
      const y = Y(h.y - h.h / 2);
      const w = h.w * PX;
      const hh = h.h * PX;
      g.fillStyle(0x000000, 0.28).fillRect(x + 2 * PX, y + 2 * PX, w, hh);
      if (h.church) {
        g.fillStyle(WALL, 1).fillRect(x, y, w, hh);
        g.fillStyle(ROOFS[1] ?? 0x7f3f2a, 1).fillRect(x + PX, y + 5 * PX, w - 2 * PX, hh - 6 * PX);
        g.fillStyle(TOWER, 1).fillRect(x + w / 2 - 3 * PX, y, 6 * PX, 6 * PX);
        g.fillStyle(0x3a2f25, 1).fillRect(x + w / 2 - PX, y + 2 * PX, 2 * PX, 2 * PX);
        continue;
      }
      const roof = ROOFS[h.roof] ?? 0xa4532f;
      g.fillStyle(roof, 1).fillRect(x, y, w, hh);
      g.fillStyle(0x000000, 0.22);
      if (h.w >= h.h) g.fillRect(x, y + hh / 2, w, hh / 2);
      else g.fillRect(x + w / 2, y, w / 2, hh);
      g.fillStyle(0xffffff, 0.18).fillRect(x, y, w, PX);
    }
    // The shore guns: a round stone platform and a barrel aimed at the anchorage.
    for (const gun of guns) {
      const a = barrelAngle(gun, anchorage);
      g.fillStyle(STONE_DARK, 1).fillCircle(X(gun.x), Y(gun.y), 8 * PX);
      g.fillStyle(STONE, 1).fillCircle(X(gun.x), Y(gun.y), 6.5 * PX);
      g.lineStyle(3 * PX, BARREL, 1).lineBetween(X(gun.x), Y(gun.y), X(gun.x + Math.cos(a) * 11), Y(gun.y + Math.sin(a) * 11));
      g.fillStyle(BARREL, 1).fillCircle(X(gun.x), Y(gun.y), 2.5 * PX);
    }
    g.generateTexture(key, Math.ceil((box.maxX - box.minX) * PX), Math.ceil((box.maxY - box.minY) * PX));
    g.destroy();
  }
}
