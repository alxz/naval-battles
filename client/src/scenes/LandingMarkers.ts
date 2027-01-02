import Phaser from 'phaser';
import viewJson from '../data/view.json';
import { arcDegOf, maxRangeM } from '../sim/aim';
import { GUNS } from '../sim/data';
import { gunsOn, landingSpread, predictLanding, reloadLeft, sideAngleRad } from '../sim/guns';
import { turnAbout } from '../view/chaserAim';
import { STEP_SECONDS } from '../sim/time';
import type { RakeEnd, ShipParams, ShipState, Side } from '../sim/types';
import { rakeCones } from '../view/rakeView';

const ELLIPSE_POINTS = 32;

/**
 * Where each broadside would land now (plan 4.4): a small cross at the aim point and an
 * ellipse around it for the random error. Along the line of fire the ellipse shows the
 * elevation error (long or short); across it the direction error (ahead or behind).
 * At 1 sigma (view.json `landingEllipseSigmas`) about two balls of three stay inside
 * it in each direction. Yellow = loaded, grey = reloading. It includes your own speed.
 */
export class LandingMarkers {
  private readonly g: Phaser.GameObjects.Graphics;
  /** Ghost crosses: where a broadside was aimed when it was fired. They fade while the balls fly. */
  /** GN-1b: red crosses where a click was refused. */
  private readonly refusals: { x: number; y: number; age: number; life: number }[] = [];
  /** GN-2: the aim shown while SHIFT is held (PC) or for 5 s after a tap (touch). */
  private aim: { from?: { x: number; y: number }; x: number; y: number; side: Side | null; ok: boolean; settle: number; alongM: number; acrossM: number; dirRad: number; fall?: { x: number; y: number }; rake?: { headingRad: number; end: RakeEnd | null } } | null = null;
  private readonly ghosts: { x: number; y: number; age: number; life: number }[] = [];
  /** HC-1: the course set by a click: a dashed line ahead along it, and a ring where you clicked (fades). */
  private course: { x: number; y: number; headingRad: number } | null = null;
  private courseMark: { x: number; y: number; age: number } | null = null;
  /** HC-3: the route from the chart: a faint dashed line along the way the helmsman takes (metres, the ship first). */
  private route: { x: number; y: number }[] = [];
  private mateTarget: { x: number; y: number; r: number } | null = null; // CR-5a
  private mateTurn = 0;

  constructor(scene: Phaser.Scene) {
    // Depth 1.2: after the range rings, before the ships, with no text in between
    // (see the note about Text after Graphics in RangeRings.ts).
    this.g = scene.add.graphics().setDepth(1.2);
  }

  /** How many ghost crosses are alive now (for the log). */
  ghostCount(): number {
    return this.ghosts.length;
  }

  /** HC-1: the ship's course by a click (null: none). */
  setCourse(c: { x: number; y: number; headingRad: number } | null): void {
    this.course = c;
  }

  /** CR-5a: what the companion fires at by his order or at his side (null: nothing). */
  setMateTarget(at: { x: number; y: number; r: number } | null): void {
    this.mateTarget = at;
  }

  /** HC-3: the way along the chart route (empty: none). */
  setRoute(line: readonly { x: number; y: number }[]): void {
    this.route = line.map((p) => ({ x: p.x, y: p.y }));
  }

  /** HC-3: forget the ring of an old course (a route from the chart took its place). */
  clearCourseMark(): void {
    this.courseMark = null;
  }

  /** HC-1: a ring where the click set the course. */
  markCourse(x: number, y: number): void {
    this.courseMark = { x, y, age: 0 };
  }

  addRefusal(x: number, y: number, seconds: number): void {
    this.refusals.push({ x, y, age: 0, life: seconds });
  }

  setAim(a: { from?: { x: number; y: number }; x: number; y: number; side: Side | null; ok: boolean; settle: number; alongM: number; acrossM: number; dirRad: number; fall?: { x: number; y: number }; rake?: { headingRad: number; end: RakeEnd | null } } | null): void {
    this.aim = a;
  }

  /** Leave a ghost cross at (x, y) metres for `seconds` (the flight time plus a moment). */
  addGhost(x: number, y: number, seconds: number): void {
    this.ghosts.push({ x, y, age: 0, life: seconds });
  }

