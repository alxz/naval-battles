import { STEPS_PER_SECOND } from '../sim/time';
import Phaser from 'phaser';
import { LEGENDS } from '../sim/legends';
import { NEVER } from '../sim/hydra';
import type { Hydra, HydraHead, SimEvent, World } from '../sim/types';
import { arcHeight, facing, neckPoints } from '../view/hydraShape';
import { drawDragonHead } from './hydraHead';

interface Burst {
  x: number;
  y: number;
  age: number;
  kind: 'steam' | 'fire' | 'blood' | 'hoard';
}
const LIFE: Record<Burst['kind'], number> = { steam: 1.4, fire: 0.9, blood: 1.2, hoard: 14 };
const OLD = { edge: 0x123a30, skin: 0x1f6a4e, light: 0x3a9a6c, belly: 0xc9c06a };
const YOUNG = { edge: 0x2c5a30, skin: 0x5a9a54, light: 0x8cc878, belly: 0xe4dc96 };
const COUNT = { fontFamily: '"Press Start 2P", monospace', fontSize: '12px', color: '#ffd9c0', stroke: '#160b04', strokeThickness: 4 };

type Dir = { x: number; y: number };

/**
 * HYD-1: the hydra, drawn by code each frame. "Up" is up on the screen, whatever way the sea lies.
 *   while the sea boils   dark patches with bubbles where the heads will come up
 *   a head                a neck of rings out of a foam circle, a dragon head with both eyes on you, turned a little to the nearest ship (scenes/hydraHead.ts); green bars over it: round shots it still takes
 *   a cut neck            a stump with the seconds until it grows again (a young head is lighter); a neck cut for good is gone
 *   the fire              a ball in an arc, and a red ring on the water where it is going to fall: sail out of it
 *   the end               gold on the water
 * The rules are in sim/hydra.ts.
 */
export class HydraView {
  private readonly low: Phaser.GameObjects.Graphics; // under the ships
  private readonly sea: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly counts: Phaser.GameObjects.Text[];
  private readonly bursts: Burst[] = [];
  private readonly tall: number[] = []; // how far each neck is out of the water, 0..1
  private readonly hurt: number[] = []; // seconds of the white flash after a hit
  private clock = 0;
  private id = 0;

  constructor(scene: Phaser.Scene) {
    this.low = scene.add.graphics().setDepth(1.3);
    this.sea = scene.add.graphics().setDepth(43.2);
    this.glow = scene.add.graphics().setDepth(46.4); // fire shines through the night
    this.counts = Array.from({ length: LEGENDS.hydra.heads }, () => scene.add.text(0, 0, '', COUNT).setOrigin(0.5, 1).setDepth(47).setVisible(false));
  }

  /** What happened in a step. */
  note(e: SimEvent): void {
    if (e.type === 'hydraFire') this.bursts.push({ x: e.x, y: e.y, age: 0, kind: e.shipId === undefined ? 'steam' : 'fire' });
    else if (e.type === 'hydraGone' && e.slain) this.bursts.push({ x: e.x, y: e.y, age: 0, kind: 'hoard' });
    else if (e.type === 'hydraHit') this.hurt[e.head] = 0.18;
  }

  update(world: World, s: number, dt: number, view: { x: number; y: number; half: number }, turnRad: number): void {
    this.clock += dt;
    const g = this.sea.clear();
    const low = this.low.clear();
    const glow = this.glow.clear();
    for (const t of this.counts) t.setVisible(false);
    const up: Dir = { x: -Math.sin(turnRad), y: -Math.cos(turnRad) };
    const side: Dir = { x: -up.y, y: up.x };
    this.drawBursts(g, low, glow, s, dt, up, side);
    const h = world.legends?.hydra;
    if (!h || Math.abs(h.x - view.x) > view.half + 200 || Math.abs(h.y - view.y) > view.half + 200) return;
    if (h.id !== this.id) {
      this.id = h.id;
      this.tall.length = 0;
      this.hurt.length = 0;
    }
    const risen = world.tick >= h.activeTick;
    const k = s;
    if (!risen) {
      this.boil(low, h, k, (h.activeTick - world.tick) / STEPS_PER_SECOND);
      return;
    }
    // her body, deep under the ring
    low.fillStyle(0x0c2c2c, 0.32 + 0.05 * Math.sin(this.clock));
    low.fillEllipse(h.x * k, h.y * k, 130 * k, 100 * k);
    // the heads, the farthest up the screen first
    const order = h.heads.map((q, i) => ({ q, i })).sort((a, b) => b.q.x * up.x + b.q.y * up.y - (a.q.x * up.x + a.q.y * up.y));
    for (const { q, i } of order) this.head(g, glow, world, h, q, i, k, dt, up, side, turnRad);
    for (const f of h.spits) this.spit(glow, f, world.tick, k, up);
  }

