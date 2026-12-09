import type Phaser from 'phaser';
import type { RosterRow } from '../view/roster';
import { rosterSummary } from '../view/roster';
import { wrapWords } from '../view/boardingUi';
import { paint, textStyle } from './text';
import { iconSize } from '../view/boardingIcons';
import { makeIconTextures } from './iconTextures';
import { FADE_SECONDS } from '../view/messageLog';

const MAX_ROWS = 10;
const LINE_H = 10;
const COLOURS = { seen: '#ffffff', sunk: '#8a8a8a', unknown: '#c9d4dc' } as const;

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
    this.headZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.headZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.expanded = !this.expanded;
      this.expandedAt = scene.time.now;
    });
  }

  hide(): void {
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
  update(rows: readonly RosterRow[], at: { x: number; y: number }, goalText = '', hat: (id: number) => boolean = () => false, flash = false): void {
    this.plate.clear();
    this.strike.clear();
    if (rows.length === 0) return this.hide();
    const pcIcon = this.dockW !== null;
    if (pcIcon && this.expanded) {
      const p = this.scene.input.activePointer;
      const b = this.box;
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) this.expandedAt = this.scene.time.now; // the pointer on the block keeps it open
      else if (this.scene.time.now - this.expandedAt > FADE_SECONDS * 1000) this.expanded = false;
    }
    const pad = this.touch ? 2 : 4;
    const mark = this.expanded ? '[-]' : '[+]';
    // A phone (M4d-4, your idea): the block sits in the bottom band beside MESSAGES: the header "GOALS [+]" is the lowest line,
    // the details open upwards above it. A computer: the goal line on top, the details below.
    const up = this.touch; // a computer (M4g-4): the flag icon on top, the details open downwards
    const headText = up ? `GOALS ${mark}` : `${goalText !== '' ? goalText : rosterSummary(rows)} ${mark}`;
    paint(this.goal.setVisible(!pcIcon), headText, up || goalText === '' ? '#cfe6f7' : '#ffe066');
    const isz = iconSize('flag');
    const iconH = pcIcon ? 14 : 0;
    const shown = this.expanded ? rows.slice(0, MAX_ROWS) : [];
    const lines: { text: Phaser.GameObjects.Text; label: string; colour: string; indent: number }[] = [];
    if (this.expanded) {
      if ((up || pcIcon) && goalText !== '') {
        const chars = this.dockW !== null ? Math.floor((this.dockW - 2 * pad - 2) / 5.5) : 99;
        wrapWords(goalText, chars).slice(0, this.goalRows.length).forEach((part, i) => lines.push({ text: this.goalRows[i]!, label: part, colour: '#ffe066', indent: 0 }));
      }
      // (your gold is on the ship card, key I: M4c-3)
      lines.push({ text: this.summary, label: rosterSummary(rows), colour: '#ffffff', indent: 0 });
      shown.forEach((row, i) => {
        const label = `${row.name}${row.state === 'unknown' ? ' ?' : ''}${hat(row.id) && row.state !== 'unknown' ? ' *' : ''}`;
        lines.push({ text: this.rows[i]!, label, colour: COLOURS[row.state], indent: 4 });
      });
    }
    for (const t of [this.summary, ...this.goalRows, ...this.rows]) t.setVisible(false);
    const detailsH = lines.length * LINE_H + (lines.length > 0 ? 4 : 0);
    const headY = at.y;
    const top = up ? at.y - detailsH : at.y + (pcIcon ? iconH + 4 : LINE_H + 5);
    let width = this.goal.width + pad;
    lines.forEach((ln, i) => {
      paint(ln.text.setVisible(true), ln.label, ln.colour).setPosition(at.x + pad + ln.indent, top + i * LINE_H + (up ? 2 : 0));
      width = Math.max(width, ln.text.width + ln.indent + pad);
    });
    this.goal.setPosition(at.x + pad, headY + 2);
    if (pcIcon) this.icon.setPosition(at.x + 3, headY + Math.round((iconH - isz.h) / 2) + 1).setTint(flash ? 0xffe066 : this.expanded ? 0xffe066 : 0xcfe6f7).setVisible(true);
    this.headZone.setPosition(at.x, headY).setSize(pcIcon ? 24 : (this.dockW ?? this.goal.width + 12), pcIcon ? iconH + 4 : LINE_H + 6);
    if (!this.headZone.input?.enabled) this.headZone.setInteractive();
    this.strike.fillStyle(0xcfcfcf, 1);
    shown.forEach((row, i) => {
      if (row.state !== 'sunk') return;
      const idx = lines.findIndex((l) => l.text === this.rows[i]);
      if (idx >= 0) this.strike.fillRect(at.x + pad + 3, top + idx * LINE_H + (up ? 2 : 0) + 4, this.rows[i]!.width + 2, 1);
    });
    const plateTop = up ? top - 1 : at.y;
    const plateBottom = up ? headY + LINE_H + 5 : (lines.length > 0 ? top + lines.length * LINE_H : at.y + (pcIcon ? iconH + 4 : LINE_H + 5)) + 3;
    this.plate.fillStyle(0x000000, 0.35);
    const plateW = pcIcon ? (this.expanded ? this.dockW! : 24) : (this.dockW ?? Math.max(width + 6, this.goal.width + 12));
    this.plate.fillRect(at.x, plateTop, plateW, plateBottom - plateTop);
    this.box = { x: at.x, y: plateTop, w: plateW, h: plateBottom - plateTop };
  }
}
