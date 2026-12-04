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
    const pad = this.touch ? 0 : 4;
    const mark = this.expanded ? '[-]' : '[+]';
    paint(this.goal.setVisible(true), `${goalText !== '' ? goalText : rosterSummary(rows)} ${mark}`, goalText !== '' ? '#ffe066' : '#cfe6f7').setPosition(at.x + pad, at.y + 2);
    this.headZone.setPosition(at.x, at.y).setSize(this.goal.width + 12, LINE_H + 6);
    if (!this.headZone.input?.enabled) this.headZone.setInteractive();
    let y = at.y + LINE_H + 5;
    let width = this.goal.width + pad;
    if (!this.expanded) {
      this.summary.setVisible(false);
      this.purse.setVisible(false);
      for (const r of this.rows) r.setVisible(false);
    } else {
      paint(this.purse.setVisible(purse !== ''), purse).setPosition(at.x + pad, y);
      if (purse !== '') {
        y += LINE_H + 1;
        width = Math.max(width, this.purse.width + pad);
      }
      paint(this.summary.setVisible(true), rosterSummary(rows)).setPosition(at.x + pad, y);
      y += LINE_H + 1;
      const shown = rows.slice(0, MAX_ROWS);
      const top = y;
      shown.forEach((row, i) => {
        const text = this.rows[i]!;
        paint(text.setVisible(true), `${row.name}${row.state === 'unknown' ? ' ?' : ''}${hat(row.id) && row.state !== 'unknown' ? ' *' : ''}`, COLOURS[row.state]).setPosition(at.x + pad + 4, top + i * LINE_H);
        width = Math.max(width, text.width + 4 + pad);
      });
      for (let i = shown.length; i < MAX_ROWS; i++) this.rows[i]!.setVisible(false);
      y = top + shown.length * LINE_H;
      this.strike.fillStyle(0xcfcfcf, 1);
      shown.forEach((row, i) => {
        if (row.state === 'sunk') this.strike.fillRect(at.x + pad + 3, top + i * LINE_H + 4, this.rows[i]!.width + 2, 1);
      });
    }
    this.plate.fillStyle(0x000000, 0.35);
    this.plate.fillRect(at.x, at.y, Math.max(width + 6, this.goal.width + 12), y - at.y + 3);
  }
}
