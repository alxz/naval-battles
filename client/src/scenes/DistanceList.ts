// CR-4b2: the short list of distances for the order CLOSE (view/squadPad.ts distanceList): it opens over the button and goes away by itself.
import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { tr } from '../view/lang';
import { CLOSE_STEPS, LIST_MS, distanceList } from '../view/squadPad';
import { BoardPainter } from './BoardPainter';
import { pressZone, setZone } from './squadSign';

const DEPTH = 134; // over the plates and over her card

/** null: the order is taken back. */
const ROWS: readonly (number | null)[] = [...CLOSE_STEPS, null];

export class DistanceList {
  private readonly ui: BoardPainter;
  private readonly zones: Phaser.GameObjects.Zone[];
  private readonly scene: Phaser.Scene;
  private cells: Rect[] = [];
  private until = 0;
  private drawn = '';

  constructor(scene: Phaser.Scene, onPick: (metres: number | null) => void) {
    this.scene = scene;
    this.ui = new BoardPainter(scene, DEPTH);
    this.zones = ROWS.map((m) =>
      pressZone(scene, DEPTH + 1, () => {
        onPick(m);
        this.until = Math.min(this.until, scene.time.now + 700); // (he sees his choice, then it goes)
      }),
    );
  }

  open(over: Rect, touch: boolean): void {
    this.cells = distanceList(over, touch, this.scene.scale.width, this.scene.scale.height);
    this.until = this.scene.time.now + LIST_MS;
  }

  isOpen(): boolean {
    return this.scene.time.now < this.until;
  }

  close(): void {
    this.until = 0;
  }

  bounds(): Rect[] {
    return this.isOpen() ? this.cells : [];
  }

  /** Every frame. `now`: the distance at work. */
  update(now: number | null): void {
    const open = this.isOpen();
    const key = open ? JSON.stringify([this.cells, now]) : '';
    if (key === this.drawn) return;
    this.drawn = key;
    this.zones.forEach((z, i) => setZone(z, open ? this.cells[i]! : null));
    if (!open) return this.ui.hide();
    this.ui.begin();
    ROWS.forEach((m, i) => {
      const r = this.cells[i]!;
      const on = m !== null && m === now;
      this.ui.plate(r, on ? 0x2f7d3a : 0x183454, on ? 0xffffff : m === null ? 0x96b4c8 : 0x9fe870, 0.96);
      this.ui.text(r.h > 20 ? 'main' : 'small', m === null ? 'NO ORDER|squad' : tr('{0} M', m), r.x + r.w / 2, r.y + Math.round(r.h / 2) - 4, '#ffffff', 0.5, r.w - 4);
    });
    this.ui.end();
  }
}
