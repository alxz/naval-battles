import Phaser from 'phaser';
import { clampScroll, RESULT_COLUMNS, RESULT_LEGEND, resultCell, scrollThumb } from '../view/arenaResults';
import type { ResultRow } from '../view/arenaResults';
import { showShip } from './ShipArt';
import type { ArtChoice } from './ShipArt';
import { paintRaw, textStyle } from './text';
import type { TextKind } from './text';

const PODIUM = 3;
const ROW_MIN = 10; // one table line (Silkscreen 8 px + 2); the real height is measured (see measureRowH)
const PLACE_COLOURS = ['#ffd84a', '#d8dde3', '#d9935a']; // gold, silver, bronze

/**
 * The arena's results (M3 step 4c; M4-10 table, your iPad test 4 Dec: the list ran out of the window).
 * The best three bots side by side with a picture of the ship; below, every bot in a table with a header
 * (PL, SHIP, CLASS, W, E, L, C, P, GOLD, HIT) and a legend line, as many lines as fit the window, scrolled with the
 * mouse wheel, by dragging the table or with the arrows next to the scroll bar.
 * Buttons: EXIT (back to a normal battle), SAVE LOG and BACK (keep watching).
 * Every text sits on whole pixels with its top left corner.
 */
export class ArenaResults {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly sub: Phaser.GameObjects.Text;
  private readonly legend: Phaser.GameObjects.Text;
  private readonly places: Phaser.GameObjects.Text[] = [];
  private readonly names: Phaser.GameObjects.Text[] = [];
  private readonly ships: Phaser.GameObjects.Image[] = [];
  private readonly heads: Phaser.GameObjects.Text[] = [];
  private readonly cols: Phaser.GameObjects.Text[] = [];
  private readonly exit: Phaser.GameObjects.Text;
  private readonly back: Phaser.GameObjects.Text;
  private readonly save: Phaser.GameObjects.Text;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly tableZone: Phaser.GameObjects.Zone;
  private readonly upZone: Phaser.GameObjects.Zone;
  private readonly downZone: Phaser.GameObjects.Zone;
  private shown = false;
  private panelRect: { x: number; y: number; w: number; h: number } | null = null;
  private width = 640;
  private height = 360;
  private rows: readonly ResultRow[] = [];
  private offset = 0;
  private visible = 1;
  private rowH = ROW_MIN;
  private shortClass = false;
  private table = { x: 0, y: 0, w: 0, h: 0, barX: 0 };
  private dragY: number | null = null;

