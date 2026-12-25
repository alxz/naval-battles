import type Phaser from 'phaser';
import { edgeMarker } from '../view/edgeMarker';
import type { Rect } from '../view/hudLayout';
import { overlaps } from '../view/hudLayout';
import type { TaskPin } from '../view/jobPins';
import { paint, snap, textStyle } from './text';

const GOLD = 0xffd84a;
const DARK = 0x3a2208;
const EDGE_MARGIN = 30; // the pins stand inside the red arrows of the ships

/** A gold pin whose point is at (x, y); its number is written by the caller at (x, y - 11). */
export function drawPin(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha = 1): void {
  const px = Math.round(x);
  const py = Math.round(y);
  g.fillStyle(DARK, alpha).fillCircle(px, py - 11, 7).fillTriangle(px - 5, py - 7, px + 5, py - 7, px, py + 1);
  g.fillStyle(GOLD, alpha).fillCircle(px, py - 11, 6).fillTriangle(px - 4, py - 7, px + 4, py - 7, px, py - 1);
}

/**
 * JOB-1: the pins of your tasks in the game window: over the place itself when it is on the screen (with the circle you must enter), else a gold
 * arrow at the screen edge with the distance. No zones: a click still belongs to the sea. The pins come from view/jobPins.ts.
 */
export class TaskPins {
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly texts: { no: Phaser.GameObjects.Text; words: Phaser.GameObjects.Text }[] = [];
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.ring = scene.add.graphics().setScrollFactor(0).setDepth(2);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(92);
  }

  private slot(i: number): { no: Phaser.GameObjects.Text; words: Phaser.GameObjects.Text } {
    return (this.texts[i] ??= {
      no: this.scene.add.text(0, 0, '', textStyle('main', '#3a2208')).setOrigin(0.5).setScrollFactor(0).setDepth(93),
      words: this.scene.add.text(0, 0, '', textStyle('small', '#ffe9a8')).setOrigin(0.5).setScrollFactor(0).setDepth(93).setShadow(1, 1, '#000000', 0, false, true),
    });
  }

  /** `toScreen`: metres to screen pixels; `s`: pixels a metre; `avoid`: the panels and buttons an edge arrow must not stand on. */
  update(pins: readonly TaskPin[], me: { x: number; y: number }, toScreen: (x: number, y: number) => { x: number; y: number }, s: number, width: number, height: number, avoid: readonly Rect[]): void {
    this.g.clear();
    this.ring.clear();
    for (const t of this.texts) {
      t.no.setVisible(false);
      t.words.setVisible(false);
    }
    pins.forEach((p, i) => {
      const t = this.slot(i);
      const c = toScreen(p.x, p.y);
      const metres = Math.hypot(p.x - me.x, p.y - me.y);
      const far = metres >= 1000 ? `${(metres / 1000).toFixed(1)} KM` : `${Math.round(metres / 10) * 10} M`;
      if (p.radiusM !== undefined) this.ring.lineStyle(1, GOLD, 0.7).strokeCircle(c.x, c.y, p.radiusM * s);
      const m = edgeMarker(c.x, c.y, width, height, EDGE_MARGIN);
      if (!m) {
        drawPin(this.g, c.x, c.y);
        paint(t.no.setVisible(true), p.mark ?? String(p.no)).setPosition(Math.round(c.x) + 1, Math.round(c.y) - 10);
        paint(t.words.setVisible(p.note !== undefined), p.note ?? '');
        snap(t.words, c.x, c.y + 8);
        return;
      }
      // off the screen: an arrow at the edge, moved towards the middle until it is clear of the panels
      let { x, y } = m;
      for (let k = 0; k < 24 && avoid.some((r) => overlaps({ x: x - 20, y: y - 14, w: 40, h: 34 }, r)); k++) {
        x += (width / 2 - x) * 0.06;
        y += (height / 2 - y) * 0.06;
      }
      const cos = Math.cos(m.angle);
      const sin = Math.sin(m.angle);
      this.g.fillStyle(DARK, 0.95).fillCircle(x, y, 8).fillTriangle(x + cos * 15, y + sin * 15, x - sin * 7, y + cos * 7, x + sin * 7, y - cos * 7);
      this.g.fillStyle(GOLD, 1).fillCircle(x, y, 7).fillTriangle(x + cos * 13, y + sin * 13, x - sin * 5, y + cos * 5, x + sin * 5, y - cos * 5);
      paint(t.no.setVisible(true), p.mark ?? String(p.no)).setPosition(Math.round(x) + 1, Math.round(y) + 1);
      paint(t.words.setVisible(p.note !== 'IN SIGHT'), far); // (a ship in sight has her red arrow with the distance)
      snap(t.words, x, y + (sin > 0.5 ? -15 : 15));
    });
  }

  hide(): void {
    this.update([], { x: 0, y: 0 }, () => ({ x: 0, y: 0 }), 1, 1, 1, []);
  }
}
