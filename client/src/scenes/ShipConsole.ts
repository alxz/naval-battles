import type Phaser from 'phaser';
import { iconSize } from '../view/boardingIcons';
import { cardColumns } from '../view/shipConsole';
import type { CardCell, ShipCard } from '../view/shipConsole';
import { makeIconTextures } from './iconTextures';
import { snap, textStyle } from './text';

const DEPTH = 138;
const GOLD = '#ffe066';
const LABEL = '#9fc4e0';
const VALUE = '#ffffff';
const GREY = '#6f8294';
const ICON_BOX = 12; // the widest picture
const GAP = 4;

/**
 * M4f-2 (your note 6 Dec) / M4c-3 (your note 7 Dec): the ship card, a window with what is aboard as a compact table:
 * a picture, a name and a number for every kind of thing, in as few columns as the screen needs to show it all. The scene
 * gives the card (view/shipConsole.ts) and pauses Solo while it is open. A tap anywhere, I or ESC closes it.
 */
export class ShipConsole {
  private readonly scene: Phaser.Scene;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly title: Phaser.GameObjects.Text;
  private readonly close: Phaser.GameObjects.Text;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly images: Phaser.GameObjects.Image[] = [];
  private shown = false;
  private width = 640;
  private height = 360;
  private card: ShipCard | null = null;
  private touch = false;

  private page = 0; // M4c-5c: a phone with 16 px letters shows the card in pages; a tap goes on, the last tap closes
  private pages = 1;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    this.scene = scene;
    makeIconTextures(scene);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(DEPTH);
    this.blocker.on('pointerdown', () => {
      if (!this.shown) return;
      if (this.page < this.pages - 1) {
        this.page++;
        this.draw();
      } else onClose();
    });
    this.title = scene.add.text(0, 0, 'SHIP', textStyle('big', GOLD)).setOrigin(0.5, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.close = scene.add.text(0, 0, 'TAP TO CLOSE', textStyle('small', '#ffe9a8')).setOrigin(0.5, 0).setScrollFactor(0).setDepth(DEPTH + 1);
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

  /** Open the window (or refresh it). `touch`: the closing hint says TAP; a computer says I OR CLICK. */
  show(card: ShipCard, touch: boolean): void {
    this.shown = true;
    this.page = 0;
    this.card = card;
    this.touch = touch;
    this.draw();
  }

  /** 13c (your test 12 Dec): the open card follows the ship (in port the stores fill up before your eyes): same page, new numbers. */
  refresh(card: ShipCard): void {
    if (!this.shown) return;
    if (this.card && JSON.stringify(card) === JSON.stringify(this.card)) return;
    this.card = card;
    this.draw();
  }

  hide(): void {
    this.shown = false;
    this.g.clear().setVisible(false);
    this.blocker.disableInteractive();
    this.title.setVisible(false);
    this.close.setVisible(false);
    for (const t of this.texts) t.setVisible(false);
    for (const i of this.images) i.setVisible(false);
  }

  private textAt = 0;
  private imageAt = 0;

  private text(s: string, kind: 'small' | 'main' | 'big', colour: string, x: number, y: number, rightAligned = false): Phaser.GameObjects.Text {
    let t = this.texts[this.textAt];
    if (!t) {
      t = this.scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 1);
      this.texts.push(t);
    }
    this.textAt++;
    t.setStyle(textStyle(kind, colour));
    t.setText(s).setOrigin(rightAligned ? 1 : 0, 0).setVisible(true);
    snap(t, x, y);
    return t;
  }

  private image(key: string, x: number, y: number, tint: number | null): void {
    let im = this.images[this.imageAt];
    if (!im) {
      im = this.scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
      this.images.push(im);
    }
    this.imageAt++;
    im.setTexture(key).setVisible(true).setPosition(Math.round(x), Math.round(y));
    if (tint === null) im.clearTint();
    else im.setTint(tint);
  }

  /** The width of the widest of these words, measured with the real font. */
  private widest(words: readonly string[], kind: 'small' | 'main' | 'big'): number {
    const probe = this.scene.add.text(0, 0, '', textStyle(kind)).setVisible(false);
    let w = 0;
    for (const s of words) w = Math.max(w, probe.setText(s).width);
    probe.destroy();
    return Math.ceil(w);
  }