  constructor(scene: Phaser.Scene, onExit: () => void, onBack: () => void, onSave: () => void) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(140);
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(142);
    // Catches taps on the dim background, so they do not reach the sea or the arena buttons.
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(140).setInteractive();
    this.blocker.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
    const text = (kind: TextKind, colour: string): Phaser.GameObjects.Text =>
      scene.add.text(0, 0, '', textStyle(kind, colour)).setOrigin(0, 0).setScrollFactor(0).setDepth(142);
    this.title = text('big', '#ffe066').setText('ARENA RESULTS');
    this.sub = text('small', '#cfe6f7');
    this.legend = text('small', '#8fb3cc');
    for (let i = 0; i < PODIUM; i++) {
      this.places.push(text('big', PLACE_COLOURS[i] ?? '#ffffff'));
      this.names.push(text('small', '#ffffff').setAlign('center'));
      this.ships.push(scene.add.image(0, 0, '__DEFAULT').setScrollFactor(0).setDepth(141));
    }
    for (const c of RESULT_COLUMNS) {
      this.heads.push(text('small', '#ffe066').setText(c.head).setAlign(c.right ? 'right' : 'left'));
      this.cols.push(text('small', '#cfe6f7').setAlign(c.right ? 'right' : 'left').setLineSpacing(ROW_MIN - 8));
    }
    // The table scrolls: drag it, turn the wheel over it, or tap the arrows.
    this.tableZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(143);
    this.tableZone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dragY = p.y;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragY === null || !this.shown || !p.isDown) return;
      const steps = Math.trunc((this.dragY - p.y) / this.rowH);
      if (steps !== 0) {
        this.dragY -= steps * this.rowH;
        this.scroll(steps);
      }
    });
    scene.input.on('pointerup', () => {
      this.dragY = null;
    });
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (!this.shown) return;
      const t = this.table;
      if (p.x >= t.x && p.x <= t.barX + 10 && p.y >= t.y && p.y <= t.y + t.h) this.scroll(Math.sign(dy) * 3);
    });
    const arrow = (dir: number): Phaser.GameObjects.Zone => {
      const z = scene.add.zone(0, 0, 14, 14).setOrigin(0, 0).setScrollFactor(0).setDepth(143);
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.scroll(dir * Math.max(1, this.visible - 1));
      });
      return z;
    };
    this.upZone = arrow(-1);
    this.downZone = arrow(1);
    const button = (label: string, action: () => void): Phaser.GameObjects.Text => {
      const t = scene.add
        .text(0, 0, label, { ...textStyle('main', '#1b1b1b'), backgroundColor: '#ffe066', padding: { x: 6, y: 4 } })
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(143)
        .setInteractive();
      t.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        action();
      });
      return t;
    };
    this.exit = button('EXIT', onExit);
    this.back = button('BACK', onBack);
    this.save = button('SAVE LOG', onSave);
    this.hide();
  }

  /** The window's plate (for the Christmas garland), null while closed. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.shown ? this.panelRect : null;
  }

  isShown(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  hide(): void {
    this.shown = false;
    this.dragY = null;
    for (const o of [this.g, this.bar, this.title, this.sub, this.legend, this.exit, this.back, this.save, ...this.places, ...this.names, ...this.ships, ...this.heads, ...this.cols]) o.setVisible(false);
    for (const z of [this.blocker, this.tableZone, this.upZone, this.downZone]) z.setVisible(false).disableInteractive();
  }

  /** Show the results. `art`: the ship pictures in use (0 = boxes). */
  show(rows: readonly ResultRow[], line: string, art: ArtChoice): void {
    this.shown = true;
    this.rows = rows;
    this.offset = 0;
    const w = this.width;
    const h = this.height;
    const compact = h < 300 || w < 420; // a phone or a narrow window
    const panelW = Math.min(w - 12, 460);
    const panelH = Math.min(h - 12, 380);
    const px = Math.round(w / 2 - panelW / 2);
    const py = Math.round(h / 2 - panelH / 2);
    this.panelRect = { x: px, y: py, w: panelW, h: panelH };
    this.g.clear().setVisible(true);
    this.g.fillStyle(0x000000, 0.55);
    this.g.fillRect(0, 0, w, h);
    this.g.fillStyle(0x0d2233, 0.95);
    this.g.fillRoundedRect(px, py, panelW, panelH, 8);
    this.g.lineStyle(1, 0xffe066, 0.8);
    this.g.strokeRoundedRect(px + 0.5, py + 0.5, panelW - 1, panelH - 1, 8);
    this.blocker.setPosition(0, 0).setSize(w, h).setVisible(true).setInteractive();

    centre(this.title.setVisible(true).setStyle(textStyle(compact ? 'main' : 'big', '#ffe066')), w / 2, py + 6);
    centre(this.sub.setVisible(true).setText(line), w / 2, py + (compact ? 17 : 26));

    // The podium: second, first, third from left to right (the winner in the middle, a little higher). Only place, ship and name:
    // the numbers are in the table.
    const colW = Math.floor(panelW / PODIUM);
    const order = [1, 0, 2];
    const top = py + (compact ? 28 : 40);
    const shipY = top + (compact ? 24 : 34);
    order.forEach((rank, col) => {
      const row = rows[rank];
      const cx = px + colW * col + colW / 2;
      const lift = rank === 0 ? (compact ? 2 : 4) : 0;
      const place = this.places[rank];
      const name = this.names[rank];
      const image = this.ships[rank];
      if (!row || !place || !name || !image) {
        place?.setVisible(false);
        name?.setVisible(false);
        image?.setVisible(false);
        return;
      }
      place.setVisible(true).setText(row.roman).setStyle(textStyle('main', PLACE_COLOURS[rank] ?? '#fff'));
      place.setPosition(Math.round(cx - colW / 2 + 8), Math.round(top - lift));
      showShip(image, row.shipClass, rank === 0 ? 'player' : 'enemy', art, true, 0, 0, Math.PI / 4, compact ? 0.5 : 0.75);
      image.setVisible(true).setPosition(Math.round(cx), Math.round(shipY - lift));
      centre(name.setVisible(true).setText(`#${row.number} ${row.name}\n${row.wins} won  ${row.captures} taken  ${Math.round(row.gold)}g`), cx, shipY + (compact ? 16 : 26));
    });

    // The table of all ships.
    // M4d-4 (your test 4 Dec: the long list reached the buttons): measure how high a table line really is in this font and use it.
    this.rowH = this.measureRowH();
    const ROW_H = this.rowH;
    const tableTop = shipY + (compact ? 38 : 52);
    const by = py + panelH - (compact ? 20 : 26);
    centre(this.legend.setVisible(true).setText(RESULT_LEGEND), w / 2, tableTop);
    const headY = tableTop + ROW_H + 2;
    const rowsY = headY + ROW_H + 2;
    this.visible = Math.max(1, Math.floor((by - 6 - rowsY) / ROW_H));
    const tableX = px + 10;
    const barX = px + panelW - 12;
    // Measure every column with all its lines, then shorten the classes if the table is too wide.
    const place = (short: boolean): number => {
      this.shortClass = short;
      let x = tableX;
      RESULT_COLUMNS.forEach((c, i) => {
        const col = this.cols[i]!;
        const head = this.heads[i]!;
        col.setText(rows.map((r) => this.cell(r, c.key)).join('\n'));
        const cw = Math.max(col.width, head.width);
        const cellX = Math.round(c.right ? x + cw : x);
        head.setData('x', cellX);
        col.setData('x', cellX);
        x += cw + (compact ? 5 : 8);
      });
      return x;
    };
    if (place(false) > barX - 4) place(true);
    RESULT_COLUMNS.forEach((c, i) => {
      const head = this.heads[i]!;
      const x = head.getData('x') as number;
      head.setVisible(true).setOrigin(c.right ? 1 : 0, 0).setPosition(x, headY);
      this.cols[i]!.setVisible(true).setOrigin(c.right ? 1 : 0, 0).setPosition(x, rowsY);
    });
    this.table = { x: tableX, y: rowsY, w: barX - tableX, h: this.visible * ROW_H, barX };
    this.g.lineStyle(1, 0xffe066, 0.35);
    this.g.lineBetween(tableX, headY + ROW_H, barX + 6, headY + ROW_H);
    const scrolls = rows.length > this.visible;
    this.tableZone.setPosition(tableX, rowsY).setSize(barX - tableX, this.visible * ROW_H).setVisible(true);
    if (scrolls) {
      this.tableZone.setInteractive();
      this.upZone.setPosition(barX - 5, headY - 2).setVisible(true).setInteractive();
      this.downZone.setPosition(barX - 5, rowsY + this.visible * ROW_H).setVisible(true).setInteractive();
    }
    this.fillRows();

    // EXIT, SAVE LOG, BACK in a row, centred.
    const row = [this.exit, this.save, this.back];
    const gap = 12;
    let bx = Math.round(w / 2 - (row.reduce((sum, b) => sum + b.width, 0) + gap * (row.length - 1)) / 2);
    for (const b of row) {
      b.setVisible(true).setPosition(bx, Math.round(by));
      bx += Math.round(b.width) + gap;
    }
  }

  /** The real distance between two table lines: the font's own line height plus the spacing, never less than ROW_MIN. */
  private measureRowH(): number {
    const probe = this.cols[0]!;
    const keep = probe.text;
    probe.setLineSpacing(0).setText('A');
    const one = probe.height;
    probe.setText('A\nA');
    const step = probe.height - one;
    probe.setText(keep);
    const rowH = Math.max(ROW_MIN, Math.ceil(step));
    for (const c of this.cols) c.setLineSpacing(rowH - step);
    return rowH;
  }

  private cell(r: ResultRow, key: string): string {
    const v = resultCell(r, key);
    return key === 'class' && this.shortClass ? v.slice(0, 4) : v;
  }

  private scroll(steps: number): void {
    const next = clampScroll(this.offset + steps, this.rows.length, this.visible);
    if (next === this.offset) return;
    this.offset = next;
    this.fillRows();
  }

  /** The visible slice of the table and the scroll bar. */
  private fillRows(): void {
    const slice = this.rows.slice(this.offset, this.offset + this.visible);
    RESULT_COLUMNS.forEach((c, i) => paintRaw(this.cols[i]!, slice.map((r) => this.cell(r, c.key)).join('\n')));
    const t = this.table;
    this.bar.clear().setVisible(true);
    if (this.rows.length <= this.visible) return;
    const thumb = scrollThumb(this.offset, this.rows.length, this.visible, t.h);
    this.bar.fillStyle(0x0a1824, 1).fillRect(t.barX, t.y, 4, t.h);
    this.bar.fillStyle(0xffe066, 0.9).fillRect(t.barX, t.y + thumb.top, 4, thumb.h);
    // the arrows above and below the bar
    this.bar.fillStyle(0xffe066, this.offset > 0 ? 1 : 0.3);
    this.bar.fillTriangle(t.barX - 2, t.y - 4, t.barX + 6, t.y - 4, t.barX + 2, t.y - 9);
    const end = t.y + t.h;
    this.bar.fillStyle(0xffe066, this.offset + this.visible < this.rows.length ? 1 : 0.3);
    this.bar.fillTriangle(t.barX - 2, end + 4, t.barX + 6, end + 4, t.barX + 2, end + 9);
  }
}

/** Put a text (origin top left) centred on x, on whole pixels. */
function centre(t: Phaser.GameObjects.Text, x: number, y: number): void {
  t.setPosition(Math.round(x - t.width / 2), Math.round(y));
}
