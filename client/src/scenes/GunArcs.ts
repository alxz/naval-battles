import Phaser from 'phaser';
import type { ShipParams, ShipState } from '../sim/types';
import { crewOf, menPerGun } from '../sim/condition';
import { aimSpread, gunReloadLeft } from '../sim/aim';
import { gunBroken } from '../sim/parts';
import { gunsOn, reloadSecondsOf } from '../sim/guns';
import type { ArcSide } from '../view/gunArcs';
import { ARC_GAP_PX, arcPieces, arcPoint, filledSpan } from '../view/gunArcs';

const READY = 0xffd84a; // the yellow of the gun panel
const BACK = 0x000000;
const BROKEN = 0xe0533d; // BT-1
const GREY = 0x6b747a;

/**
 * HC-6 (your design 21 Dec): a phone shows the readiness of the guns round your ship: half arcs ahead, astern and on each side, one piece
 * for every gun, see-through. A piece is yellow when the gun is loaded, empty after a shot and fills as it loads. A thin ring of ovals
 * (the scatter at the range the guns now have) shows while the elevation slider moves and for 3 s after.
 */
export class GunArcs {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(1.3);
  }

  clear(): void {
    this.g.clear();
  }

  /** The picture is in world metres (the camera scales it); `s` = pixels per metre, to keep line widths and gaps in screen pixels. `rangeM` = the range now (0 = no marker). */
  update(ship: ShipState, params: ShipParams, x: number, y: number, s: number, windStrength: number, rangeM: number, alpha = 0.8): void {
    const g = this.g;
    g.clear();
    const px = 1 / s;
    const halfL = params.length / 2 + 2;
    const halfB = Math.max(params.beam / 2, params.length * 0.3); // the sails reach beyond the beam
    const gapPx = ARC_GAP_PX * px;
    const manned = Math.floor(crewOf(ship) / menPerGun(ship));
    const total = reloadSecondsOf(ship);
    const rot = ship.headingRad;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const at = (deg: number): { x: number; y: number } => {
      const p = arcPoint(deg, halfL, halfB, gapPx);
      return { x: x + p.x * cos - p.y * sin, y: y + p.x * sin + p.y * cos };
    };
    const stroke = (from: number, to: number, width: number, color: number, a: number): void => {
      if (to - from < 0.5) return;
      const n = Math.max(2, Math.ceil((to - from) / 6));
      g.lineStyle(width * px, color, a);
      let prev = at(from);
      for (let i = 1; i <= n; i++) {
        const cur = at(from + ((to - from) * i) / n);
        g.lineBetween(prev.x, prev.y, cur.x, cur.y);
        prev = cur;
      }
    };
    for (const side of ['bow', 'stern', 'port', 'starboard'] as ArcSide[]) {
      const n = gunsOn(params, side);
      const pieces = arcPieces(side, n, (i) => gunReloadLeft(ship, side, i), total, manned, (i) => gunBroken(ship, side, i));
      for (const p of pieces) {
        const full = filledSpan({ ...p, fill: 1 });
        stroke(full.fromDeg, full.toDeg, p.crewless ? 2 : 6, BACK, alpha * 0.4); // the empty slot
        if (p.broken) {
          stroke(full.fromDeg, full.toDeg, 4, BROKEN, alpha);
          continue;
        }
        const part = filledSpan(p);
        stroke(part.fromDeg, part.toDeg, p.crewless ? 2 : 4, p.crewless ? GREY : READY, p.crewless ? alpha * 0.8 : alpha);
      }
    }
    if (rangeM > 0) this.rangeOvals(ship, x, y, s, windStrength, rangeM, cos, sin);
  }

  /** The scatter oval at the range of the guns, abeam on both sides: along the line of fire it is `alongM`, across it `acrossM`. */
  private rangeOvals(ship: ShipState, x: number, y: number, s: number, windStrength: number, rangeM: number, cos: number, sin: number): void {
    const g = this.g;
    const px = 1 / s;
    const spread = aimSpread(ship, rangeM, 0, windStrength);
    const k = 2; // two sigmas, as the aim ellipse
    const a = Math.max(2 * px, spread.alongM * k); // along the line of fire (abeam = across the ship)
    const b = Math.max(2 * px, spread.acrossM * k);
    for (const side of [1, -1]) {
      // the line of fire is abeam: its direction in ship coordinates is (0, side)
      const cx = x + (-sin * side) * rangeM;
      const cy = y + (cos * side) * rangeM;
      const dx = -sin * side; // unit along the line of fire
      const dy = cos * side;
      // GH-1: a thin line from the ship to the middle of the oval and a faint fill, so it reads as "the guns land THERE": the oval moves
      // out and in with the elevation slider and grows with the range (the scatter really is wider far away).
      const halfB = 0;
      g.lineStyle(1 * px, READY, 0.35);
      g.lineBetween(x + dx * (halfB + 6 * px), y + dy * (halfB + 6 * px), cx - dx * a, cy - dy * a);
      const pts: Phaser.Math.Vector2[] = [];
      const steps = 28;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const u = Math.cos(t) * a;
        const v = Math.sin(t) * b;
        pts.push(new Phaser.Math.Vector2(cx + dx * u - dy * v, cy + dy * u + dx * v));
      }
      g.fillStyle(READY, 0.12);
      g.fillPoints(pts, true);
      g.lineStyle(1.5 * px, READY, 0.7);
      g.strokePoints(pts, true);
    }
  }
}
