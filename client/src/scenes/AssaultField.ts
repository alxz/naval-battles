// VB-1b: the village seen from a little above: the boats and the beach at the bottom, three roads with their barricades, the gate
// in the palisade, the square with the flag and the strong house. Drawn by code; the men are the little men of the boarding.
import Phaser from 'phaser';
import artJson from '../data/boardingArt.json';
import { hashUnit } from '../sim/renegade';
import type { AssaultView } from '../view/assaultView';
import { fieldPoints, figures } from '../view/assaultView';
import type { Rect } from '../view/boardingLayout';

const PEOPLE = artJson.people;
const SHOT_SECONDS = 1.4;
type Pose = 'sabre' | 'musket' | 'axe' | 'pike';

export class AssaultField {
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly men: Phaser.GameObjects.Image[] = [];
  private manAt = 0;
  private drawn = '';
  private shot = 0;
  private time = 0;
  private readonly scene: Phaser.Scene;
  private readonly depth: number;

  constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.depth = depth;
    this.ground = scene.add.graphics().setScrollFactor(0).setDepth(depth).setVisible(false);
    this.fx = scene.add.graphics().setScrollFactor(0).setDepth(depth + 0.3).setVisible(false);
    this.flag = scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 1).setScrollFactor(0).setDepth(depth + 0.15).setVisible(false);
  }

  /** A round was fought: shots and smoke for a moment. */
  volley(): void {
    this.shot = SHOT_SECONDS;
  }

  hide(): void {
    this.ground.setVisible(false);
    this.fx.clear().setVisible(false);
    this.flag.setVisible(false);
    for (const m of this.men) m.setVisible(false);
    this.shot = 0;
  }

  draw(rect: Rect, view: AssaultView, split: readonly number[], seconds: number): void {
    this.time += seconds;
    this.shot = Math.max(0, this.shot - seconds);
    const key = [rect.x, rect.y, rect.w, rect.h, view.villageId, view.kind, view.night, view.gateOpen, view.means.join()].join('|');
    if (key !== this.drawn) {
      this.drawn = key;
      this.paintGround(rect, view);
    }
    this.ground.setVisible(true);
    const at = fieldPoints(rect);
    const tex = `flag-${view.nation === 'netherlands' && view.enemy === 'LOCALS?' ? 'none' : view.nation}`;
    if (this.scene.textures.exists(tex)) this.flag.setTexture(tex).setPosition(at.flag.x + 1, at.flag.y - 14).setVisible(true);
    else this.flag.setVisible(false);
    this.manAt = 0;
    const big = rect.h >= 250;
    const fighting = view.stage === 'fight';
    const mine = fighting ? view.yours : [split[0] ?? 0, split[1] ?? 0, split[2] ?? 0, 0];
    mine.forEach((n, i) => this.group(at.yours[i]!, figures(n, i === 3 ? 18 : 12), view.mine, false, 'sabre', i, big));
    // Their men: the ones you know of; a road not spied shows one lookout.
    at.theirs.forEach((p, i) => {
      const n = view.theirs[i];
      const show = n === null || n === undefined ? (i < 3 ? 1 : 0) : figures(n, i === 3 ? 18 : 10);
      this.group(p, show, view.nation, true, view.nation === 'netherlands' ? 'pike' : 'musket', i + 4, big);
    });
    for (let i = this.manAt; i < this.men.length; i++) this.men[i]!.setVisible(false);
    this.paintShots(rect);
  }

  private group(c: { x: number; y: number }, n: number, nation: string, flip: boolean, pose: Pose, salt: number, big: boolean): void {
    const perRow = Math.max(4, Math.ceil(n / 2));
    const dx = big ? 13 : 10;
    const dy = big ? 12 : 9;
    const idx = Math.max(0, PEOPLE.nations.indexOf(nation));
    const size = PEOPLE.sizes.small;
    for (let i = 0; i < n; i++) {
      let im = this.men[this.manAt];
      if (!im) {
        im = this.scene.add.image(0, 0, 'bs-people-small', 0).setScrollFactor(0);
        this.men.push(im);
      }
      this.manAt++;
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const jitter = this.shot > 0 ? Math.round(Math.sin(this.time * 18 + i * 2 + salt) * 2) : 0;
      const x = Math.round(c.x + (i - row * perRow - (inRow - 1) / 2) * dx + (row % 2) * (dx / 2)) + jitter;
      const y = Math.round(c.y + row * dy);
      const kind = i === 0 && n > 3 ? PEOPLE.kinds - 1 : Math.floor(hashUnit(salt, i, 5) * (PEOPLE.kinds - 1));
      im.setTexture('bs-people-small', (idx * PEOPLE.poses.length + PEOPLE.poses.indexOf(pose)) * PEOPLE.kinds + kind);
      im.setOrigin(flip ? 1 - size.x / size.w : size.x / size.w, size.y / size.h).setFlipX(flip).setPosition(x, y).setDepth(this.depth + 0.2 + y * 0.0001).setVisible(true);
    }
  }

  private paintShots(f: Rect): void {
    const g = this.fx.clear().setVisible(true);
    if (this.shot <= 0) return;
    const at = fieldPoints(f);
    const age = SHOT_SECONDS - this.shot;
    at.barricade.forEach((b, i) => {
      for (let k = 0; k < 5; k++) {
        const x = b.x + Math.round((hashUnit(i, k, 11) - 0.5) * f.w * 0.12);
        const y = b.y - 8 + Math.round((hashUnit(i, k, 12) - 0.5) * 24 - age * 10);
        const t = age - k * 0.12;
        if (t < 0) continue;
        if (t < 0.12) g.fillStyle(0xffe066, 1).fillRect(x - 2, y - 2, 5, 5);
        else g.fillStyle(0xdfe4e8, Math.max(0, 0.7 - t * 0.55)).fillCircle(x, y, 3 + t * 7);
      }
    });
  }

  private paintGround(f: Rect, view: AssaultView): void {
    const g = this.ground.clear();
    const at = fieldPoints(f);
    const X = (k: number): number => Math.round(f.x + f.w * k);
    const Y = (k: number): number => Math.round(f.y + f.h * k);
    const box = (x: number, y: number, w: number, h: number, c: number, a = 1): void => void g.fillStyle(c, a).fillRect(x, y, w, h);
    const u = Math.max(1, Math.round(f.h / 130)); // one "big pixel" of the field
    // Grass, sand, sea.
    box(f.x, f.y, f.w, f.h, 0x5f9446);
    for (let i = 0; i < 220; i++) box(X(hashUnit(i, 1, 1)), Y(hashUnit(i, 2, 1) * 0.82), 3 * u, u, i % 2 ? 0x6aa24c : 0x55873f);
    box(f.x, at.shoreY, f.w, f.y + f.h - at.shoreY, 0xe3cd8e);
    box(f.x, Y(0.95), f.w, f.y + f.h - Y(0.95), 0x2f7fb5);
    box(f.x, Y(0.95), f.w, u, 0xf2fbff);
    // The roads: from the boats to the square.
    const road = (x0: number, y0: number, x1: number, y1: number, width: number): void => {
      const steps = 40;
      for (let i = 0; i <= steps; i++) box(Math.round(x0 + ((x1 - x0) * i) / steps - width / 2), Math.round(y0 + ((y1 - y0) * i) / steps), width, Math.ceil(Math.abs(y1 - y0) / steps) + 2, 0xc2a56e);
    };
    road(X(0.2), at.shoreY, X(0.2), Y(0.42), 24 * u);
    road(X(0.2), Y(0.42), X(0.42), Y(0.27), 20 * u);
    road(X(0.8), at.shoreY, X(0.8), Y(0.42), 24 * u);
    road(X(0.8), Y(0.42), X(0.58), Y(0.27), 20 * u);
    road(X(0.5), at.shoreY, X(0.5), Y(0.27), 34 * u);
    // The square.
    g.fillStyle(0xcdb27c, 1).fillEllipse(X(0.5), Y(0.29), f.w * 0.3, f.h * 0.2);
    // Carts on the square.
    for (const k of [0.4, 0.62]) {
      box(X(k) - 11 * u, Y(0.34), 22 * u, 7 * u, 0x6b4a2a);
      box(X(k) - 9 * u, Y(0.34) + 7 * u, 5 * u, 5 * u, 0x2a1a0c);
      box(X(k) + 4 * u, Y(0.34) + 7 * u, 5 * u, 5 * u, 0x2a1a0c);
    }
    // The boats.
    for (const k of [0.2, 0.5, 0.8]) {
      g.fillStyle(0x4f2f18, 1).fillEllipse(X(k), Y(0.95), 46 * u, 14 * u);
      g.fillStyle(0x93673c, 1).fillEllipse(X(k), Y(0.95) - u, 38 * u, 8 * u);
    }
    // Trees and bushes by the side roads (the men there are not seen in the first round).
    const bush = (x: number, y: number, r: number): void => {
      g.fillStyle(0x1f4a26, 1).fillCircle(x, y, r);
      g.fillStyle(0x2f6b34, 1).fillCircle(x - u, y - 2 * u, r * 0.65);
    };
    for (let i = 0; i < 34; i++) {
      const left = i % 2 === 0;
      const x = left ? 0.02 + hashUnit(i, 3, 2) * 0.11 : 0.87 + hashUnit(i, 3, 2) * 0.11;
      bush(X(x), Y(0.12 + hashUnit(i, 4, 2) * 0.68), Math.round((5 + hashUnit(i, 5, 2) * 6) * u));
    }
    for (let i = 0; i < 8; i++) bush(X((i % 2 ? 0.31 : 0.66) + hashUnit(i, 6, 3) * 0.05), Y(0.62 + hashUnit(i, 7, 3) * 0.22), 6 * u);
    // Houses.
    const hut = (x: number, y: number, w: number, h: number): void => {
      box(x - w / 2, y, w, h, 0xc89a62);
      box(x - 3 * u, y + h - 8 * u, 6 * u, 8 * u, 0x3b2a18);
      g.fillStyle(0xb8963c, 1).fillTriangle(x - w / 2 - 4 * u, y + u, x + w / 2 + 4 * u, y + u, x, y - h * 0.75);
      box(x - w / 2 - 4 * u, y, w + 8 * u, 3 * u, 0x8f7230);
    };
    for (const [kx, ky] of [[0.2, 0.12], [0.31, 0.07], [0.69, 0.07], [0.81, 0.13], [0.16, 0.28], [0.85, 0.28]] as const) hut(X(kx), Y(ky), 30 * u, 14 * u);
    // The strong house.
    const h = at.house;
    if (view.kind === 'garrison') {
      box(h.x - 30 * u, h.y - 6 * u, 60 * u, 24 * u, 0xb9bcc0);
      box(h.x - 8 * u, h.y - 26 * u, 16 * u, 22 * u, 0xa4a8ae);
      g.fillStyle(0x7a3a2a, 1).fillTriangle(h.x - 10 * u, h.y - 26 * u, h.x + 10 * u, h.y - 26 * u, h.x, h.y - 36 * u);
      box(h.x - 34 * u, h.y - 8 * u, 68 * u, 3 * u, 0x7a3a2a);
      box(h.x - u, h.y - 22 * u, 2 * u, 9 * u, 0x2a2a2e);
      box(h.x - 3 * u, h.y - 20 * u, 6 * u, 2 * u, 0x2a2a2e);
      box(h.x - 5 * u, h.y + 6 * u, 10 * u, 12 * u, 0x3b2a18);
    } else if (view.kind === 'stockade') hut(h.x, h.y - 2 * u, 58 * u, 22 * u);
    else hut(h.x, h.y, 40 * u, 17 * u);
    // The flag staff.
    box(at.flag.x, at.flag.y - 30 * u, 2 * u, 32 * u, 0xdddddd);
    // The palisade with the gate (not at a hamlet).
    if (view.kind !== 'hamlet') {
      const stake = (x: number, y: number): void => {
        box(x, y - 12 * u, 4 * u, 16 * u, 0x6b4a2a);
        box(x, y - 12 * u, 2 * u, 16 * u, 0x8a6238);
        box(x + u, y - 14 * u, 2 * u, 2 * u, 0x4f361e);
      };
      for (let x = X(0.11); x < X(0.89); x += 5 * u) {
        const k = (x - f.x) / f.w;
        if (Math.abs(k - 0.5) < 0.055 || Math.abs(k - 0.2) < 0.045 || Math.abs(k - 0.8) < 0.045) continue;
        stake(x, at.fenceY);
      }
      const gx = X(0.5);
      for (const side of [-1, 1]) box(gx + side * Math.round(f.w * 0.058) - 3 * u, at.fenceY - 18 * u, 7 * u, 22 * u, 0x4f361e);
      if (!view.gateOpen) box(gx - Math.round(f.w * 0.05), at.fenceY - 11 * u, Math.round(f.w * 0.1), 13 * u, 0x5a3c22);
    }
    // The barricades of the side roads (and of the gate road at a hamlet): logs and barrels.
    at.barricade.forEach((b, i) => {
      if (i === 1 && view.kind !== 'hamlet') return;
      box(b.x - 20 * u, b.y - 4 * u, 40 * u, 4 * u, 0x6b4a2a);
      box(b.x - 20 * u, b.y + u, 40 * u, 4 * u, 0x4f361e);
      for (const d of [-22, -4, 16]) {
        box(b.x + d * u, b.y - 7 * u, 8 * u, 11 * u, 0x8a6238);
        box(b.x + d * u, b.y - 3 * u, 8 * u, u, 0x3b2a18);
      }
    });
    // Fire where fire pots are carried (from the first round on).
    view.means.forEach((m, i) => {
      if (m !== 'fire' || view.round <= 1) return;
      const b = at.barricade[i]!;
      for (let k = 0; k < 6; k++) {
        const x = b.x - 18 * u + k * 7 * u;
        g.fillStyle(0xff8a2a, 1).fillTriangle(x, b.y, x + 6 * u, b.y, x + 3 * u, b.y - (10 + (k % 3) * 4) * u);
        g.fillStyle(0xffe066, 1).fillTriangle(x + u, b.y, x + 5 * u, b.y, x + 3 * u, b.y - 6 * u);
      }
    });
    if (view.night) box(f.x, f.y, f.w, f.h, 0x0a1438, 0.45);
  }
}
