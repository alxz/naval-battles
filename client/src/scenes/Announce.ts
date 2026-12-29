import Phaser from 'phaser';
import type { TableRow } from '../sim/captainGoals';
import { paint, textStyle } from './text';
import { shown, tr } from '../view/lang';
import type { TextKind } from './text';

/**
 * MP-13: the message in the middle of the screen when a captain of a LAN game reaches his goal (the developer's decision of 11 Dec):
 * who and what, and the table of points of people and bots under it. It closes by itself after `SECONDS` or by a click on X.
 * The same text goes to the battle log (SeaScene does that). Pure drawing: it is given the lines and the rows.
 */
export const ANNOUNCE_SECONDS = 10;
const DEPTH = 215;
const PANEL = 0x2a1d12;
const EDGE = 0xc9a35a;
const GOLD = '#ffe066';
const PALE = '#e8f2fa';
const MINE = '#9be89a';
const MAX_ROWS = 10;

export class Announce {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;
  private readonly head: Phaser.GameObjects.Text[] = [];
  private readonly cells: Phaser.GameObjects.Text[][] = []; // [row][name, points, sunk, goals]
  private width = 640;
  private height = 400;
  private left = 0; // seconds left; 0 = closed
  private rows: TableRow[] = [];
  private mine = '';
  private closeBox = { x: 0, y: 0, w: 14, h: 14 };

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    const text = (kind: TextKind, colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 0.1).setVisible(false);
    this.title = text('main', GOLD).setOrigin(0.5, 0);
    this.line = text('small', PALE).setOrigin(0.5, 0).setAlign('center');
    for (const label of ['POINTS', 'SUNK', 'GOALS']) this.head.push(text('small', '#c9bfa3').setOrigin(1, 0).setText(tr(label)));
    this.head.unshift(text('small', '#c9bfa3').setText(tr('CAPTAIN')));
    for (let i = 0; i < MAX_ROWS; i++) {
      const row = [text('small', PALE), text('small', PALE).setOrigin(1, 0), text('small', PALE).setOrigin(1, 0), text('small', PALE).setOrigin(1, 0)];
      this.cells.push(row);
    }
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  isOpen(): boolean {
    return this.left > 0;
  }

  /** Show the message; `mine` is the name of this screen's captain (his row is green). */
  show(title: string, line: string, rows: TableRow[], mine: string): void {
    this.left = ANNOUNCE_SECONDS;
    this.rows = rows.slice(0, MAX_ROWS);
    this.mine = mine;
    this.title.setText(shown(title));
    this.line.setText(shown(line));
  }

  close(): void {
    this.left = 0;
    this.hide();
  }

  /** A click: true when it hit the X (the panel closes and the click is used up). */
  press(x: number, y: number): boolean {
    if (this.left <= 0) return false;
    const b = this.closeBox;
    if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) {
      this.close();
      return true;
    }
    return false;
  }

  private hide(): void {
    this.g.clear().setVisible(false);
    this.title.setVisible(false);
    this.line.setVisible(false);
    for (const t of this.head) t.setVisible(false);
    for (const r of this.cells) for (const t of r) t.setVisible(false);
  }

  update(seconds: number): void {
    if (this.left <= 0) return;
    this.left -= seconds;
    if (this.left <= 0) return this.hide();
    const w = Math.min(this.width - 16, 320);
    const small = this.height < 300;
    const rowH = small ? 11 : 13;
    const h = 22 + (this.line.height || 12) + 8 + rowH * (this.rows.length + 1) + 12;
    const x = Math.round((this.width - w) / 2);
    const y = Math.round(Math.max(4, (this.height - h) * 0.35));
    this.closeBox = { x: x + w - 18, y: y + 4, w: 14, h: 14 };
    const g = this.g.clear().setVisible(true);
    g.fillStyle(PANEL, 0.96).fillRoundedRect(x, y, w, h, 6);
    g.lineStyle(2, EDGE, 1).strokeRoundedRect(x, y, w, h, 6);
    const c = this.closeBox;
    g.lineStyle(2, 0xe8d4a0, 1).lineBetween(c.x + 2, c.y + 2, c.x + c.w - 2, c.y + c.h - 2).lineBetween(c.x + c.w - 2, c.y + 2, c.x + 2, c.y + c.h - 2); // the X
    paint(this.title, 'GOAL REACHED!').setPosition(x + w / 2, y + 6).setVisible(true);
    this.line.setWordWrapWidth(w - 24);
    this.line.setPosition(x + w / 2, y + 22).setVisible(true);
    let ty = Math.round(y + 22 + this.line.height + 8);
    const cols = { name: x + 8, points: x + w - 80, sunk: x + w - 44, goals: x + w - 10 };
    const place = (t: Phaser.GameObjects.Text, cx: number): void => void t.setPosition(cx, ty).setVisible(true);
    place(this.head[0]!, cols.name);
    place(this.head[1]!, cols.points);
    place(this.head[2]!, cols.sunk);
    place(this.head[3]!, cols.goals);
    ty += rowH;
    this.cells.forEach((row, i) => {
      const r = this.rows[i];
      if (!r) return void row.forEach((t) => t.setVisible(false));
      const colour = r.name === this.mine ? MINE : r.human ? GOLD : PALE;
      paint(row[0]!, `${r.rank}. ${r.name.length > 16 ? r.name.slice(0, 16) : r.name}`, colour);
      paint(row[1]!, r.points % 1 === 0 ? String(r.points) : r.points.toFixed(1), colour);
      paint(row[2]!, String(r.sinks), colour);
      paint(row[3]!, r.human ? String(r.goals) : '-', colour);
      place(row[0]!, cols.name);
      place(row[1]!, cols.points);
      place(row[2]!, cols.sunk);
      place(row[3]!, cols.goals);
      ty += rowH;
    });
  }
}
