import type Phaser from 'phaser';
import { textStyle } from './text';

/**
 * M4f-2 (your note 6 Dec): the ship console, a window with what is aboard (the men, the reserve, the boarding stock, the
 * powder). The scene gives the lines (view/shipConsole.ts) and pauses Solo while it is open. A tap anywhere, I or ESC closes it.
 */
export class ShipConsole {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly title: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly close: Phaser.GameObjects.Text;
  private shown = false;
  private width = 640;
  private height = 360;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(138);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(138);
    this.blocker.on('pointerdown', () => {
      if (this.shown) onClose();
    });
    this.title = scene.add.text(0, 0, 'SHIP', textStyle('big', '#ffe066')).setOrigin(0.5, 0).setScrollFactor(0).setDepth(139);
    this.body = scene.add.text(0, 0, '', textStyle('main', '#cfe6f7')).setScrollFactor(0).setDepth(139);
    this.close = scene.add.text(0, 0, 'TAP TO CLOSE', textStyle('small', '#ffe9a8')).setOrigin(0.5, 0).setScrollFactor(0).setDepth(139);
    this.hide();
  }

  isShown(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    if (this.shown) this.draw();
  }

  /** Open the window (or refresh its lines). `touch`: the closing hint says TAP; a computer says I OR TAP. */
  show(lines: readonly string[], touch: boolean): void {
    this.shown = true;
    // A low screen (a phone) uses the 8 px font, so about 36 characters fit a line.
    this.body.setStyle(textStyle(this.height < 300 ? 'small' : 'main', '#cfe6f7'));
    this.body.setText(lines.join('\n').toUpperCase());
    this.close.setText(touch ? 'TAP TO CLOSE' : 'I OR CLICK TO CLOSE');
    this.draw();
  }

  hide(): void {
    this.shown = false;
    this.g.clear().setVisible(false);
    this.blocker.disableInteractive();
    for (const o of [this.title, this.body, this.close]) o.setVisible(false);
  }

  private draw(): void {
    const w = this.width;
    const h = this.height;
    const small = h < 300;
    const bodyW = Math.round(this.body.width);
    const bodyH = Math.round(this.body.height);
    const titleH = small ? 12 : 28;
    const panelW = Math.min(w - 8, bodyW + 24);
    const panelH = Math.min(h - 8, titleH + bodyH + (small ? 22 : 34));
    const px = Math.round(w / 2 - panelW / 2);
    const py = Math.round(h / 2 - panelH / 2);
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.4).fillRect(0, 0, w, h);
    g.fillStyle(0x0d2233, 0.92).fillRoundedRect(px, py, panelW, panelH, 8);
    g.lineStyle(1, 0xffe066, 0.8).strokeRoundedRect(px + 0.5, py + 0.5, panelW - 1, panelH - 1, 8);
    this.blocker.setPosition(0, 0).setSize(w, h);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, w, h);
    this.title.setPosition(Math.round(w / 2), py + (small ? 4 : 8)).setVisible(true);
    this.body.setPosition(px + 12, py + titleH + (small ? 6 : 12)).setVisible(true);
    this.close.setPosition(Math.round(w / 2), py + panelH - (small ? 12 : 20)).setVisible(true);
  }
}