  private boil(g: Phaser.GameObjects.Graphics, h: Hydra, k: number, left: number): void {
    const strong = 1 - Math.min(1, left / LEGENDS.hydra.warnSeconds) * 0.6;
    h.heads.forEach((q, i) => {
      g.fillStyle(0x0d2f45, 0.65 * strong);
      g.fillEllipse(q.x * k, q.y * k, 44 * strong * k, 26 * strong * k);
      for (let n = 0; n < 9; n++) {
        const t = (this.clock * (0.5 + (n % 4) * 0.17) + n * 0.37 + i * 0.21) % 1;
        const a = n * 2.4 + i;
        g.lineStyle(Math.max(1, 1.2 * k), 0xe6f8ff, 0.9 * (1 - t));
        g.strokeCircle((q.x + Math.cos(a) * 15 * strong * (0.3 + (n % 3) * 0.33)) * k, (q.y + Math.sin(a) * 9 * strong * (0.3 + (n % 3) * 0.33)) * k, (1 + 2.6 * t) * k);
      }
    });
  }

  private head(g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics, world: World, h: Hydra, q: HydraHead, i: number, k: number, dt: number, up: Dir, side: Dir, turnRad: number): void {
    const cut = q.growTick !== undefined;
    const dead = q.growTick === NEVER;
    const goal = dead ? 0 : cut ? 0.45 : 1;
    const was = this.tall[i] ?? 0;
    const tall = was + Math.max(-dt * 1.6, Math.min(dt * 1.1, goal - was));
    this.tall[i] = tall;
    const flash = (this.hurt[i] = Math.max(0, (this.hurt[i] ?? 0) - dt)) > 0;
    const at = (r: number, u: number): [number, number] => [(q.x + side.x * r + up.x * u) * k, (q.y + side.y * r + up.y * u) * k];
    // foam round the neck
    g.fillStyle(0x0d2f45, 0.75);
    g.fillEllipse(q.x * k, q.y * k, 26 * k, 17 * k);
    g.lineStyle(Math.max(1, 1.6 * k), 0xdff4fb, 0.75 + 0.2 * Math.sin(this.clock * 3 + i));
    g.strokeEllipse(q.x * k, q.y * k, 28 * k, 18 * k);
    if (tall < 0.03) return;
    const prey = world.ships.filter((x) => !x.sunk).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0];
    const way = prey ? facing(q, prey, side) : 1;
    const c = (q.cuts ?? 0) > 0 && !cut ? YOUNG : OLD;
    const pts = neckPoints(tall, this.clock + i * 1.7, way);
    const rings: [number, number, (n: number) => number][] = [[flash ? 0xffffff : c.edge, 1.5, () => 0], [flash ? 0xffffff : c.skin, 0, () => 0], [c.light, -2.6, () => -1.2 * way]];
    for (const [colour, more, shift] of rings) {
      g.fillStyle(colour, 1);
      pts.forEach((p, n) => g.fillCircle(...at(p.r + shift(n), p.u), Math.max(0.6, (p.w + more) * k)));
    }
    // rings and belly plates
    pts.forEach((p, n) => {
      if (n % 2 === 0 || n === 0) return;
      g.fillStyle(c.belly, 0.9);
      g.fillCircle(...at(p.r + way * (p.w - 1.4), p.u), Math.max(0.5, 1.1 * k));
      g.lineStyle(Math.max(1, 0.9 * k), c.edge, 0.7);
      g.lineBetween(...at(p.r - p.w * 0.9, p.u - 0.6), ...at(p.r + p.w * 0.6, p.u + 0.4));
    });
    const top = pts[pts.length - 1]!;
    if (cut) {
      g.fillStyle(0x7a1c1c, 1);
      g.fillEllipse(...at(top.r, top.u + 1), 11 * k, 6 * k);
      g.fillStyle(0xd84a3a, 1);
      g.fillEllipse(...at(top.r, top.u + 1.4), 7 * k, 3.4 * k);
      const text = this.counts[i];
      if (text && !dead) text.setText(String(Math.max(0, Math.ceil((q.growTick! - world.tick) / STEPS_PER_SECOND)))).setRotation(-turnRad).setPosition(...at(top.r, top.u + 9)).setVisible(true);
      return;
    }
    const spitting = h.spits.some((f) => world.tick - f.fromTick < 18 && Math.hypot(f.fromX - q.x, f.fromY - q.y) < 8);
    drawDragonHead(g, glow, at, top.r, top.u, way, spitting, flash ? { ...c, skin: 0xffffff, light: 0xffffff } : c, k);
    // the blows it still takes
    const blows = Math.ceil(q.hp / LEGENDS.hydra.ammoDamage.round);
    for (let n = 0; n < blows; n++) {
      const r = top.r + (n - (blows - 1) / 2) * 10;
      glow.lineStyle(4 * Math.max(1, k), 0x160b04, 1);
      glow.lineBetween(...at(r - 4.6, top.u + 27), ...at(r + 4.6, top.u + 27));
      glow.lineStyle(2 * Math.max(1, k), 0x7ee06a, 1);
      glow.lineBetween(...at(r - 3.8, top.u + 27), ...at(r + 3.8, top.u + 27));
    }
  }

  private spit(g: Phaser.GameObjects.Graphics, f: Hydra['spits'][number], tick: number, k: number, up: Dir): void {
    const t = Math.max(0, Math.min(1, (tick - f.fromTick) / Math.max(1, f.landTick - f.fromTick)));
    // where it is going to fall
    g.fillStyle(0xff4a2a, 0.05 + 0.07 * t);
    g.fillCircle(f.x * k, f.y * k, (30 - 15 * t) * k);
    g.lineStyle(Math.max(1.4, 1.6 * k), 0xff6a3a, 0.9);
    g.strokeCircle(f.x * k, f.y * k, (30 - 15 * t) * k);
    for (let i = 6; i >= 0; i--) {
      const q = t - i * 0.028;
      if (q < 0) continue;
      const z = arcHeight(q);
      const x = f.fromX + (f.x - f.fromX) * q + up.x * z;
      const y = f.fromY + (f.y - f.fromY) * q + up.y * z;
      g.fillStyle(i > 4 ? 0xc23a1c : i > 2 ? 0xef7a26 : i > 0 ? 0xffb83a : 0xfff3b0, i > 4 ? 0.55 : 0.95);
      g.fillCircle(x * k, y * k, (6.4 - i * 0.6) * k);
    }
  }

  private drawBursts(g: Phaser.GameObjects.Graphics, low: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics, s: number, dt: number, up: Dir, side: Dir): void {
    for (let n = this.bursts.length - 1; n >= 0; n--) {
      const b = this.bursts[n]!;
      b.age += dt;
      const t = b.age / LIFE[b.kind];
      if (t >= 1) {
        this.bursts.splice(n, 1);
        continue;
      }
      const at = (r: number, u: number): [number, number] => [(b.x + side.x * r + up.x * u) * s, (b.y + side.y * r + up.y * u) * s];
      if (b.kind === 'steam') {
        g.lineStyle(Math.max(1, 1.5 * s), 0xe6f8ff, 0.8 * (1 - t));
        g.strokeCircle(b.x * s, b.y * s, (6 + 16 * t) * s);
        for (let i = 0; i < 6; i++) {
          g.fillStyle(0xe8eef0, 0.5 * (1 - t));
          g.fillCircle(...at(Math.cos(i * 2.1) * 9, 4 + 26 * t + (i % 3) * 5), (4 + 6 * t) * s);
        }
      } else if (b.kind === 'fire') {
        for (let i = 0; i < 9; i++) {
          glow.fillStyle(i % 3 === 0 ? 0xfff0a0 : i % 3 === 1 ? 0xffa030 : 0xd8441c, 0.9 * (1 - t));
          glow.fillCircle(...at(Math.cos(i * 0.7) * (4 + 20 * t), Math.sin(i * 0.7) * (3 + 14 * t) + 6 * t), (6 - 4 * t) * s);
        }
      } else if (b.kind === 'hoard') {
        const a = Math.min(1, (1 - t) * 4);
        low.lineStyle(Math.max(1, 1.6 * s), 0xdff4fb, 0.8 * a);
        low.strokeEllipse(b.x * s, b.y * s, 74 * s, 46 * s);
        low.fillStyle(0x0d2f45, 0.6 * a);
        low.fillEllipse(b.x * s, b.y * s, 68 * s, 42 * s);
        for (let i = 0; i < 11; i++) {
          const [x, y] = at(Math.cos(i * 2.4) * (6 + i * 2.2), Math.sin(i * 2.4) * (4 + i * 1.3) + Math.sin(this.clock * 2 + i) * 1.2);
          low.fillStyle(0x7a4a10, a);
          low.fillCircle(x, y + 1 * s, 3.8 * s);
          low.fillStyle(0xf2c23a, a);
          low.fillCircle(x, y, 3.2 * s);
          low.fillStyle(0xfff3b0, a);
          low.fillCircle(x - 0.9 * s, y - 0.9 * s, 1.1 * s);
        }
      }
    }
  }
}
