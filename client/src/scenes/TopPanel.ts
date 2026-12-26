import type Phaser from 'phaser';
import { newTopPanel, panelRect, panelVisible, slideOffset, stepTopPanel, tabRect, toggleTopPanel, touchTopPanel } from '../view/topPanel';
import { paint, textStyle } from './text';

/**
 * M4d-2 (your idea 4 Dec): a phone's top buttons sit in a see-through panel that slides down from the top edge when you
 * tap the chevron, and slides away after 4 s without a touch. The chevron shows the time speed (x2, x4) while it runs.
 * This class draws the plate and the chevron and tells the buttons how far to move (`onSlide`); the state is in view/topPanel.ts.
 */
export class TopPanel {
  private readonly state = newTopPanel();
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  private key = '';
  private width = 520;
  private height = 240;
  private lastDy = 1;
  private lastVisible = true;

  private readonly onSlide: (dy: number, visible: boolean) => void;

  constructor(scene: Phaser.Scene, onSlide: (dy: number, visible: boolean) => void) {
    this.onSlide = onSlide;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(109);
    this.label = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setOrigin(0.5).setScrollFactor(0).setDepth(113);
    this.zone = scene.add.zone(0, 0, 44, 20).setScrollFactor(0).setDepth(112).setInteractive();
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      toggleTopPanel(this.state);
    });
    // A tap on the plate (a button of it) keeps the panel open.
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.state.open) return;
      const r = panelRect(this.width, this.height);
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= 0 && p.y <= r.h) touchTopPanel(this.state);
    });
  }

  /** MOB-1: no panel at sea (the menu button took its place). */
  hide(): void {
    if (this.key === 'hidden') return;
    this.key = 'hidden';
    this.state.open = false;
    this.state.f = 0;
    this.lastDy = -999;
    this.lastVisible = false;
    this.onSlide(-999, false);
    this.g.clear();
    this.label.setVisible(false);
    this.zone.disableInteractive();
  }

  /** Is the panel open (or sliding out)? */
  isOpen(): boolean {
    return this.state.open;
  }

  /** `speed`: "x2" / "x4" shown on the chevron while the time runs faster ('' = nothing); `held`: orange when held at x1. */
  update(seconds: number, width: number, height: number, speed: string, held: boolean): void {
    this.width = width;
    this.height = height;
    if (!this.zone.input?.enabled) this.zone.setInteractive();
    stepTopPanel(this.state, seconds);
    const dy = slideOffset(this.state, height, width);
    const visible = panelVisible(this.state);
    if (dy !== this.lastDy || visible !== this.lastVisible) {
      this.lastDy = dy;
      this.lastVisible = visible;
      this.onSlide(dy, visible);
    }
    const key = `${dy}|${width}|${height}|${this.state.open}|${speed}|${held}`;
    if (key === this.key) return;
    this.key = key;
    const g = this.g;
    g.clear();
    const p = panelRect(width, height);
    if (visible) {
      g.fillStyle(0x000000, 0.35);
      g.fillRect(p.x, p.y + dy, p.w, p.h);
      g.lineStyle(1, 0xffffff, 0.35);
      g.strokeRect(p.x + 0.5, p.y + dy + 0.5, p.w - 1, p.h - 1);
    }
    const t = tabRect(this.state, width, height);
    g.fillStyle(0x000000, 0.45);
    g.fillRect(t.x, t.y, t.w, t.h);
    g.lineStyle(1, 0xffffff, 0.45);
    g.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
    // The chevron: down when closed, up when open (three steps of a pixel line each side).
    const cx = t.x + (speed !== '' ? 9 : t.w / 2);
    const cy = t.y + t.h / 2;
    g.lineStyle(1, 0xffffff, 0.9);
    const d = this.state.open ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      g.lineBetween(cx - 4 + i, cy - 2 * d + i * d, cx - 4 + i + 1, cy - 2 * d + i * d);
      g.lineBetween(cx + 3 - i, cy - 2 * d + i * d, cx + 3 - i + 1, cy - 2 * d + i * d);
    }
    this.zone.setPosition(t.x + t.w / 2, t.y + 6).setSize(46, 22);
    this.zone.input?.hitArea.setTo(0, 0, 46, 22);
    paint(this.label.setVisible(speed !== ''), speed, held ? '#ff9a3c' : '#ffe066').setPosition(t.x + t.w - 9, t.y + t.h / 2 + 1);
  }
}

