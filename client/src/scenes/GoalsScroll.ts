import Phaser from 'phaser';
import { wrapWords } from '../view/boardingUi';
import { MAX_H_SHARE, MAX_W_SHARE, charWidth, messageSize, setMessageSize } from '../view/messageSize';
import { FONT_SMALL, paint, textStyle } from './text';
import { INK, drawScroll } from './scrollPaper';

/**
 * LS-5c (your note 18 Dec: MESSAGES and GOALS look ugly and the letters are small on a phone): the GOALS block is a parchment scroll in
 * the style of the game messages, up to 70% x 60% of the screen, with the same [a: A] switch for the size of the letters. It holds the goal
 * (in a darker ink), then the foes. A tap on the scroll or beside it closes it; the wheel or a finger drag scrolls when it is long.
 */
export class GoalsScroll {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly switchText: Phaser.GameObjects.Text;
  private readonly goalText: Phaser.GameObjects.Text;
  private readonly foeText: Phaser.GameObjects.Text;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly switchZone: Phaser.GameObjects.Zone;
  private shown = false;
  private offset = 0;
  private dragY: number | null = null;
  private px = 0;
  private total = 0;
  private fit = 1;
  private rowH = 10;
  private rect = { x: 0, y: 0, w: 0, h: 0 };

