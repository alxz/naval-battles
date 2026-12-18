import Phaser from 'phaser';
import { cellDepth } from '../sim/weather';
import { lightNow } from '../sim/daylight';
import type { WeatherCell, World } from '../sim/types';

/** A small hash 0..1 (fixed points of rain and snow inside a cell). */
function h01(a: number, b: number): number {
  return (Math.imul((a * 73856093) ^ (b * 19349663), 0x9e3779b1) >>> 0) / 4294967296;
}

/**
 * LS-3 (D110): the weather on the screen. Each cell near the view: a darker patch of sea, rain streaks slanting down the wind
 * (snow: white flakes drifting), at night a lightning flash now and then in a squall; a waterspout: a turning column of
 * grey rings with spray at its foot. Drawn by code each frame (only what is near the view). The rules are in sim/weather.ts.
 */
export class WeatherView {
  private readonly g: Phaser.GameObjects.Graphics;
  private clock = 0;
  private flashUntil = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(44); // above the ships, under the night's veil (45)
  }

  update(world: World, s: number, dt: number, view: { x: number; y: number; half: number }): void {
    this.clock += dt;
    const g = this.g.clear();
    const w = world.weather;
    if (!w) return;
    const k = Math.max(1, s);
    const fall = world.wind.fromRad + Math.PI; // rain slants down the wind
    for (const c of w.cells) {
      if (Math.abs(c.x - view.x) > view.half + c.radiusM || Math.abs(c.y - view.y) > view.half + c.radiusM) continue;
      this.patch(g, c, s);
      if (c.kind === 'snow') this.snow(g, c, s, k, view, fall);
      else this.rain(g, c, s, k, view, fall);
      if (c.kind === 'squall' && lightNow(world) < 0.6 && h01(Math.floor(this.clock * 2), c.id) < 0.03) this.flashUntil = this.clock + 0.12;
    }
    if (this.clock < this.flashUntil) {
      g.fillStyle(0xe8f0ff, 0.25);
      g.fillRect((view.x - view.half) * s, (view.y - view.half) * s, view.half * 2 * s, view.half * 2 * s);
    }
    for (const sp of w.spouts) {
      if (Math.abs(sp.x - view.x) > view.half + 100 || Math.abs(sp.y - view.y) > view.half + 100) continue;
      const x = sp.x * s;
      const y = sp.y * s;
      const r = sp.radiusM * s;
      for (let i = 0; i < 5; i++) {
        const a = this.clock * (3 + i) + i * 1.3;
        g.lineStyle(2 * k, 0xc8d4dc, 0.5 - i * 0.07);
        g.beginPath();
        g.arc(x, y, r * (0.35 + i * 0.16), a, a + 4, false);
        g.strokePath();
      }
      g.fillStyle(0x9aa8b2, 0.8);
      g.fillCircle(x, y, r * 0.22);
      for (let i = 0; i < 14; i++) {
        const a = this.clock * 2.5 + i * 0.45;
        const d = r * (0.9 + 0.5 * ((this.clock * 0.8 + i * 0.13) % 1));
        g.fillStyle(0xffffff, 0.6);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.2 * k);
      }
    }
  }

  /** A darker patch of sea under the cell (three rings, darkest in the core). */
  private patch(g: Phaser.GameObjects.Graphics, c: WeatherCell, s: number): void {
    const base = c.kind === 'snow' ? 0xdfe8f0 : 0x1a2a38;
    const a = c.kind === 'snow' ? 0.07 : c.kind === 'squall' ? 0.13 : 0.08;
    for (const f of [1, 0.85, 0.7]) {
      g.fillStyle(base, a);
      g.fillCircle(c.x * s, c.y * s, c.radiusM * f * s);
    }
  }

  private rain(g: Phaser.GameObjects.Graphics, c: WeatherCell, s: number, k: number, view: { x: number; y: number; half: number }, fall: number): void {
    const n = Math.round((c.kind === 'squall' ? 260 : 150) * c.strength);
    const len = (c.kind === 'squall' ? 14 : 9) * k;
    const dx = Math.cos(fall) * 0.45 + 0.2;
    const dy = 1;
    const norm = Math.hypot(dx, dy);
    g.lineStyle(1, 0xcfe0ee, c.kind === 'squall' ? 0.55 : 0.4);
    for (let i = 0; i < n; i++) {
      const a = h01(i, c.id) * Math.PI * 2;
      const r = Math.sqrt(h01(c.id, i)) * c.radiusM;
      let x = c.x + Math.cos(a) * r;
      let y = c.y + Math.sin(a) * r;
      const t = (this.clock * (1.6 + h01(i, 7)) + h01(i, 3)) % 1; // each streak falls and starts again
      x += (dx / norm) * t * 30;
      y += (dy / norm) * t * 30;
      if (Math.abs(x - view.x) > view.half || Math.abs(y - view.y) > view.half) continue;
      if (cellDepth(c, x, y) <= 0) continue;
      g.lineBetween(x * s, y * s, x * s + (dx / norm) * len, y * s + (dy / norm) * len);
    }
  }

  private snow(g: Phaser.GameObjects.Graphics, c: WeatherCell, s: number, k: number, view: { x: number; y: number; half: number }, fall: number): void {
    const n = Math.round(220 * c.strength);
    g.fillStyle(0xffffff, 0.85);
    for (let i = 0; i < n; i++) {
      const a = h01(i, c.id + 11) * Math.PI * 2;
      const r = Math.sqrt(h01(c.id + 11, i)) * c.radiusM;
      const t = this.clock * 0.25 + h01(i, 5) * 10;
      const x = c.x + Math.cos(a) * r + Math.cos(fall) * ((t * 9) % 40) + Math.sin(t * 2 + i) * 3;
      const y = c.y + Math.sin(a) * r + Math.sin(fall) * ((t * 9) % 40) + ((t * 6) % 30);
      if (Math.abs(x - view.x) > view.half || Math.abs(y - view.y) > view.half) continue;
      g.fillRect(x * s, y * s, 1.5 * k, 1.5 * k);
    }
  }
}
