// VB-1c: the village of the accepted sketch on the screen: the ground picture, the things that stand on it (tools/make_village_field.py),
// the little men of the boarding between them, and the smoke, fire and flashes over all. What the men do is view/assaultFight.ts.
import Phaser from 'phaser';
import { assetUrl } from '../assets';
import artJson from '../data/boardingArt.json';
import fieldJson from '../data/villageField.json';
import { AssaultFight, BARS, GATE_GUN, gunPlace } from '../view/assaultFight';
import type { FightSound, Fx, P } from '../view/assaultFight';
import type { AssaultView } from '../view/assaultView';
import { fieldCamera } from '../view/assaultView';
import type { FieldShot } from '../view/assaultView';
import type { Rect } from '../view/boardingLayout';
import { barred, scenery } from '../view/villageScenery';
import { CloseLook } from './CloseLook';

/** What the field must know of the village. */
export type FieldScene = Pick<AssaultView, 'villageId' | 'kind' | 'night' | 'mine' | 'nation' | 'land' | 'fireAt' | 'smoke' | 'field' | 'torches' | 'grape' | 'gun'> & { gunBeach?: boolean };

const PEOPLE = artJson.people;
const FRAMES = fieldJson.frames as unknown as Record<string, [number, number, number, number]>;
const NIGHT = 0x5a6cb0;
/** VB-2c: where the bonfires stand, and which way the smoke goes on the picture. */
const BONFIRES: readonly P[] = [{ x: 92, y: 210 }, { x: 372, y: 212 }, { x: 548, y: 210 }];
const DRIFT = { village: [0, -1], beach: [0, 0.6], left: [-1.4, -0.2], right: [1.4, -0.2] } as const;
const PAN_SPEED = 150; // the camera, field pixels a second

/** Loads the pictures of the village battlefield (once, with the game's other pictures). */
export function loadVillageField(scene: Phaser.Scene): void {
  for (const k of Object.keys(fieldJson.kinds)) scene.load.image(`vf-ground-${k}`, assetUrl(`assets/village/ground-${k}.png`));
  scene.load.image('vf-things', assetUrl('assets/village/things.png'));
}

export class AssaultField {
  readonly fight = new AssaultFight();
  /** MOB-3b: two fingers over the field. The screens of a battle switch it on. */
  readonly close: CloseLook;
  closer = false;
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly shade: Phaser.GameObjects.Graphics; // the shadows of the trees
  private readonly low: Phaser.GameObjects.Graphics; // lamp light on the ground
  private readonly high: Phaser.GameObjects.Graphics; // fire, smoke, flashes
  private ground: Phaser.GameObjects.Image | null = null;
  private things: Phaser.GameObjects.Image[] = [];
  private bars: Phaser.GameObjects.Image[] = [];
  private flag: Phaser.GameObjects.Image | null = null;
  private mill: Phaser.GameObjects.Image | null = null;
  private guns: Phaser.GameObjects.Image[] = []; // VB-2d: theirs at the gate, yours
  private readonly men: Phaser.GameObjects.Image[] = [];
  private patches: P[] = []; // VB-2c: the rows of the field before the gate
  private smoked = 0;
  private drift: readonly [number, number] = [0, -1];
  private lights: P[] = []; // VB-2c: who carries a torch
  private built = '';
  private cam: { y: number; scale: number } | null = null;
  private at: P = { x: 0, y: 0 };
  private scale = 1;

  constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.close = new CloseLook(scene, 3);
    this.root = scene.add.container(0, 0).setDepth(depth).setScrollFactor(0).setVisible(false);
    this.shade = new Phaser.GameObjects.Graphics(scene).setDepth(-1400);
    this.low = new Phaser.GameObjects.Graphics(scene).setDepth(-1000).setBlendMode(Phaser.BlendModes.ADD);
    this.high = new Phaser.GameObjects.Graphics(scene).setDepth(5000);
    this.root.add([this.shade, this.low, this.high]);
  }

  hide(): void {
    this.root.setVisible(false);
    this.cam = null;
    this.built = '';
    this.closer = false;
    this.close.update(null);
  }

  /** From a place of the sketch to the screen. */
  toScreen(p: P): P {
    return { x: Math.round(this.at.x + p.x * this.scale), y: Math.round(this.at.y + p.y * this.scale) };
  }

  private image(frame: string, x: number, y: number, base: number, tint: number): Phaser.GameObjects.Image {
    const im = new Phaser.GameObjects.Image(this.scene, x, y, 'vf-things', frame).setOrigin(0, 0).setDepth(base).setTint(tint);
    this.root.add(im);
    return im;
  }

  private build(view: FieldScene): void {
    const sheet = this.scene.textures.get('vf-things');
    if (!sheet.has('gate')) for (const [n, [x, y, w, h]] of Object.entries(FRAMES)) sheet.add(n, 0, x, y, w, h);
    for (const im of [...this.things, ...this.bars, ...this.guns, this.flag, this.mill, this.ground]) im?.destroy();
    this.things = [];
    this.bars = [];
    this.mill = null;
    const tint = view.night ? NIGHT : 0xffffff;
    this.ground = new Phaser.GameObjects.Image(this.scene, -fieldJson.ox, -fieldJson.oy, `vf-ground-${view.kind}`).setOrigin(0, 0).setDepth(-2000).setTint(tint);
    this.root.add(this.ground);
    this.patches = [];
    this.shade.clear().fillStyle(0x121e10, 0.33);
    for (const { name, x, y, base, shadow } of scenery(view.kind, view.land, view.villageId)) {
      if (shadow) this.shade.fillEllipse(x + FRAMES[name]![2] / 2 + 3, base - 1, FRAMES[name]![2] * 0.9, 9);
      const lit = view.night && FRAMES[`${name}-lit`] ? `${name}-lit` : name;
      const cane = name.startsWith('cane');
      if (cane && base > 200) this.patches.push({ x: x + 48, y: base });
      const im = this.image(lit, x, y, base, cane && view.field === 'burnt' ? 0x4a3c34 : tint);
      this.things.push(im);
      if (name === 'mill0') this.mill = im;
    }
    const mid = view.kind === 'hamlet' ? this.image('barricade-mid', 292, 161, 188, tint) : this.image('gate', 272, 120, 186.5, tint);
    this.bars = [this.image('barricade', 96, 161, 188, tint), mid, this.image('barricade', 492, 161, 188, tint)];
    const bars = barred(view.land);
    this.bars.forEach((im, i) => im.setVisible(bars[i]!));
    this.flag = this.image('flag-locals', 316, 72, 124, tint);
    this.guns = [this.image('gun', 0, 0, 0, tint).setVisible(false), this.image('gun', 0, 0, 0, tint).setVisible(false)];
  }

  draw(rect: Rect, view: FieldScene, shot: FieldShot, flag: string, seconds: number): void {
    const key = `${view.villageId}|${view.kind}|${view.night}|${view.field === 'burnt'}`;
    if (key !== this.built) {
      this.built = key;
      this.build(view);
    }
    this.root.setVisible(true);
    const want = fieldCamera(rect, shot);
    if (!this.cam || this.cam.scale !== want.scale) this.cam = want;
    else {
      const d = want.y - this.cam.y;
      this.cam = { scale: want.scale, y: Math.abs(d) <= PAN_SPEED * seconds ? want.y : this.cam.y + Math.sign(d) * PAN_SPEED * seconds };
    }
    this.close.update(this.closer ? rect : null);
    const look = this.close.look;
    this.scale = this.cam.scale * look.zoom;
    this.at = { x: Math.round(rect.x + look.x + (rect.w / 2 - 320 * this.cam.scale) * look.zoom), y: Math.round(rect.y + look.y - this.cam.y * this.scale) };
    this.root.setPosition(this.at.x, this.at.y).setScale(this.scale);
    const f = this.fight;
    f.update(seconds);
    // What has burnt or broken; the flag; the mill turns.
    this.bars.forEach((im, i) => {
      const gate = i === 1 && view.kind !== 'hamlet';
      const mid = i === 1 ? '-mid' : '';
      im.setFrame(gate ? (f.broken[1] ? 'gate-open' : 'gate') : `barricade${mid}${f.broken[i] ? '-burnt' : ''}`);
    });
    this.flag?.setFrame(FRAMES[`flag-${flag}`] ? `flag-${flag}` : 'flag-locals');
    this.mill?.setFrame(`mill${Math.floor(f.time * 3) % 4}`);
    this.drawMen(view);
    [view.grape ? GATE_GUN : null, view.gun >= 0 ? gunPlace(view.gun, !!view.gunBeach) : null].forEach((p, i) => {
      const im = this.guns[i]!;
      im.setVisible(p !== null);
      if (p) im.setPosition(p.x - 15, p.y - 18).setDepth(p.y);
    });
    if (view.smoke) this.drift = DRIFT[view.smoke];
    this.drawLight(view);
    this.high.clear();
    f.burning.forEach((b, i) => b !== null && this.fire(BARS[i]!.x, BARS[i]!.y + (i === 1 && view.kind !== 'hamlet' ? 2 : 1), b, i === 1 ? 1.2 : 0.9));
    if (view.field === 'burning') this.burnField(seconds);
    if (view.night && view.fireAt >= 0) this.bonfire(BONFIRES[view.fireAt]!);
    for (const p of this.lights) {
      const x = Math.round(p.x) + 5;
      const y = Math.round(p.y) - 20;
      this.high.fillStyle(0x6b4322, 1).fillRect(x, y + 3, 1, 6);
      this.high.fillStyle(0xff8a22, 1).fillRect(x - 1, y - 1, 3, 4).fillStyle(0xffe36a, 1).fillRect(x, y - (Math.floor(this.fight.time * 9 + p.x) % 2), 1, 3);
    }
    for (const e of f.fx) this.effect(e);
    this.root.sort('depth');
  }

  /** VB-2c: the rows burn, and the wind (as the village lies) carries the smoke. */
  private burnField(seconds: number): void {
    const f = this.fight;
    this.patches.forEach((p, i) => {
      if (i % 2 === 0) for (const dx of [-26, 14]) this.fire(p.x + dx, p.y - 4, 2 + i * 0.13 + f.time, 0.8);
    });
    this.smoked += seconds;
    if (this.smoked < 0.16 || this.patches.length === 0) return;
    this.smoked = 0;
    const k = Math.floor(f.time * 6.1);
    const p = this.patches[k % this.patches.length]!;
    const far = 30 + ((k * 37) % 120);
    const [dx, dy] = this.drift;
    f.fx.push({ type: 'puff', x: p.x + ((k * 23) % 60) - 30 + dx * far, y: p.y - 24 + dy * far, age: 0, life: 2.4, r: 9 + (k % 4), dark: k % 3 === 0 });
  }

  /** VB-2c: a heap of logs and its flames; its light lies on the road. */
  private bonfire(p: P): void {
    const g = this.high;
    g.fillStyle(0x140d0a, 1).fillRect(p.x - 13, p.y - 5, 26, 7);
    g.fillStyle(0x8a5a30, 1).fillRect(p.x - 12, p.y - 4, 24, 2).fillRect(p.x - 9, p.y - 1, 18, 2);
    this.fire(p.x, p.y - 3, 5 + this.fight.time, 1);
  }

  /** The sounds asked for since the last frame; `pan` -1..1. */
  takeSounds(): { key: FightSound; pan: number; loud: number }[] {
    const out = this.fight.sounds.map((s) => ({ key: s.key, pan: Math.max(-0.7, Math.min(0.7, (s.x - 320) / 300)), loud: s.loud }));
    this.fight.sounds = [];
    return out;
  }

  private drawMen(view: FieldScene): void {
    const f = this.fight;
    const size = PEOPLE.sizes.small;
    f.men.forEach((m, i) => {
      let im = this.men[i];
      if (!im) {
        im = new Phaser.GameObjects.Image(this.scene, 0, 0, 'bs-people-small', 0);
        this.men.push(im);
        this.root.add(im);
      }
      const p = f.drawn(m);
      const nation = Math.max(0, PEOPLE.nations.indexOf(m.side === 'a' ? view.mine : view.nation));
      const flip = m.side === 'd';
      im.setTexture('bs-people-small', (nation * PEOPLE.poses.length + PEOPLE.poses.indexOf(p.pose)) * PEOPLE.kinds + m.kind);
      im.setOrigin(flip ? 1 - size.x / size.w : size.x / size.w, size.y / size.h).setFlipX(flip).setPosition(Math.round(p.x), Math.round(p.y));
      im.setDepth(m.pose === 'lie' ? m.y - 6 : m.y).setTint(view.night ? 0x93a0d6 : 0xffffff).setVisible(true);
    });
    this.lights = view.night && view.torches ? f.men.filter((m, i) => m.side === 'a' && m.pose !== 'lie' && i % 3 === 0).map((m) => f.drawn(m)) : [];
    for (let i = f.men.length; i < this.men.length; i++) this.men[i]!.setVisible(false);
  }

  private drawLight(view: FieldScene): void {
    const g = this.low.clear();
    if (!view.night) return;
    const flicker = 1 + 0.06 * Math.sin(this.fight.time * 9);
    const glow = (x: number, y: number, r: number): void => {
      for (let k = 0; k < 4; k++) g.fillStyle(0xffa040, 0.1).fillEllipse(x, y, r * 2 * (1 - k * 0.2) * flicker, r * 1.4 * (1 - k * 0.2) * flicker);
    };
    if (view.fireAt >= 0) glow(BONFIRES[view.fireAt]!.x, BONFIRES[view.fireAt]!.y, 74);
    for (const p of this.lights) glow(p.x, p.y - 4, 20);
    for (const [x, y, r] of [[121, 152, 34], [517, 152, 34], [285, 136, 22], [355, 136, 22], [320, 118, 30], [215, 78, 14], [447, 76, 14], [504, 120, 14], [283, 90, 18]] as const) {
      for (let k = 0; k < 4; k++) g.fillStyle(0xffa040, 0.1).fillEllipse(x, y, r * 2 * (1 - k * 0.2) * flicker, r * 1.4 * (1 - k * 0.2) * flicker);
    }
  }

  // --- the effects of the sketch, drawn by code ---

  private effect(e: Fx): void {
    const g = this.high;
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    if (e.type === 'puff') return this.smoke(e);
    if (e.type === 'flash') {
      g.fillStyle(0xff9a2e, 1).fillCircle(x, y, e.r - 1);
      g.fillStyle(0xffd65a, 1).fillRect(x - e.r - 1, y, 2 * e.r + 3, 1).fillRect(x, y - e.r - 1, 1, 2 * e.r + 3);
      g.fillStyle(0xfffbe0, 1).fillRect(x - 1, y - 1, 3, 3);
    } else if (e.type === 'boom') {
      const r = (8 + e.age * 44) * e.r;
      g.fillStyle(0xff9a2e, 1).fillCircle(x, y, r);
      g.fillStyle(0xffe27a, 1).fillCircle(x, y, r * 0.6);
      g.lineStyle(1, 0xffd65a, 1);
      for (let i = 0; i < 8; i++) g.lineBetween(x + Math.cos(i * 0.785) * r * 0.9, y + Math.sin(i * 0.785) * r * 0.9, x + Math.cos(i * 0.785) * r * 1.6, y + Math.sin(i * 0.785) * r * 1.6);
    } else if (e.type === 'spark') {
      g.fillStyle(0xffffff, 1).fillRect(x - e.r, y, 2 * e.r + 1, 1).fillRect(x, y - e.r, 1, 2 * e.r + 1);
    } else if (e.type === 'chip') {
      g.fillStyle(e.age < 0.25 ? 0xe0a35c : 0x8a5a2e, 1).fillRect(Math.round(e.x + e.r * e.age), Math.round(e.y - 46 * e.age + 130 * e.age * e.age), 2, 2);
    } else {
      const p = AssaultFight.potAt(e);
      g.fillStyle(0x0b0f14, 1).fillCircle(Math.round(p.x), Math.round(p.y), 3);
      g.fillStyle(e.age % 0.12 < 0.06 ? 0xffe27a : 0xff7a2e, 1).fillRect(Math.round(p.x), Math.round(p.y) - 5, 2, 2);
    }
  }

  private smoke(e: Fx): void {
    const g = this.high;
    const k = e.age / e.life;
    const alpha = 0.85 * Math.pow(1 - k, 0.8);
    const q = e.r * (1 + e.age * 0.45);
    const x = Math.round(e.x + e.age * 9);
    const y = Math.round(e.y - e.age * 6);
    const lumps = [[-1.1, 0.25, 0.8], [0, 0, 1.15], [1.2, 0.2, 0.9], [0.4, -0.7, 0.8]] as const;
    g.fillStyle(e.dark ? 0x4a4442 : 0xb4b8bc, alpha * 0.7);
    for (const [a, b, c] of lumps) g.fillEllipse(x + a * q, y + b * q + q * 0.22, 2 * c * q, 2 * c * q);
    g.fillStyle(e.dark ? 0x7c7470 : 0xf4f4f0, alpha * 0.7);
    for (const [a, b, c] of lumps) g.fillEllipse(x + a * q, y + b * q - q * 0.1, 1.7 * c * q, 1.6 * c * q);
  }

  private fire(x: number, y: number, age: number, size: number): void {
    const g = this.high;
    const n = Math.floor(age * 10);
    const grown = Math.min(1, age / 0.6);
    [[-18, 9], [-11, 14], [-4, 18], [3, 23], [10, 16], [17, 10]].forEach(([dx, high], j) => {
      const h = high! * size * grown * (1 + 0.28 * Math.sin(n * 1.7 + j * 2.1));
      const lean = Math.sin(n * 1.3 + j) * 2.5;
      for (const [c, f] of [[0xd8391c, 1], [0xff8a22, 0.72], [0xffe36a, 0.4]] as const) {
        const w = 4.2 * f + 0.6;
        g.fillStyle(c, 1).fillTriangle(x + dx! - w, y, x + dx! + w, y, x + dx! + lean * f, y - h * f);
      }
    });
  }
}