  private readonly onClose: () => void;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    this.onClose = onClose;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(140).setVisible(false);
    this.title = scene.add.text(0, 0, '', textStyle('main', INK.title)).setScrollFactor(0).setDepth(142).setVisible(false);
    this.switchText = scene.add.text(0, 0, '', textStyle('main', INK.title)).setScrollFactor(0).setDepth(142).setVisible(false);
    this.goalText = scene.add.text(0, 0, '', textStyle('small', INK.bad)).setScrollFactor(0).setDepth(142).setVisible(false);
    this.foeText = scene.add.text(0, 0, '', textStyle('small', INK.plain)).setScrollFactor(0).setDepth(142).setVisible(false);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(141);
    this.blocker.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dragY = p.y;
      this.moved = false;
      this.downHere = true;
    });
    this.blocker.on('pointerup', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      // LS-7 (your note 18 Dec): the tap that OPENED the scroll ends on the new blocker: only a tap that began on it closes it
      const own = this.downHere;
      this.downHere = false;
      if (own && !this.moved && performance.now() - this.openedAt > 250) this.close();
    });
    this.switchZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(143);
    this.switchZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      setMessageSize(messageSize() === 'large' ? 'normal' : 'large');
      this.offset = 0;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragY === null || !this.shown || !p.isDown) return;
      const steps = Math.trunc((p.y - this.dragY) / this.rowH);
      if (steps !== 0) {
        this.dragY += steps * this.rowH;
        this.moved = true;
        this.scroll(steps);
      }
    });
    scene.input.on('pointerup', () => {
      this.dragY = null;
    });
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (this.shown) this.scroll(-Math.sign(dy) * 2);
    });
  }

  private moved = false;
  private downHere = false; // LS-7: the press began on the scroll's own blocker
  private openedAt = 0; // ms

  private scroll(steps: number): void {
    this.offset = Math.max(0, Math.min(Math.max(0, this.total - this.fit), this.offset + steps));
  }

  isOpen(): boolean {
    return this.shown;
  }

  /** Is this screen point on the scroll? (the pointer on it keeps it open on a computer) */
  over(x: number, y: number): boolean {
    const r = this.rect;
    return this.shown && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  close(): void {
    if (!this.shown) return;
    this.hide();
    this.onClose();
  }

  hide(): void {
    this.shown = false;
    this.g.clear().setVisible(false);
    for (const t of [this.title, this.switchText, this.goalText, this.foeText]) t.setVisible(false);
    this.blocker.disableInteractive();
    this.switchZone.disableInteractive();
  }

  /**
   * `goal`: the goal in words; `jobs`: the lines of the quest board job you carry (LS-6); `foes`: the foes line by line (the first is the
   * summary, `FOES 3/8`; empty unless the goal names a ship to sink, LS-7).
   */
  show(width: number, height: number, goal: string, foes: readonly string[], jobs: readonly string[] = []): void {
    const large = messageSize() === 'large';
    const px = large ? 16 : 8;
    const cw = charWidth(px);
    this.rowH = px === 16 ? 22 : 11;
    const maxW = Math.floor(width * MAX_W_SHARE);
    const maxH = Math.floor(height * MAX_H_SHARE);
    const inner = Math.max(10, Math.floor((maxW - 44) / cw));
    const goalLines: string[] = [];
    if (goal !== '') goalLines.push(...wrapWords(goal, inner));
    for (const j of jobs) goalLines.push(...(goalLines.length > 0 ? [''] : []), ...wrapWords(j, inner));
    const foeLines: string[] = [];
    for (const f of foes) foeLines.push(...wrapWords(f, inner));
    const lines = [...goalLines, ...(goalLines.length > 0 && foeLines.length > 0 ? [''] : []), ...foeLines];
    this.total = lines.length;
    const head = 34;
    this.fit = Math.max(2, Math.min(lines.length, Math.floor((maxH - head - 30) / this.rowH)));
    this.offset = Math.max(0, Math.min(this.offset, Math.max(0, lines.length - this.fit)));
    const longest = Math.max(...lines.map((l) => l.length), 10) * cw;
    const w = Math.min(maxW, Math.max(180, Math.round(longest) + 56));
    const h = head + this.fit * this.rowH + 30;
    const x = Math.round((width - w) / 2);
    const y = Math.max(4, Math.round((height - h) / 2));
    this.rect = { x, y, w, h };
    if (this.px !== px) {
      this.px = px;
      this.goalText.setFontFamily(FONT_SMALL).setFontSize(px);
      this.foeText.setFontFamily(FONT_SMALL).setFontSize(px);
    }
    if (!this.shown) this.openedAt = performance.now();
    this.shown = true;
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.35);
    g.fillRect(0, 0, width, height);
    drawScroll(g, x, y, w, h, 0xa8321f, 7, true);
    if (lines.length > this.fit) {
      const bx = x + w - 16;
      const th = Math.max(8, Math.round((this.fit / lines.length) * this.fit * this.rowH));
      const span = this.fit * this.rowH - th;
      g.fillStyle(0x5a3818, 0.25).fillRect(bx, y + head, 4, this.fit * this.rowH);
      g.fillStyle(0x6a3a1a, 0.95).fillRect(bx, y + head + Math.round(span * (this.offset / (lines.length - this.fit))), 4, th);
    }
    const slice = lines.slice(this.offset, this.offset + this.fit);
    const gEnd = Math.max(0, Math.min(slice.length, goalLines.length - this.offset));
    const spacing = px === 16 ? 4 : 2;
    paint(this.title, 'GOALS', INK.title).setPosition(x + 22, y + 14).setVisible(true);
    paint(this.switchText, large ? 'a:[A]' : '[a]:A', INK.title).setPosition(x + w - 22 - 5 * 8, y + 14).setVisible(true);
    this.switchZone.setPosition(x + w - 22 - 5 * 8 - 4, y + 8).setSize(5 * 8 + 8, 22).setInteractive({ useHandCursor: true });
    paint(this.goalText.setLineSpacing(spacing), slice.slice(0, gEnd).join('\n'), INK.bad).setPosition(x + 22, y + head + 6).setVisible(gEnd > 0);
    paint(this.foeText.setLineSpacing(spacing), slice.slice(gEnd).join('\n'), INK.plain).setPosition(x + 22, y + head + 6 + gEnd * this.rowH).setVisible(slice.length > gEnd);
    this.blocker.setPosition(0, 0).setSize(width, height).setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
  }
}
