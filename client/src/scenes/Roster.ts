import type Phaser from 'phaser';
import type { RosterRow } from '../view/roster';
import { rosterSummary } from '../view/roster';
import { paint, textStyle } from './text';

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
  private readonly detail: Phaser.GameObjects.Text; // M4d-4: phone: the goal inside the opened block
  private readonly purse: Phaser.GameObjects.Text; // M4-7: your gold and what your ship is worth

  private readonly touch: boolean;
  private readonly head: Phaser.GameObjects.Text; // M4d-2: PC: "FOES 3/8 [+]", a tap opens and closes the list
  private readonly headZone: Phaser.GameObjects.Zone;
  private expanded = false;

  constructor(scene: Phaser.Scene, touch: boolean) {
    this.touch = touch;
    this.plate = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.strike = scene.add.graphics().setScrollFactor(0).setDepth(106);
    for (let i = 0; i < MAX_ROWS; i++) this.rows.push(scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(104).setVisible(false));
    this.summary = scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.goal = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.goal.setShadow(1, 1, '#000000', 0, false, true);
    this.detail = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.purse = scene.add.text(0, 0, '', textStyle('small', '#ffd24a')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.head = scene.add.text(0, 0, '', textStyle('small', '#cfe6f7')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.headZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.headZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.expanded = !this.expanded;
    });
  }

  hide(): void {
    this.plate.clear();
    this.strike.clear();
    this.summary.setVisible(false);
    this.goal.setVisible(false);
    this.purse.setVisible(false);
    this.detail.setVisible(false);
    this.head.setVisible(false);
    this.headZone.disableInteractive();
    for (const r of this.rows) r.setVisible(false);
  }

  /**
   * `at`: top left corner of the block. M4d-3 (your idea 4 Dec): the block is folded into one line, the goal in short
   * (`GOAL: SINK 3 SHIPS 0/3 [+]`); a tap opens it: under the goal come your gold, then the foes (`FOES 3/8` and their names).
   */
  update(rows: readonly RosterRow[], at: { x: number; y: number }, goalText = '', hat: (id: number) => boolean = () => false, purse = ''): void {
    this.plate.clear();
    this.strike.clear();
    this.head.setVisible(false);
    if (rows.length === 0) return this.hide();
    const pad = this.touch ? 2 : 4;
    const mark = this.expanded ? '[-]' : '[+]';
    // A phone (M4d-4, your idea): the block sits in the bottom band beside MESSAGES: the header "GOALS [+]" is the lowest line,
    // the details open upwards above it. A computer: the goal line on top, the details below.
    const up = this.touch;
    const headText = up ? `GOALS ${mark}` : `${goalText !== '' ? goalText : rosterSummary(rows)} ${mark}`;
    paint(this.goal.setVisible(true), headText, up || goalText === '' ? '#cfe6f7' : '#ffe066');
    const shown = this.expanded ? rows.slice(0, MAX_ROWS) : [];
    const lines: { text: Phaser.GameObjects.Text; label: string; colour: string; indent: number }[] = [];
    if (this.expanded) {
      if (up && goalText !== '') lines.push({ text: this.detail, label: goalText, colour: '#ffe066', indent: 0 });
      if (purse !== '') lines.push({ text: this.purse, label: purse, colour: '#ffd24a', indent: 0 });
      lines.push({ text: this.summary, label: rosterSummary(rows), colour: '#ffffff', indent: 0 });
      shown.forEach((row, i) => {
        const label = `${row.name}${row.state === 'unknown' ? ' ?' : ''}${hat(row.id) && row.state !== 'unknown' ? ' *' : ''}`;
        lines.push({ text: this.rows[i]!, label, colour: COLOURS[row.state], indent: 4 });
      });
    }
    for (const t of [this.summary, this.purse, this.detail, ...this.rows]) t.setVisible(false);
    const detailsH = lines.length * LINE_H + (lines.length > 0 ? 4 : 0);
    const headY = at.y;
    const top = up ? at.y - detailsH : at.y + LINE_H + 5;
    let width = this.goal.width + pad;
    lines.forEach((ln, i) => {
      paint(ln.text.setVisible(true), ln.label, ln.colour).setPosition(at.x + pad + ln.indent, top + i * LINE_H + (up ? 2 : 0));
      width = Math.max(width, ln.text.width + ln.indent + pad);
    });
    this.goal.setPosition(at.x + pad, headY + 2);
    this.headZone.setPosition(at.x, headY).setSize(this.goal.width + 12, LINE_H + 6);
    if (!this.headZone.input?.enabled) this.headZone.setInteractive();
    this.strike.fillStyle(0xcfcfcf, 1);
    shown.forEach((row, i) => {
      if (row.state !== 'sunk') return;
      const idx = lines.findIndex((l) => l.text === this.rows[i]);
      if (idx >= 0) this.strike.fillRect(at.x + pad + 3, top + idx * LINE_H + (up ? 2 : 0) + 4, this.rows[i]!.width + 2, 1);
    });
    const plateTop = up ? top - 1 : at.y;
    const plateBottom = up ? headY + LINE_H + 5 : (lines.length > 0 ? top + lines.length * LINE_H : at.y + LINE_H + 5) + 3;
    this.plate.fillStyle(0x000000, 0.35);
    this.plate.fillRect(at.x, plateTop, Math.max(width + 6, this.goal.width + 12), plateBottom - plateTop);
  }
}
