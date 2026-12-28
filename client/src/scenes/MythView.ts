import Phaser from 'phaser';
import { furled, strikeIn } from '../sim/elmo';
import { SHIP_CLASSES } from '../sim/data';
import { SIRENS, lureOf, songAt } from '../sim/sirens';
import type { ShipState, SimEvent, World } from '../sim/types';
import { routeOf } from '../sim/autopilot';

/** Seconds a bolt stays on the screen. */
const BOLT_S = 0.55;
const FONT = { fontFamily: '"Press Start 2P", monospace', fontSize: '20px', color: '#ffd23f', stroke: '#160b04', strokeThickness: 5 };

/**
 * FUN-2: the sirens and St Elmo's fire on the screen, drawn by code each frame over the veil of the night.
 *   sirens   two figures on their rocks, rings of the song, notes that fly out; red dots: where the helmsman steers under the song
 *   fire     a blue flame on each lit masthead; with one light the seconds until the lightning stand over your own ship
 *   bolt     a flash down to the sea beside the ship, or into her
 * The rules are in sim/sirens.ts and sim/elmo.ts.
 */
export class MythView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly count: Phaser.GameObjects.Text;
  private readonly bolts: { x: number; y: number; age: number; hit: boolean }[] = [];
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(46.5);
    this.count = scene.add.text(0, 0, '', FONT).setOrigin(0.5, 1).setDepth(47).setVisible(false);
  }

  /** Every object it draws with (for the cameras that must know them). */
  parts(): Phaser.GameObjects.GameObject[] {
    return [this.g, this.count];
  }

  /** The events of a step: where lightning strikes. */
  note(e: SimEvent): void {
    if (e.type !== 'lightning' || e.hit === 'gone') return;
    const hit = e.hit !== 'sea';
    this.bolts.push({ x: e.x + (hit ? 0 : 46), y: e.y + (hit ? 0 : 26), age: 0, hit });
  }

  update(world: World, s: number, dt: number, view: { x: number; y: number; half: number }, me: ShipState | undefined, seen: (i: number) => boolean, turnRad: number): void {
    this.clock += dt;
    const g = this.g.clear();
    this.count.setVisible(false);
    const near = (x: number, y: number, r: number): boolean => Math.abs(x - view.x) < view.half + r && Math.abs(y - view.y) < view.half + r;
    // "up" on the screen, as a direction of the world (the sea may turn under the ship)
    const up = { x: -Math.sin(turnRad), y: -Math.cos(turnRad) };
    const now = world.sirens?.now;
    if (now && near(now.x, now.y, SIRENS.songM)) this.sirens(g, world, now, s, me, up);
    world.ships.forEach((ship, i) => {
      const fire = world.elmo?.fires.find((f) => f.shipId === ship.id);
      if (!fire || !seen(i) || !near(ship.x, ship.y, 60)) return;
      const len = SHIP_CLASSES[ship.shipClass]?.length ?? 40;
      const c = Math.cos(ship.headingRad);
      const sn = Math.sin(ship.headingRad);
      const tops = fire.lights === 2 ? [0.2, -0.2] : [0.03];
      const high = len * 0.3; // how far a masthead stands over the deck on the picture
      for (const f of tops) this.flame(g, (ship.x + c * len * f + up.x * high) * s, (ship.y + sn * len * f + up.y * high) * s, Math.max(1, s), up, f);
      const left = strikeIn(world, ship.id);
      if (ship !== me || left === null) return;
      this.count.setText(String(left)).setColor(furled(ship) ? '#8ff0a0' : left <= 10 ? '#ff6a50' : '#ffd23f').setRotation(-turnRad);
      const over = high * s + 34;
      this.count.setPosition(ship.x * s + up.x * over, ship.y * s + up.y * over).setVisible(true);
    });
    this.lightning(g, s, dt, view, up);
  }

  private flame(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, up: { x: number; y: number }, seed: number): void {
    const flick = 0.8 + 0.2 * Math.sin(this.clock * 11 + seed * 40);
    for (const [r, a] of [[24, 0.12], [15, 0.2], [8.5, 0.34]] as const) {
      g.fillStyle(0x6a78ff, a * flick);
      g.fillCircle(x, y, r * k);
    }
    const h = (11 + 3.5 * flick) * k;
    const side = { x: -up.y, y: up.x };
    for (const [w, f, c] of [[4, 1, 0x8c9aff], [2, 0.66, 0xf4f8ff]] as const) {
      g.fillStyle(c, 1);
      g.fillTriangle(x - side.x * w * k - up.x * 2 * k, y - side.y * w * k - up.y * 2 * k, x + side.x * w * k - up.x * 2 * k, y + side.y * w * k - up.y * 2 * k, x + up.x * h * f, y + up.y * h * f);
    }
  }

  private sirens(g: Phaser.GameObjects.Graphics, world: World, at: { x: number; y: number; findX: number; findY: number }, s: number, me: ShipState | undefined, up: { x: number; y: number }): void {
    const k = Math.max(1, s);
    const x = at.x * s;
    const y = at.y * s;
    const inSong = me ? songAt(world, me) : null;
    // the edge of the song, and its rings going out
    g.lineStyle(1.5, 0x9cc4ff, 0.28);
    g.strokeCircle(x, y, SIRENS.songM * s);
    for (let i = 0; i < 5; i++) {
      const t = (this.clock * 0.11 + i / 5) % 1;
      g.lineStyle(Math.max(1, 1.6 * k), 0x9cc4ff, 0.6 * (1 - t));
      g.strokeCircle(x, y, (18 + (SIRENS.songM - 18) * t) * s);
    }
    // notes that swim to the ship, or out to the sea
    const out = Math.atan2((inSong && me ? me.y : at.findY) - at.y, (inSong && me ? me.x : at.findX) - at.x);
    const far = inSong && me ? Math.max(60, Math.hypot(me.x - at.x, me.y - at.y)) : 190;
    const side = { x: -up.y, y: up.x };
    for (let i = 0; i < 7; i++) {
      const t = (this.clock * 0.13 + i / 7) % 1;
      const a = out + Math.sin(i * 2.4) * 0.42;
      const nx = x + Math.cos(a) * (22 + far * t) * s + up.x * Math.sin(this.clock * 2.4 + i) * 5 * k;
      const ny = y + Math.sin(a) * (22 + far * t) * s + up.y * Math.sin(this.clock * 2.4 + i) * 5 * k;
      this.noteSign(g, nx, ny, 1.25 * k, up, side, Math.min(1, 3 * (1 - t)));
    }
    // the way the helmsman takes
    if (inSong && me && routeOf(world, me.id) && lureOf(world, me) !== null) {
      const d = Math.hypot(at.x - me.x, at.y - me.y);
      g.fillStyle(0xff5a46, 0.95);
      for (let m = 40; m < d - 20; m += 16) g.fillRect((me.x + ((at.x - me.x) * m) / d) * s - 1.5 * k, (me.y + ((at.y - me.y) * m) / d) * s - 1.5 * k, 3 * k, 3 * k);
    }
    // two rocks, two singers (upright on the screen)
    const wide = Math.max(1.5, s * 1.5);
    this.singer(g, x - side.x * 9 * wide, y - side.y * 9 * wide, wide, up, side, 1);
    this.singer(g, x + side.x * 10 * wide - up.x * 7 * wide, y + side.y * 10 * wide - up.y * 7 * wide, wide, up, side, -1);
  }

  /** One siren: a rock, a green tail over it, long red hair, an arm that calls. (right, up) in small units. */
  private singer(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, up: { x: number; y: number }, side: { x: number; y: number }, way: 1 | -1): void {
    const P = (r: number, u: number): [number, number] => [x + (side.x * r * way + up.x * u) * k, y + (side.y * r * way + up.y * u) * k];
    const tri = (c: number, a: [number, number], b: [number, number], d: [number, number]): void => {
      g.fillStyle(c, 1);
      g.fillTriangle(...P(...a), ...P(...b), ...P(...d));
    };
    const dot = (c: number, r: number, u: number, size: number): void => {
      g.fillStyle(c, 1);
      g.fillCircle(...P(r, u), size * k);
    };
    const sway = Math.sin(this.clock * 1.6 + way) * 0.6;
    g.fillStyle(0xbfe0ee, 0.4 + 0.15 * Math.sin(this.clock * 2 + way));
    g.fillCircle(...P(0, -2.4), 8 * k);
    dot(0x2c3540, -2.5, -1.6, 5);
    dot(0x3a4652, 2.4, -1.4, 5.2);
    dot(0x566674, 0.4, 0.2, 3.6);
    // the tail
    dot(0x1f7a68, 2, 1.6, 2.2);
    dot(0x2a9a80, 4.4, 1.2, 1.8);
    dot(0x35b796, 6.4, 1.8, 1.4);
    tri(0x4fd8b0, [6.6, 1.8], [10 + sway, 5.4], [10.4 + sway, 1.4]);
    // hair behind, body, head, arm
    dot(0x8f3a20, -1.4, 6.6, 2.5);
    tri(0x8f3a20, [-3.8, 6.6], [-1, 7], [-3.4 + sway * 0.5, 0.6]);
    dot(0xf0c4a0, 0, 3.6, 1.8);
    dot(0xf0c4a0, 0.2, 7.4, 1.9);
    dot(0xb24c28, -0.7, 8.7, 1.7);
    g.lineStyle(1.2 * k, 0xf0c4a0, 1);
    g.lineBetween(...P(1, 4.6), ...P(4.2, 7 + sway * 1.6));
    g.fillStyle(0x7a1f20, 1);
    g.fillCircle(...P(1.1, 6.9), (0.45 + 0.25 * Math.abs(Math.sin(this.clock * 3 + way))) * k);
  }

  private noteSign(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, up: { x: number; y: number }, side: { x: number; y: number }, alpha: number): void {
    const head = 2.6 * k;
    const stem = { x: x + side.x * 2.2 * k, y: y + side.y * 2.2 * k };
    g.fillStyle(0xf2d878, alpha);
    g.fillCircle(x, y, head);
    g.lineStyle(1.4 * k, 0xf2d878, alpha);
    g.lineBetween(stem.x, stem.y, stem.x + up.x * 9 * k, stem.y + up.y * 9 * k);
    g.lineBetween(stem.x + up.x * 9 * k, stem.y + up.y * 9 * k, stem.x + up.x * 6 * k + side.x * 3.6 * k, stem.y + up.y * 6 * k + side.y * 3.6 * k);
  }

  private lightning(g: Phaser.GameObjects.Graphics, s: number, dt: number, view: { x: number; y: number; half: number }, up: { x: number; y: number }): void {
    const k = Math.max(1, s);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]!;
      b.age += dt;
      if (b.age > BOLT_S) {
        this.bolts.splice(i, 1);
        continue;
      }
      if (Math.abs(b.x - view.x) > view.half || Math.abs(b.y - view.y) > view.half) continue;
      const v = b.age < 0.12 || (b.age > 0.18 && b.age < 0.34) ? 1 : 0.45 * (1 - b.age / BOLT_S);
      g.fillStyle(0xe8f0ff, 0.3 * v);
      g.fillRect((view.x - view.half) * s, (view.y - view.half) * s, view.half * 2 * s, view.half * 2 * s);
      const side = { x: -up.y, y: up.x };
      const zig = [0, -7, 9, -5, 11, 2, 14, 6];
      const pts = zig.map((z, n) => ({ x: b.x * s + (up.x * n * 34 + side.x * z * 1.6) * k, y: b.y * s + (up.y * n * 34 + side.y * z * 1.6) * k }));
      for (const [w, c, a] of [[9, 0x8ca0ff, 0.35], [3.4, 0xfffbd0, 1]] as const) {
        g.lineStyle(w * k, c, a * v);
        g.beginPath();
        pts.forEach((q, n) => (n === 0 ? g.moveTo(q.x, q.y) : g.lineTo(q.x, q.y)));
        g.strokePath();
      }
      if (!b.hit) {
        g.lineStyle(2 * k, 0xffffff, 0.9 * v);
        g.strokeCircle(b.x * s, b.y * s, (8 + 60 * b.age) * k);
      }
    }
  }
}
