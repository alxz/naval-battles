import Phaser from 'phaser';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  colour: number;
}
interface Ring {
  x: number;
  y: number;
  age: number;
  life: number;
  maxM: number;
}

/**
 * LS-7b (your test 19 Dec): the magic of the Flying Dutchman. A ball that strikes her throws green neon sparks and a small flash;
 * when she goes down a big neon burst (rings and a fountain of sparks) rises where she was. Drawn additive, in world metres.
 */
export class NeonFx {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly sparks: Spark[] = [];
  private readonly rings: Ring[] = [];

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(6).setBlendMode(Phaser.BlendModes.ADD);
  }

  active(): number {
    return this.sparks.length + this.rings.length;
  }

  hit(x: number, y: number): void {
    this.rings.push({ x, y, age: 0, life: 0.35, maxM: 9 });
    this.fountain(x, y, 14, 14, 0.5);
  }

  burst(x: number, y: number): void {
    for (let i = 0; i < 4; i++) this.rings.push({ x, y, age: -i * 0.18, life: 1.4, maxM: 40 + i * 14 });
    this.fountain(x, y, 90, 34, 1.6);
  }

  private fountain(x: number, y: number, n: number, speed: number, life: number): void {
    const colours = [0x2cff9a, 0x59ffc4, 0xb6ffe8, 0x7dff5a];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: life * (0.5 + Math.random() * 0.5), colour: colours[i % colours.length]! });
    }
  }

  update(dt: number, s: number): void {
    const g = this.g.clear();
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
      const k = 1 - p.age / p.life;
      g.fillStyle(p.colour, 0.9 * k);
      const r = Math.max(1, Math.round((1 + 1.5 * k) * Math.min(2, s)));
      g.fillRect(Math.round(p.x * s) - r / 2, Math.round(p.y * s) - r / 2, r, r);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]!;
      r.age += dt;
      if (r.age >= r.life) {
        this.rings.splice(i, 1);
        continue;
      }
      if (r.age < 0) continue;
      const k = r.age / r.life;
      g.lineStyle(3, 0x59ffc4, 0.8 * (1 - k));
      g.strokeCircle(r.x * s, r.y * s, r.maxM * s * k);
      g.fillStyle(0x2cff9a, 0.25 * (1 - k) * (1 - k));
      g.fillCircle(r.x * s, r.y * s, r.maxM * s * k * 0.8);
    }
  }
}