  private draw(): void {
    const card = this.card;
    if (!card) return;
    const w = this.width;
    const h = this.height;
    const low = h < 300;
    const cells: CardCell[] = card.sections.flatMap((s) => s.cells);
    // M4c-5b (your iPhone test): the card fills the screen and uses the biggest letters that hold everything: 16 px, then 8 px,
    // then the narrow 8 px font (a phone, or a window that is not tall).
    interface Level { kind: 'small' | 'main' | 'big'; rowH: number; titleH: number; secTitleH: number; noteH: number; footH: number; title: 'main' | 'big' }
    const levels: Level[] = low
      ? [
          { kind: 'big', rowH: 19, titleH: 22, secTitleH: 12, noteH: 0, footH: 12, title: 'big' },
          { kind: 'main', rowH: 13, titleH: 20, secTitleH: 12, noteH: 0, footH: 12, title: 'big' },
          { kind: 'small', rowH: 12, titleH: 12, secTitleH: 11, noteH: 0, footH: 14, title: 'main' },
        ]
      : [{ kind: 'main', rowH: 14, titleH: 26, secTitleH: 14, noteH: 12, footH: 22, title: 'big' }];
    const noteWidest = (lv: Level): number => (lv.noteH > 0 ? this.widest(card.sections.map((s) => s.note ?? ''), 'small') : 0);
    const plan = (lv: Level): { cols: number; cellW: number; need: number } => {
      const labelW = this.widest(cells.map((c) => c.label), lv.kind);
      const valueW = this.widest(cells.map((c) => c.value), lv.kind);
      const cellW = ICON_BOX + GAP + labelW + 8 + valueW + 12;
      const maxCols = cardColumns(w, cellW);
      const heightFor = (cols: number): number =>
        lv.titleH + lv.footH + 8 + card.sections.reduce((sum, s) => sum + lv.secTitleH + Math.ceil(s.cells.length / cols) * lv.rowH + (s.note && lv.noteH > 0 ? lv.noteH : 0) + 4, 0);
      let cols = 1;
      while (cols < maxCols && heightFor(cols) > h - 4) cols++;
      return { cols, cellW, need: heightFor(cols) };
    };
    let lv = levels[levels.length - 1]!;
    let pl = plan(lv);
    let secs = card.sections;
    this.pages = 1;
    // M4c-5c (your note 7 Dec: still too small): on a phone first try 16 px letters in up to three pages, whole sections each.
    let paged = false;
    if (low) {
      const big = levels[0]!;
      const labelW = this.widest(cells.map((c) => c.label), big.kind);
      const valueW = this.widest(cells.map((c) => c.value), big.kind);
      const cellW = ICON_BOX + GAP + labelW + 8 + valueW + 12;
      const cols = cardColumns(w, cellW);
      const room = h - 4 - big.titleH - big.footH - 8;
      const secH = (sec: (typeof card.sections)[number]): number => big.secTitleH + Math.ceil(sec.cells.length / cols) * big.rowH + 4;
      const pgs: (typeof card.sections)[] = [];
      let cur: typeof card.sections = [];
      let used = 0;
      let fits = true;
      for (const sec of card.sections) {
        if (secH(sec) > room) fits = false;
        if (cur.length > 0 && used + secH(sec) > room) {
          pgs.push(cur);
          cur = [];
          used = 0;
        }
        cur.push(sec);
        used += secH(sec);
      }
      if (cur.length > 0) pgs.push(cur);
      if (fits && pgs.length <= 3) {
        paged = true;
        lv = big;
        pl = { cols, cellW, need: h - 4 };
        this.pages = pgs.length;
        this.page = Math.min(this.page, pgs.length - 1);
        secs = pgs[this.page]!;
      }
    }
    if (!paged) {
      for (const cand of levels) {
        const c = plan(cand);
        if (c.need <= h - 4) {
          lv = cand;
          pl = c;
          break;
        }
      }
    }
    const { kind, rowH, titleH, secTitleH, noteH, footH } = lv;
    const { cols, cellW } = pl;
    const noteW = noteWidest(lv);
    const panelW = low ? w - 4 : Math.min(w - 8, Math.max(cols * cellW, noteW) + 24);
    const panelH = low ? h - 4 : Math.min(h - 8, pl.need);
    const px = Math.round(w / 2 - panelW / 2);
    const py = Math.round(h / 2 - panelH / 2);
    void footH;
    this.textAt = 0;
    this.imageAt = 0;
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.4).fillRect(0, 0, w, h);
    g.fillStyle(0x0d2233, 0.94).fillRoundedRect(px, py, panelW, panelH, 8);
    g.lineStyle(1, 0xffe066, 0.8).strokeRoundedRect(px + 0.5, py + 0.5, panelW - 1, panelH - 1, 8);
    this.blocker.setPosition(0, 0).setSize(w, h);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, w, h);
    this.title.setText(card.title).setStyle(textStyle(lv.title, GOLD));
    this.title.setPosition(Math.round(w / 2), py + (low ? 3 : 7)).setVisible(true);
    const x0 = px + Math.round((panelW - cols * cellW) / 2) + 6;
    let y = py + titleH + 4;
    for (const s of secs) {
      this.text(s.title, lv.kind === 'big' ? 'main' : 'small', GOLD, px + 12, y);
      g.fillStyle(0xffe066, 0.35).fillRect(px + 12, y + secTitleH - 3, panelW - 24, 1);
      y += secTitleH;
      s.cells.forEach((c, i) => {
        const cx = x0 + (i % cols) * cellW;
        const cy = y + Math.floor(i / cols) * rowH;
        const size = iconSize(c.icon);
        this.image(`bi-${c.icon}`, cx + (ICON_BOX - size.w) / 2, cy + Math.round((rowH - 2 - size.h) / 2), c.dim ? 0x6f8294 : null);
        const ty = cy + Math.round((rowH - (kind === 'big' ? 16 : 8)) / 2) - (kind === 'big' ? 0 : low ? 0 : -1);
        this.text(c.label, kind, c.dim ? GREY : LABEL, cx + ICON_BOX + GAP, ty);
        this.text(c.value, kind, c.dim ? GREY : VALUE, cx + cellW - 12, ty, true);
      });
      y += Math.ceil(s.cells.length / cols) * rowH;
      if (s.note && noteH > 0) {
        this.text(s.note, 'small', GREY, px + 12, y);
        y += noteH;
      }
      y += 4;
    }
    for (let i = this.textAt; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
    for (let i = this.imageAt; i < this.images.length; i++) this.images[i]?.setVisible(false);
    this.close.setText(this.pages > 1 && this.page < this.pages - 1 ? `TAP: NEXT ${this.page + 1}/${this.pages}` : this.touch ? 'TAP TO CLOSE' : 'I OR CLICK TO CLOSE');
    this.close.setPosition(Math.round(w / 2), py + panelH - (low ? 10 : 17)).setVisible(true);
  }
}
