import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { lampsOf } from '../sim/daylight';
import type { World } from '../sim/types';
import { beamPhase, flameBrightness, lanternAt } from '../view/lighthouse';
import type { Lighthouse } from '../view/lighthouse';

// M3b 3z (your wishes 2 Dec): a big lighthouse on a rocky headland with a steep cliff face and a burning light (3aa: no turning beam).
// The tower and the rock are drawn once into a texture (like the port towns); the flame is one small glowing picture.

const PX = 2; // texture pixels per metre

interface Placed {
  light: Lighthouse;
  tower: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  phase: number;
  box: { minX: number; minY: number };
}

export class Lighthouses {
  private readonly placed: Placed[] = [];

  constructor(scene: Phaser.Scene) {
    this.makeGlowTexture(scene);
    const lights: readonly Lighthouse[] = (mapPicture as { lighthouses?: Lighthouse[] }).lighthouses ?? [];
    for (const light of lights) {
      const key = `lighthouse-${light.name}`;
      const box = { minX: light.x - 34, minY: light.y - light.heightM - 14 };
      if (!scene.textures.exists(key)) this.draw(scene, key, light, box);
      const tower = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0.8);
      const glow = scene.add.image(0, 0, 'lighthouse-glow').setDepth(3.1).setBlendMode(Phaser.BlendModes.ADD);
      this.placed.push({ light, tower, glow, phase: beamPhase(light.name), box });
    }
  }

  /** s = screen pixels per metre; seconds = the clock of the world; the flame burns only while the lamp is lit (evening and night). */
  update(s: number, seconds: number, world?: World): void {
    const lamps = world?.daylight ? lampsOf(world) : undefined;
    this.placed.forEach((p, i) => {
      p.tower.setPosition(p.box.minX * s, p.box.minY * s).setScale(s / PX);
      const lantern = lanternAt(p.light);
      const x = Math.round(lantern.x * s);
      const y = Math.round(lantern.y * s);
      const level = lamps ? (lamps.houses[i] ?? 0) : 1; // LS-3b: no daylight in the world: always burning, as before
      p.glow.setPosition(x, y).setScale(Math.max(1, s)).setAlpha(flameBrightness(seconds, p.phase) * level).setVisible(level > 0);
    });
  }

  private makeGlowTexture(scene: Phaser.Scene): void {
    if (scene.textures.exists('lighthouse-glow')) return;
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    g.fillStyle(0xffe9a0, 0.25).fillCircle(8, 8, 8);
    g.fillStyle(0xfff6d0, 0.7).fillCircle(8, 8, 4);
    g.generateTexture('lighthouse-glow', 16, 16);
    g.destroy();
  }

  private draw(scene: Phaser.Scene, key: string, light: Lighthouse, box: { minX: number; minY: number }): void {
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    const X = (x: number): number => (x - box.minX) * PX;
    const Y = (y: number): number => (y - box.minY) * PX;
    const poly = (pts: readonly [number, number][], colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillPoints(pts.map(([x, y]) => new Phaser.Math.Vector2(X(light.x + x), Y(light.y + y))), true);
    };
    const h = light.heightM;
    g.fillStyle(0x000000, 0.25).fillEllipse(X(light.x + 8), Y(light.y + 6), 62 * PX, 12 * PX); // the shadow on the ground
    // The rock: a rough top and a steep cliff face in front, with lit and dark streaks.
    poly([[-26, 3], [-30, -2], [-18, -9], [-4, -11], [12, -10], [26, -4], [30, 3]], 0x8f897c); // the top
    poly([[-26, 3], [-30, -2], [-28, 4], [-26, 14], [-12, 17], [6, 16], [22, 15], [29, 6], [30, 3]], 0x5f594e); // the cliff face
    for (const [x0, w] of [[-22, 3], [-10, 2], [2, 4], [14, 2], [22, 3]] as [number, number][]) poly([[x0, 4], [x0 + w, 4], [x0 + w - 1, 15], [x0 - 0.5, 14]], 0x776e5f);
    for (const x0 of [-17, -6, 8, 18]) poly([[x0, 5], [x0 + 1, 5], [x0 + 0.6, 13], [x0 - 0.4, 12]], 0x403b33);
    poly([[-18, -9], [-4, -11], [12, -10], [8, -7], [-8, -8]], 0xa9a394); // light on the top edge
    // The tower: a tapering round tower in red and white bands, its right side in shade.
    const bands = 6;
    for (let b = 0; b < bands; b++) {
      const y0 = -2 - ((h - 8) * b) / bands;
      const y1 = -2 - ((h - 8) * (b + 1)) / bands;
      const half = (y: number): number => 6 - 2 * ((-2 - y) / (h - 8));
      const colour = b % 2 === 0 ? 0xf4efe2 : 0xb8322a;
      poly([[-half(y0), y0], [half(y0), y0], [half(y1), y1], [-half(y1), y1]], colour);
      poly([[half(y0) * 0.35, y0], [half(y0), y0], [half(y1), y1], [half(y1) * 0.35, y1]], 0x000000, 0.22);
    }
    const top = -2 - (h - 8);
    poly([[-8, top], [8, top], [8, top - 1.6], [-8, top - 1.6]], 0x2b2b2b); // the gallery
    poly([[-8, top - 1.6], [8, top - 1.6], [8, top - 2.4], [-8, top - 2.4]], 0x4a4a4a);
    poly([[-3.4, top - 2.4], [3.4, top - 2.4], [3.4, top - 8.4], [-3.4, top - 8.4]], 0xffe9a0); // the lantern room
    poly([[-0.4, top - 2.4], [0.4, top - 2.4], [0.4, top - 8.4], [-0.4, top - 8.4]], 0x3a3a3a);
    poly([[-4.4, top - 8.4], [4.4, top - 8.4], [0, top - 13]], 0x7a1f1a); // the roof
    poly([[-0.3, top - 13], [0.3, top - 13], [0.3, top - 16], [-0.3, top - 16]], 0x2b2b2b); // the rod
    g.generateTexture(key, Math.ceil(68 * PX), Math.ceil((h + 14 + 26) * PX));
    g.destroy();
  }
}
