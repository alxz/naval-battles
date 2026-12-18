import Phaser from 'phaser';
import { LEGENDS } from '../sim/legends';
import type { ShipState, World } from '../sim/types';

/**
 * LS-5 (D110): the light legends on the screen, drawn by code each frame and only what is near the view.
 *   whirlpool  turning rings of foam round a dark core (a faint pre-ring while it is only a warning)
 *   Dutchman   a pale green frigate with torn sails and a glow that breathes; seen only inside her `seeM` (the arena sees all)
 *   kraken     a boiling ring of bubbles, a dark body, tentacles of segments that sway; a cut arm sinks as a stump
 * The rules are in sim/legends.ts.
 */
export class LegendView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(43);
    this.glow = scene.add.graphics().setDepth(46); // over the night's veil (45): her light is her own
  }

  update(world: World, s: number, dt: number, view: { x: number; y: number; half: number }, viewer: ShipState | undefined, seeAll: boolean): void {
    this.clock += dt;
    const g = this.g.clear();
    const glow = this.glow.clear();
    const lg = world.legends;
    if (!lg) return;
    const inView = (x: number, y: number, r: number): boolean => Math.abs(x - view.x) <= view.half + r && Math.abs(y - view.y) <= view.half + r;
    const k = Math.max(1, s);
    for (const w of lg.whirlpools) {
      if (!inView(w.x, w.y, LEGENDS.whirlpool.pullRadiusM)) continue;
      this.whirlpool(g, w.x * s, w.y * s, LEGENDS.whirlpool.pullRadiusM * s, world.tick >= w.activeTick ? 1 : 0.35, k);
    }
    const gh = lg.ghost;
    if (gh && inView(gh.x, gh.y, 200) && (seeAll || (viewer && Math.hypot(viewer.x - gh.x, viewer.y - gh.y) <= LEGENDS.ghost.seeM))) this.ghost(g, glow, gh.x * s, gh.y * s, gh.headingRad, s, k, gh.kind === 'cursed' ? 0x7dff9a : 0x9fe8ff, gh.hull / gh.hullMax);
    const kr = lg.kraken;
    if (kr && inView(kr.x, kr.y, LEGENDS.kraken.reachM + 100)) this.kraken(g, kr, world.tick, s, k);
  }

  private whirlpool(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, power: number, k: number): void {
    g.fillStyle(0x0b2a3a, 0.35 * power);
    g.fillCircle(x, y, r * 0.55);
    g.fillStyle(0x03121c, 0.7 * power);
    g.fillCircle(x, y, r * 0.2);
    for (let i = 0; i < 6; i++) {
      const rr = r * (0.2 + i * 0.13);
      const a = this.clock * (1.4 - i * 0.12) + i * 1.1;
      g.lineStyle(Math.max(1, k * (1.4 - i * 0.12)), 0xdff4f7, (0.75 - i * 0.1) * power);
      g.beginPath();
      g.arc(x, y, rr, a, a + 3.6, false);
      g.strokePath();
      g.beginPath();
      g.arc(x, y, rr, a + Math.PI, a + Math.PI + 1.6, false);
      g.strokePath();
    }
  }

  private poly(g: Phaser.GameObjects.Graphics, ox: number, oy: number, ang: number, pts: number[][]): void {
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    g.beginPath();
    pts.forEach((p, i) => {
      const px = ox + p[0]! * c - p[1]! * sn;
      const py = oy + p[0]! * sn + p[1]! * c;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.closePath();
    g.fillPath();
  }

  private ghost(g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, s: number, k: number, tint: number, health: number): void {
    const u = s * 1.35; // the Dutchman is a big frigate, about 80 m long (a little more than a real one: she must be seen)
    const pulse = 0.7 + 0.3 * Math.sin(this.clock * 2.2);
    for (let i = 4; i >= 1; i--) {
      glow.fillStyle(tint, 0.085 * pulse * (5 - i) * 0.6);
      glow.fillEllipse(x, y, 60 * u + i * 30 * u, 24 * u + i * 24 * u);
    }
    // wake of mist, no foam: she leaves no wake
    g.fillStyle(0xcdeed8, 0.18);
    for (let i = 0; i < 5; i++) g.fillCircle(x - Math.cos(ang) * (34 + i * 12) * u + Math.sin(this.clock + i) * 3 * u, y - Math.sin(ang) * (34 + i * 12) * u, (7 + i * 2.5) * u);
    // hull
    g.fillStyle(0x6f8a80, 0.96 * (0.6 + 0.4 * health));
    this.poly(g, x, y, ang, [[-30 * u, -8 * u], [20 * u, -9 * u], [32 * u, 0], [20 * u, 9 * u], [-30 * u, 8 * u], [-33 * u, 4 * u], [-33 * u, -4 * u]]);
    g.fillStyle(0x8fa89c, 0.9);
    this.poly(g, x, y, ang, [[-24 * u, -5 * u], [16 * u, -6 * u], [16 * u, 6 * u], [-24 * u, 5 * u]]);
    // three masts, torn sails
    for (const mx of [-14, 2, 16]) {
      g.fillStyle(0xf2fff6, 0.92);
      const sway = Math.sin(this.clock * 1.3 + mx) * 1.5 * u;
      this.poly(g, x, y, ang, [[(mx - 1) * u, -13 * u], [(mx + 4) * u, -12 * u + sway], [(mx + 3) * u, -4 * u], [(mx + 5) * u, 0], [(mx + 3) * u, 4 * u], [(mx + 4) * u, 12 * u - sway], [(mx - 1) * u, 13 * u]]);
      g.fillStyle(0x3a4a44, 0.9);
      this.poly(g, x, y, ang, [[(mx - 1) * u, -1 * u], [(mx + 1) * u, -1 * u], [(mx + 1) * u, 1 * u], [(mx - 1) * u, 1 * u]]);
    }
    // the lights: green on the mastheads and at the stern, flickering
    for (const [lx, ly] of [[-14, 0], [2, 0], [16, 0], [-30, 0]] as const) {
      const fl = 0.55 + 0.45 * Math.sin(this.clock * 7 + lx * 3);
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      glow.fillStyle(tint, 0.9 * fl);
      glow.fillCircle(x + lx * u * c - ly * u * sn, y + lx * u * sn + ly * u * c, Math.max(1.5, 2.2 * k));
    }
  }

  private kraken(g: Phaser.GameObjects.Graphics, kr: import('../sim/types').Kraken, tick: number, s: number, k: number): void {
    const x = kr.x * s;
    const y = kr.y * s;
    const rising = tick >= kr.activeTick;
    // the boil: bubbles and rings, before and after it rises
    for (let i = 0; i < 9; i++) {
      const a = this.clock * 0.7 + i * 0.7;
      const rr = (60 + ((this.clock * 14 + i * 17) % 60)) * s;
      g.lineStyle(Math.max(1, k), 0xe8fbff, 0.5 - 0.5 * ((rr / s - 60) / 60));
      g.beginPath();
      g.arc(x, y, rr, a, a + 0.9, false);
      g.strokePath();
    }
    if (!rising) return;
    g.fillStyle(0x2b1c3d, 0.95);
    g.fillEllipse(x, y, 70 * s, 54 * s);
    g.fillStyle(0x4a3166, 1);
    g.fillEllipse(x, y - 3 * s, 46 * s, 32 * s);
    g.fillStyle(0xf2e8a0, 1);
    g.fillCircle(x - 9 * s, y - 6 * s, Math.max(2, 4 * s));
    g.fillCircle(x + 9 * s, y - 6 * s, Math.max(2, 4 * s));
    g.fillStyle(0x1a0f26, 1);
    g.fillCircle(x - 9 * s, y - 6 * s, Math.max(1, 1.8 * s));
    g.fillCircle(x + 9 * s, y - 6 * s, Math.max(1, 1.8 * s));
    for (const [i, t] of kr.tentacles.entries()) {
      const tx = t.x * s;
      const ty = t.y * s;
      const segs = 9;
      const sw = (t.cut ? 0.2 : 1) * 6 * s;
      for (let j = 0; j <= segs; j++) {
        const f = j / segs;
        const wob = Math.sin(this.clock * 2.4 + i + j * 0.7) * 7 * s * Math.sin(f * Math.PI);
        const nx = -(ty - y);
        const ny = tx - x;
        const nl = Math.hypot(nx, ny) || 1;
        const px = x + (tx - x) * f + (nx / nl) * wob;
        const py = y + (ty - y) * f + (ny / nl) * wob;
        const rad = Math.max(1.4, (t.cut ? 0.4 : 1) * (5.2 - 3.4 * f) * s);
        g.fillStyle(t.cut ? 0x3a2750 : j % 2 === 0 ? 0x5a3d7a : 0x6a4a8a, t.cut ? 0.55 : 1);
        g.fillCircle(px, py, rad);
        if (!t.cut && j > 1 && j < segs && j % 3 === 0) {
          g.fillStyle(0xd9b6f0, 0.8);
          g.fillCircle(px + 1, py - 1, Math.max(1, rad * 0.3));
        }
      }
      if (!t.cut) {
        g.fillStyle(t.holds !== undefined ? 0xff5050 : 0x7a5aa0, 1);
        g.fillCircle(tx, ty, Math.max(2, 4 * s));
      }
      void sw;
    }
  }
}
