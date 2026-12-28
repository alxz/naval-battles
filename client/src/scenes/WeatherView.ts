import { worldSeconds } from '../sim/time';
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
  private readonly floes_: { x: number; y: number; size: number; age: number; rot: number }[] = []; // LS-5b
  private readonly floeLast = new Map<number, number>();
  private floeClock = 0;
  private floeSeq = 0;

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
    }
    this.lightning(g, world, s, k, view);
    this.floes(g, world, dt, s, k, view); // LS-5b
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

  /**
   * HC-5b (your wish 21 Dec): lightning in the heart of a squall or a hard rain: every cell flashes now and then (a slot of 7 s, a flash in about
   * half of them: a bolt at the cell's centre when it is on the screen, and the whole screen lights up as a double flash, the stronger the
   * nearer the watcher is). Drawn from the world time (no random numbers), so it is the same on every screen.
   */
  private lightning(g: Phaser.GameObjects.Graphics, world: World, s: number, k: number, view: { x: number; y: number; half: number }): void {
    const w = world.weather;
    if (!w) return;
    const t = worldSeconds(world);
    const day = lightNow(world) >= 0.6;
    let screen = 0;
    for (const c of w.cells) {
      if (!(c.kind === 'squall' || (c.kind === 'rain' && c.strength >= 0.75))) continue;
      const reach = c.radiusM + 800;
      const d = Math.hypot(c.x - view.x, c.y - view.y);
      if (d > reach) continue;
      const slot = Math.floor((t + c.id * 3) / 7);
      const h = h01(slot, c.id + 11);
      if (h >= 0.55) continue; // no flash in this slot
      const dt0 = ((t + c.id * 3) % 7) - h * 8; // seconds since the flash began (the start somewhere in the first 4.4 s of the slot)
      if (dt0 < 0 || dt0 > 0.5) continue;
      const v = dt0 < 0.1 ? 1 : dt0 < 0.18 ? 0.15 : dt0 < 0.3 ? 0.8 : Math.max(0, 0.8 * (1 - (dt0 - 0.3) / 0.2));
      const near = 1 - d / reach;
      screen = Math.max(screen, v * (0.12 + 0.5 * near) * (day ? 0.6 : 1));
      if (Math.abs(c.x - view.x) < view.half && Math.abs(c.y - view.y) < view.half) {
        // the bolt: a jagged line down from the cloud to the sea at the heart of the cell
        let x = c.x;
        let y = c.y - 220;
        g.lineStyle(2.2 * k, 0xf4f8ff, v);
        g.beginPath();
        g.moveTo(x * s, y * s);
        for (let i = 1; i <= 8; i++) {
          x = c.x + (h01(slot * 9 + i, c.id) - 0.5) * 60;
          y = c.y - 220 + i * 27.5;
          g.lineTo(x * s, y * s);
        }
        g.strokePath();
      }
    }
    if (screen > 0.01) {
      g.fillStyle(0xe8f0ff, Math.min(0.6, screen));
      g.fillRect((view.x - view.half) * s, (view.y - view.half) * s, view.half * 2 * s, view.half * 2 * s);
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

  /**
   * LS-5b (your test 18 Dec: "more snow"): the flakes fill the whole view (not the whole cell as before, which left a few
   * flakes on a screen), thick in the middle of the cell and thin at its edge; big and small flakes fall at different speeds.
   */
  private snow(g: Phaser.GameObjects.Graphics, c: WeatherCell, s: number, k: number, view: { x: number; y: number; half: number }, fall: number): void {
    const n = Math.round(Math.min(2600, (view.half * view.half * 4) / 300) * c.strength);
    const span = view.half * 2;
    const wrap = (v: number): number => ((v % span) + span) % span - view.half;
    for (const big of [false, true]) {
      g.fillStyle(0xffffff, big ? 0.95 : 0.8);
      for (let i = 0; i < n; i++) {
        if ((h01(i, 21) > 0.8) !== big) continue;
        const sp = 0.6 + h01(i, 9) * 0.9;
        const bx = (h01(i, c.id + 3) * 2 - 1) * view.half + Math.cos(fall) * this.clock * 14 * sp + Math.sin(this.clock * 1.3 + i) * 3;
        const by = (h01(c.id + 3, i) * 2 - 1) * view.half + this.clock * 22 * sp;
        const x = view.x + wrap(bx - view.x + view.half);
        const y = view.y + wrap(by - view.y + view.half);
        const d = cellDepth(c, x, y);
        if (d <= 0 || h01(i, 17) > d * 1.15) continue;
        const size = (big ? 2.6 : 1.6) * k;
        g.fillRect(Math.round(x * s), Math.round(y * s), size, size);
      }
    }
  }

  /**
   * LS-5b: ice floes. Round every ship in a snow cell small white floes lie on the water; a moving ship breaks and leaves them behind,
   * a trail that melts away in 14 s. Pure decoration (the slowing and the cold guns are in sim/weather.ts).
   */
  private floes(g: Phaser.GameObjects.Graphics, world: World, dt: number, s: number, k: number, view: { x: number; y: number; half: number }): void {
    const w = world.weather;
    const snowCells = (w?.cells ?? []).filter((c) => c.kind === 'snow');
    if (snowCells.length > 0) {
      this.floeClock += Math.min(dt, 0.25); // a page that woke after a long pause must not spawn a flood of floes
      for (const ship of world.ships) {
        if (ship.sunk || Math.abs(ship.x - view.x) > view.half || Math.abs(ship.y - view.y) > view.half) continue;
        let depth = 0;
        for (const c of snowCells) depth = Math.max(depth, cellDepth(c, ship.x, ship.y));
        if (depth < 0.15) continue;
        const every = 0.12 / depth;
        while (this.floeClock - (this.floeLast.get(ship.id) ?? 0) > every) {
          this.floeLast.set(ship.id, (this.floeLast.get(ship.id) ?? this.floeClock) + every);
          const moving = Math.abs(ship.speed) > 0.5;
          const back = moving ? 14 + h01(this.floeSeq, 3) * 26 : 0;
          const side = (h01(this.floeSeq, 5) * 2 - 1) * (moving ? 12 : 28);
          const fx = ship.x - Math.cos(ship.headingRad) * back - Math.sin(ship.headingRad) * side;
          const fy = ship.y - Math.sin(ship.headingRad) * back + Math.cos(ship.headingRad) * side;
          if (this.floes_.length < 400) this.floes_.push({ x: fx, y: fy, size: 2 + h01(this.floeSeq, 7) * 5, age: 0, rot: h01(this.floeSeq, 9) * 3 });
          this.floeSeq++;
        }
      }
    }
    for (let i = this.floes_.length - 1; i >= 0; i--) {
      const f = this.floes_[i]!;
      f.age += dt;
      if (f.age > 14) {
        this.floes_.splice(i, 1);
        continue;
      }
      if (Math.abs(f.x - view.x) > view.half || Math.abs(f.y - view.y) > view.half) continue;
      const a = Math.min(1, (14 - f.age) / 5);
      g.fillStyle(0xb8d0e0, 0.7 * a);
      g.fillEllipse(f.x * s, f.y * s, (f.size + 1.5) * 1.5 * s, (f.size + 1.5) * s, 12);
      g.fillStyle(0xf2f9fd, 0.95 * a);
      g.fillEllipse(f.x * s, f.y * s, f.size * 1.5 * s, f.size * s, 10);
    }
    void k;
  }
}
