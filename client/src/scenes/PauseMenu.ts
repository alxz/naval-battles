import Phaser from 'phaser';
import { textStyle } from './text';

/**
 * The pause window (M3 step 7c): ESC on a computer, the "II" button on a touch screen.
 *   PAUSED
 *   the statistics (the scene gives the lines: the battle's ships, or the arena table)
 *   RESUME   SAVE LOG   END GAME
 * The scene stops the simulation while it is open and decides what the buttons do.
 */
export class PauseMenu {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone; // eats taps on the sea behind the window
  private readonly title: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly buttons: { text: Phaser.GameObjects.Text; hit: Phaser.GameObjects.Zone }[] = [];
  private shown = false;
  private panelRect: { x: number; y: number; w: number; h: number } | null = null;
  private width = 640;
  private height = 360;

  private extraOn = false; // M4g-4: a phone has a fourth button, the text size
  private portOn = false; // MP 19: the port counters setting
  private clickOn = false; // HC-1: CLICK: COURSE / FIRE

  constructor(scene: Phaser.Scene, onResume: () => void, onSave: () => void, onEnd: () => void, onTextSize: () => void = () => undefined, onPortInfo: () => void = () => undefined, onClickMode: () => void = () => undefined) {
    // Above the HUD and the banner; the texts after the plate (see the note about Text after Graphics in RangeRings.ts).
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(140);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(140);
    this.title = scene.add.text(0, 0, 'PAUSED', textStyle('big', '#ffe066')).setOrigin(0.5, 0).setScrollFactor(0).setDepth(141);
    this.body = scene.add.text(0, 0, '', { ...textStyle('main', '#cfe6f7'), lineSpacing: 4 }).setScrollFactor(0).setDepth(141);
    for (const [label, action] of [
      ['RESUME', onResume],
      ['SAVE LOG', onSave],
      ['END GAME', onEnd],
      ['TEXT: BIG', onTextSize],
      ['PORTS', onPortInfo],
      ['CLICK: COURSE', onClickMode],
    ] as const) {
      const text = scene.add.text(0, 0, label, textStyle('main', '#1b1b1b')).setOrigin(0.5).setScrollFactor(0).setDepth(142);
      const hit = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(142);
      hit.on('pointerdown', () => {
        if (this.shown) action();
      });
      this.buttons.push({ text, hit });
    }
    this.hide();
  }

  /** The window's plate (for the Christmas garland), null while closed. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.panelRect;
  }

  isShown(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    if (this.shown) this.draw();
  }

  /** Open the window (or refresh its lines while it is open). */
  show(lines: readonly string[], touch: boolean, textLabel = '', portLabel = '', clickLabel = ''): void {
    this.clickOn = clickLabel !== '';
    if (this.clickOn) this.buttons[5]?.text.setText(clickLabel);
    this.shown = true;
    this.extraOn = touch && textLabel !== '';
    if (this.extraOn) this.buttons[3]?.text.setText(textLabel);
    this.portOn = portLabel !== '';
    if (this.portOn) this.buttons[4]?.text.setText(portLabel);
    // Capitals: the canvas joins a lower-case "fl" into one letter (fluyt), which breaks the columns.
    this.body.setText(lines.join('\n').toUpperCase());
    this.buttons[0]?.text.setText(touch ? 'RESUME' : 'RESUME (ESC)');
    this.draw();
  }

  hide(): void {
    this.shown = false;
    this.panelRect = null;
    this.g.clear().setVisible(false);
    this.blocker.disableInteractive();
    for (const o of [this.title, this.body]) o.setVisible(false);
    for (const b of this.buttons) {
      b.text.setVisible(false);
      b.hit.disableInteractive();
    }
  }

  private draw(): void {
    const w = this.width;
    const h = this.height;
    const bh = 20;
    const gap = 8;
    // M4e-5c (text fit): a low screen with many ships: the lines close up (spacing 4 > 0), then the title moves up.
    const chrome = 40 + 12 + bh + 12;
    if (this.body.lineSpacing !== 4) this.body.setLineSpacing(4);
    if (Math.round(this.body.height) + chrome > h - 8) this.body.setLineSpacing(0);
    const tight = Math.round(this.body.height) + chrome > h - 8;
    const active = this.buttons.filter((_, i) => i < 3 || (i === 3 && this.extraOn) || (i === 4 && this.portOn) || (i === 5 && this.clickOn));
    for (const b of this.buttons) if (!active.includes(b)) {
      b.text.setVisible(false);
      b.hit.disableInteractive();
    }
    const bws = active.map((b) => Math.round(b.text.width) + 16);
    const rowW = bws.reduce((a, b) => a + b, 0) + gap * (bws.length - 1);
    const panelW = Math.min(w - 8, Math.max(rowW, Math.round(this.body.width)) + 24);
    const panelH = Math.min(h - 8, (tight ? 30 : 40) + Math.round(this.body.height) + (tight ? 6 : 12) + bh + (tight ? 6 : 12));
    const px = Math.round(w / 2 - panelW / 2);
    const py = Math.round(h / 2 - panelH / 2);
    this.panelRect = { x: px, y: py, w: panelW, h: panelH };
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.45);
    g.fillRect(0, 0, w, h);
    g.fillStyle(0x0d2233, 0.92);
    g.fillRoundedRect(px, py, panelW, panelH, 8);
    g.lineStyle(1, 0xffe066, 0.8);
    g.strokeRoundedRect(px + 0.5, py + 0.5, panelW - 1, panelH - 1, 8);
    this.blocker.setPosition(0, 0).setSize(w, h);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, w, h);
    this.title.setPosition(Math.round(w / 2), py + (tight ? 6 : 12)).setVisible(true);
    this.body.setPosition(px + 12, py + (tight ? 30 : 40)).setVisible(true);
    // The buttons in a row along the bottom of the window.
    let x = Math.round(w / 2 - rowW / 2);
    const y = py + panelH - bh - (tight ? 6 : 12);
    active.forEach((b, i) => {
      const bw = bws[i] ?? 80;
      const k = this.buttons.indexOf(b);
      g.fillStyle(k === 0 ? 0xffe066 : k === 1 ? 0xcfe6f7 : k === 2 ? 0xff9d8a : k === 3 ? 0xb8e0b0 : k === 5 ? 0xbfe8ff : 0xe8d5a8, 1);
      g.fillRoundedRect(x, y, bw, bh, 6);
      b.text.setPosition(x + bw / 2, y + bh / 2 + 1).setVisible(true);
      b.hit.setPosition(x + bw / 2, y + bh / 2).setSize(bw, bh);
      if (!b.hit.input?.enabled) b.hit.setInteractive();
      b.hit.input?.hitArea.setTo(0, 0, bw, bh);
      x += bw + gap;
    });
  }
}