  update(ship: ShipState, params: ShipParams, s: number, windStrength: number, dt: number, bowTrainDeg = 0, chasersShown: readonly Side[] = ['bow', 'stern'], broadsidesShown = true, aimed = false): void {
    const g = this.g;
    g.clear();
    if (this.mateTarget) {
      // CR-5a: four green arcs that turn slowly round her target (green: the colour of her name), so that he sees whom she is sent against
      const m = this.mateTarget;
      this.mateTurn = (this.mateTurn + dt * 0.6) % (2 * Math.PI);
      for (const [width, colour] of [[5, 0x06121f], [2, 0x7dff8a]] as const) {
        g.lineStyle(width, colour, 0.9); // (a dark edge: green is lost on a green shore)
        for (let k = 0; k < 4; k++) {
          const a = this.mateTurn + (k * Math.PI) / 2;
          g.beginPath();
          g.arc(m.x * s, m.y * s, Math.max(10, m.r * s), a, a + 0.9);
          g.strokePath();
        }
      }
    }
    if (this.route.length >= 2) {
      // HC-3: a faint dashed line along the chart route, dash after dash without a break at the corners; a ring on the last point
      g.lineStyle(2, 0xbfe8ff, 0.32);
      const DASH = 10;
      const GAP = 10;
      let phase = 0; // metres into the dash+gap pattern
      for (let i = 1; i < this.route.length; i++) {
        const a = this.route[i - 1]!;
        const b = this.route[i]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 0.01) continue;
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        let d = 0;
        while (d < len) {
          const inDash = phase < DASH;
          const run = Math.min(len - d, inDash ? DASH - phase : DASH + GAP - phase);
          if (inDash) g.lineBetween((a.x + ux * d) * s, (a.y + uy * d) * s, (a.x + ux * (d + run)) * s, (a.y + uy * (d + run)) * s);
          d += run;
          phase = (phase + run) % (DASH + GAP);
        }
      }
    }
    if (this.course) {
      // HC-1: dashes ahead of the bow along the course, so you see where the helmsman is taking her
      const c = this.course;
      const cos = Math.cos(c.headingRad);
      const sin = Math.sin(c.headingRad);
      g.lineStyle(2, 0xbfe8ff, 0.7);
      for (let d = 40; d < 200; d += 18) g.lineBetween((c.x + cos * d) * s, (c.y + sin * d) * s, (c.x + cos * (d + 9)) * s, (c.y + sin * (d + 9)) * s);
      const tip = { x: (c.x + cos * 206) * s, y: (c.y + sin * 206) * s };
      g.fillStyle(0xbfe8ff, 0.8);
      g.fillTriangle(tip.x + cos * 8, tip.y + sin * 8, tip.x - sin * 5, tip.y + cos * 5, tip.x + sin * 5, tip.y - cos * 5);
    }
    if (this.courseMark) {
      const m = this.courseMark;
      m.age += dt;
      if (m.age >= 1.2) this.courseMark = null;
      else {
        const k = m.age / 1.2;
        g.lineStyle(2, 0xbfe8ff, 0.9 * (1 - k));
        g.strokeCircle(m.x * s, m.y * s, 6 + 14 * k);
      }
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const ghost = this.ghosts[i]!;
      ghost.age += dt;
      if (ghost.age >= ghost.life) {
        this.ghosts.splice(i, 1);
        continue;
      }
      const r = 3 + 2 * s;
      const x = ghost.x * s;
      const y = ghost.y * s;
      g.lineStyle(1, 0xffffff, 0.5 * (1 - ghost.age / ghost.life));
      g.lineBetween(x - r, y - r, x + r, y + r);
      g.lineBetween(x - r, y + r, x + r, y - r);
    }
    for (let i = this.refusals.length - 1; i >= 0; i--) {
      const f = this.refusals[i]!;
      f.age += dt;
      if (f.age >= f.life) {
        this.refusals.splice(i, 1);
        continue;
      }
      const r = 4 + 2 * s;
      g.lineStyle(2, 0xff5a4a, 0.9 * (1 - f.age / f.life));
      g.lineBetween(f.x * s - r, f.y * s - r, f.x * s + r, f.y * s + r);
      g.lineBetween(f.x * s - r, f.y * s + r, f.x * s + r, f.y * s - r);
    }
    if (aimed && this.aim) this.drawAim(ship, params, s, this.aim);
    // M3 step 7c: the chasers: a small diamond where the ball would land (M4-6: the stern too, for a trader you took).
    for (const chaser of ['bow', 'stern'] as Side[]) {
      if (aimed || gunsOn(params, chaser) <= 0 || !chasersShown.includes(chaser)) continue;
      const p = turnAbout(ship, predictLanding(ship, params, chaser, STEP_SECONDS), chaser === 'bow' ? bowTrainDeg : 0);
      const ready = reloadLeft(ship, chaser) <= 0;
      const x = p.x * s;
      const y = p.y * s;
      const r = 3 + 1.5 * s;
      g.lineStyle(2, ready ? 0xffe066 : 0x9aa5ad, ready ? 0.9 : 0.5);
      g.strokePoints([new Phaser.Math.Vector2(x, y - r), new Phaser.Math.Vector2(x + r, y), new Phaser.Math.Vector2(x, y + r), new Phaser.Math.Vector2(x - r, y)], true);
    }
    if (aimed || !broadsidesShown) return; // UI 4: the side crosses show only near a foe or after a double tap on the sea
    for (const side of ['port', 'starboard'] as Side[]) {
      const p = predictLanding(ship, params, side, STEP_SECONDS);
      const ready = reloadLeft(ship, side) <= 0;
      const colour = ready ? 0xffe066 : 0x9aa5ad;
      const x = p.x * s;
      const y = p.y * s;
      const r = 4 + 2 * s;
      g.lineStyle(2, colour, ready ? 0.95 : 0.6);
      g.lineBetween(x - r, y - r, x + r, y + r);
      g.lineBetween(x - r, y + r, x + r, y - r);

      // The ellipse: its long axis lies along the line of fire.
      const spread = landingSpread(ship, params, side, windStrength, STEP_SECONDS);
      const k = viewJson.landingEllipseSigmas * s;
      const a = spread.alongM * k;
      const b = spread.acrossM * k;
      const out = sideAngleRad(ship.headingRad, side);
      const cos = Math.cos(out);
      const sin = Math.sin(out);
      const points: Phaser.Math.Vector2[] = [];
      for (let i = 0; i < ELLIPSE_POINTS; i++) {
        const t = (i / ELLIPSE_POINTS) * Math.PI * 2;
        const u = Math.cos(t) * a; // along the line of fire
        const v = Math.sin(t) * b; // across it
        points.push(new Phaser.Math.Vector2(x + u * cos - v * sin, y + u * sin + v * cos));
      }
      g.lineStyle(1, colour, ready ? 0.7 : 0.35);
      g.strokePoints(points, true);
    }
  }

  /** GN-2: the arc of the side that serves the aim (full range), the cross and the scatter circle, which shrinks as the guns settle. */
  private drawAim(ship: ShipState, params: ShipParams, s: number, aim: NonNullable<LandingMarkers['aim']>): void {
    const g = this.g;
    if (aim.side && gunsOn(params, aim.side) > 0) {
      const half = (arcDegOf(ship, aim.side, GUNS) * Math.PI) / 180;
      const mid = sideAngleRad(ship.headingRad, aim.side);
      const reach = maxRangeM(GUNS) * s;
      const x0 = ship.x * s;
      const y0 = ship.y * s;
      g.lineStyle(1, 0xffe066, 0.4);
      g.lineBetween(x0, y0, x0 + Math.cos(mid - half) * reach, y0 + Math.sin(mid - half) * reach);
      g.lineBetween(x0, y0, x0 + Math.cos(mid + half) * reach, y0 + Math.sin(mid + half) * reach);
      g.beginPath();
      g.arc(x0, y0, reach, mid - half, mid + half, false);
      g.strokePath();
    }
    if (aim.rake) {
      // ST-1: the two cones at her bow and stern: from inside them your balls fly along her deck. The one you stand in is bright.
      const cones = rakeCones(aim.rake.headingRad);
      const near = 26 * s;
      const far = 95 * s;
      for (const end of ['stern', 'bow'] as RakeEnd[]) {
        const on = aim.rake.end === end;
        const c = cones[end];
        const cx = (aim.from ?? aim).x * s; // the cones stand on the ship, not on the shifted aim
        const cy = (aim.from ?? aim).y * s;
        g.fillStyle(0xffd24a, on ? 0.3 : 0.12);
        g.slice(cx, cy, far, c - cones.half, c + cones.half, false).fillPath();
        g.lineStyle(on ? 2 : 1, 0xffd24a, on ? 0.95 : 0.45);
        for (const a of [c - cones.half, c + cones.half]) g.lineBetween(cx + Math.cos(a) * near, cy + Math.sin(a) * near, cx + Math.cos(a) * far, cy + Math.sin(a) * far);
      }
    }
    const colour = !aim.ok ? 0xff5a4a : aim.settle >= 1 ? 0x9fe870 : 0xffe066;
    const x = aim.x * s;
    const y = aim.y * s;
    const r = 4 + 2 * s;
    if (aim.from && Math.hypot(aim.from.x - aim.x, aim.from.y - aim.y) > 2) g.lineStyle(1, 0xffffff, 0.7).lineBetween(aim.from.x * s, aim.from.y * s, x, y); // MOB-3: how far the joystick shifted the aim off her
    g.lineStyle(2, colour, 0.95);
    g.lineBetween(x - r, y, x + r, y);
    g.lineBetween(x, y - r, x, y + r);
    // The scatter: a long axis along the line of fire (elevation error), a short one across it (GN-3: both from sim aimSpread).
    const a = Math.max(3, aim.alongM * s);
    const b = Math.max(2, aim.acrossM * s);
    const cos = Math.cos(aim.dirRad);
    const sin = Math.sin(aim.dirRad);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < ELLIPSE_POINTS; i++) {
      const t = (i / ELLIPSE_POINTS) * Math.PI * 2;
      const u = Math.cos(t) * a;
      const v = Math.sin(t) * b;
      pts.push(new Phaser.Math.Vector2(x + u * cos - v * sin, y + u * sin + v * cos));
    }
    g.lineStyle(1, colour, 0.8);
    g.strokePoints(pts, true);
    if (aim.fall) {
      // GN-2c: a locked ship: where the balls will come down (the gunners lead her only by their skill), so you see the lead fall short
      const fx = aim.fall.x * s;
      const fy = aim.fall.y * s;
      g.lineStyle(1, colour, 0.5);
      g.lineBetween(x, y, fx, fy);
      g.fillStyle(colour, 0.9);
      g.fillRect(fx - 2, fy - 2, 4, 4);
    }
  }
}
