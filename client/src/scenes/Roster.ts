import type Phaser from 'phaser';
import type { RosterRow } from '../view/roster';
import { paint, textStyle } from './text';
import { iconSize } from '../view/boardingIcons';
import { makeIconTextures } from './iconTextures';
import { FADE_SECONDS } from '../view/messageLog';
import type { CaravanMark } from '../sim/convoy';
import { markTag } from '../view/caravanMark';
import { GoalsScroll } from './GoalsScroll';

const MAX_ROWS = 16; // Squadrons 3: Solo has up to 50% more bots for the tests
const LINE_H = 10;

/**
 * M4b step 5d (D75): who is still in the battle. A computer: a list under the target card (the name; "?" when the
 * ship is not in sight; a sunk ship struck through in grey). A phone: one line, "FOES 3/5", beside my ship panel.
 * What the rows say comes from view/roster.ts (it follows what the player's ship knows).
 */
export class Roster {
  private readonly plate: Phaser.GameObjects.Graphics;
  private readonly strike: Phaser.GameObjects.Graphics;
  private readonly rows: Phaser.GameObjects.Text[] = [];
  private readonly summary: Phaser.GameObjects.Text;
  private readonly goal: Phaser.GameObjects.Text; // D77: the goal of the battle, in yellow
  private readonly goalRows: Phaser.GameObjects.Text[] = []; // M4c-3: the goal, wrapped, inside the opened block

  private readonly touch: boolean;
  /** M4c-3 (your note 7 Dec): a computer hangs the block from the bottom edge under the minimap, `dockW` px wide, opening upwards. */
  private readonly dockW: number | null;
  private readonly headZone: Phaser.GameObjects.Zone;
  private expanded = false;
  private expandedAt = 0; // ms: a computer folds the opened block after FADE_SECONDS (M4g-4, your note 9 Dec)
  private readonly scene: Phaser.Scene;
  private readonly icon: Phaser.GameObjects.Image; // M4g-4: a computer: the closed GOALS block is a flag icon beside MESSAGES
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private readonly scroll: GoalsScroll; // LS-5c: the open block is a parchment scroll
  private foeId: number | null = null; // LS-7: only the ship the goal names (none: no foes in the scroll)
  private jobLines: readonly string[] = []; // LS-7: the quest board job (LS-6) goes into the free place

