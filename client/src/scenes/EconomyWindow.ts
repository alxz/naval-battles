// E1-4 (your wish 15 Dec): the economy window for the debugging: the money by nation and by port, live, for 30 s after the key P
// (or the gears item). A computer is enough; a phone may open it too. The numbers come from view/economyReport.ts.
import Phaser from 'phaser';
import { ECONOMY_WINDOW_MS } from '../view/economyReport';

export class EconomyWindow {
  private readonly text: Phaser.GameObjects.Text;
  private until = 0;
  private lastTick = -100;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(8, 44, '', { fontFamily: 'monospace', fontSize: '7px', color: '#fff4d6', lineSpacing: 1 })
      .setScrollFactor(0)
      .setDepth(150)
      .setBackgroundColor('#1b1306')
      .setPadding(4, 3, 4, 3)
      .setAlpha(0.93)
      .setVisible(false);
  }

  /** The key P: show for 30 s from now; pressed again while showing, hide at once. */
  toggle(now: number): void {
    this.until = this.until > now ? 0 : now + ECONOMY_WINDOW_MS;
    this.lastTick = -100;
  }

  /** The gears item: show (again) for 30 s from now. */
  show(now: number): void {
    this.until = now + ECONOMY_WINDOW_MS;
    this.lastTick = -100;
  }

  isOpen(now: number): boolean {
    return this.until > now;
  }

  /** Every frame: hides itself after 30 s; the text is made again twice a second (`lines` is called only then). */
  update(now: number, tick: number, lines: () => string[]): void {
    const open = this.until > now;
    if (this.text.visible !== open) this.text.setVisible(open);
    if (!open) return;
    if (tick - this.lastTick >= 15 || tick < this.lastTick) {
      this.lastTick = tick;
      this.text.setText(lines());
    }
  }
}