  constructor(scene: Phaser.Scene, touch: boolean, dockW: number | null = null) {
    this.scene = scene;
    this.touch = touch;
    this.dockW = dockW;
    makeIconTextures(scene);
    this.icon = scene.add.image(0, 0, 'bi-flag').setOrigin(0, 0).setScrollFactor(0).setDepth(104).setVisible(false);
    this.plate = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.strike = scene.add.graphics().setScrollFactor(0).setDepth(106);
    for (let i = 0; i < MAX_ROWS; i++) this.rows.push(scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(104).setVisible(false));
    this.summary = scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.goal = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.goal.setShadow(1, 1, '#000000', 0, false, true);
    for (let i = 0; i < 3; i++) this.goalRows.push(scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false));
    this.scroll = new GoalsScroll(scene, () => {
      this.expanded = false;
    });
    this.headZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.headZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.expanded = !this.expanded;
      this.expandedAt = scene.time.now;
    });
  }

  /** LS-7 (your note 18 Dec): what the open scroll holds besides the goal: the foes only for a goal that names a ship; the job lines. */
  setContent(foeId: number | null, jobLines: readonly string[]): void {
    this.foeId = foeId;
    this.jobLines = jobLines;
  }

  hide(): void {
    this.scroll.hide();
    this.plate.clear();
    this.strike.clear();
    this.icon.setVisible(false);
    this.summary.setVisible(false);
    this.goal.setVisible(false);
    for (const t of this.goalRows) t.setVisible(false);
    this.headZone.disableInteractive();
    for (const r of this.rows) r.setVisible(false);
  }

  /**
   * `at`: top left corner of the block. M4d-3 (your idea 4 Dec): the block is folded into one line, the goal in short
   * (`GOAL: SINK 3 SHIPS 0/3 [+]`); a tap opens it: under the goal come your gold, then the foes (`FOES 3/8` and their names).
   */
  update(rows: readonly RosterRow[], at: { x: number; y: number }, goalText = '', hat: (id: number) => boolean = () => false, flash = false, icon: { w: number; h: number; dockW: number; sideX?: number } = { w: 24, h: 18, dockW: this.dockW ?? 160 }, mark: (id: number) => CaravanMark | null = () => null): void {
    this.plate.clear();
    this.strike.clear();
    if (rows.length === 0 && goalText === '' && this.jobLines.length === 0) return this.hide();
    if (this.expanded) {
      const p = this.scene.input.activePointer;
      const b = this.box;
      if (!this.touch && ((p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) || this.scroll.over(p.x, p.y))) this.expandedAt = this.scene.time.now; // the pointer on the block keeps it open
      else if (!this.touch && this.scene.time.now - this.expandedAt > FADE_SECONDS * 1000) this.expanded = false;
    }
    const pad = this.touch ? 2 : 4;
    // M4g-5 (your note 9 Dec): the closed block is the flag icon on both a computer and a phone. A computer opens it downwards
    // under the icon (MESSAGES stands under the block); a phone opens the list right of the icon column, from the icon's top edge.
    const side = this.touch;
    this.goal.setVisible(false);
    const isz = iconSize('flag');
    const k = icon.w >= isz.w * 2 + 4 && icon.h >= isz.h * 2 + 4 ? 2 : 1;
    const shown = this.expanded ? rows.slice(0, MAX_ROWS) : [];
    const lines: { text: Phaser.GameObjects.Text; label: string; colour: string; indent: number }[] = []; // LS-5c: the old plate is gone; the scroll shows it all
    if (this.expanded) {
      const foes: string[] = [];
      if (this.foeId !== null) shown.filter((row) => row.id === this.foeId).forEach((row) => {
        const m = row.state === 'seen' ? mark(row.id) : null;
        foes.push(`${row.name}${m ? ` ${markTag(m)}` : ''}${row.state === 'unknown' ? ' ?' : row.state === 'sunk' ? ' (SUNK)' : ''}${hat(row.id) && row.state !== 'unknown' ? ' *' : ''}`);
      });
      this.scroll.show(this.scene.scale.width, this.scene.scale.height, goalText.replace(/^GOAL: /, ''), foes, this.jobLines);
    } else this.scroll.hide();
    for (const t of [this.summary, ...this.goalRows, ...this.rows]) t.setVisible(false);
    const detailsH = lines.length > 0 ? lines.length * LINE_H + 5 : 0;
    const px = side ? (icon.sideX ?? at.x + icon.w + 2) : at.x; // the details' left edge
    const top = side ? at.y : at.y + icon.h + 2;
    lines.forEach((ln, i) => {
      paint(ln.text.setVisible(true), ln.label, ln.colour).setPosition(px + pad + ln.indent, top + i * LINE_H + 3);
    });
    this.icon.setScale(k).setPosition(at.x + Math.round((icon.w - isz.w * k) / 2), at.y + Math.round((icon.h - isz.h * k) / 2)).setTint(flash ? 0xffe066 : this.expanded ? 0xffe066 : 0xcfe6f7).setVisible(true);
    this.headZone.setPosition(at.x, at.y).setSize(icon.w, icon.h);
    if (!this.headZone.input?.enabled) this.headZone.setInteractive();
    this.strike.fillStyle(0xcfcfcf, 1);
    shown.forEach((row, i) => {
      if (row.state !== 'sunk') return;
      const idx = lines.findIndex((l) => l.text === this.rows[i]);
      if (idx >= 0) this.strike.fillRect(px + pad + 3, top + idx * LINE_H + 3 + 4, this.rows[i]!.width + 2, 1);
    });
    // The icon's plate, and (open) the details' plate: under the icon on a computer (one block), right of it on a phone.
    this.plate.fillStyle(0x000000, 0.55);
    this.plate.lineStyle(1, 0x6fa8c8, 0.8);
    this.plate.fillRect(at.x, at.y, icon.w, icon.h);
    this.plate.strokeRect(at.x + 0.5, at.y + 0.5, icon.w - 1, icon.h - 1);
    this.box = { x: at.x, y: at.y, w: icon.w, h: icon.h };
    if (detailsH > 0) {
      this.plate.fillRect(px, top, icon.dockW, detailsH);
      this.plate.strokeRect(px + 0.5, top + 0.5, icon.dockW - 1, detailsH - 1);
      this.box = side ? { x: at.x, y: at.y, w: px - at.x + icon.dockW, h: Math.max(icon.h, detailsH) } : { x: at.x, y: at.y, w: icon.dockW, h: icon.h + 2 + detailsH };
    }
  }

  /** M4g-5: the bottom edge of the block (a computer puts MESSAGES under it). */
  bottom(): number {
    return this.box.y + this.box.h;
  }

  isExpanded(): boolean {
    return this.expanded;
  }

  /** A phone shows one list at a time. */
  collapse(): void {
    this.expanded = false;
  }
}
