import type Phaser from 'phaser';
import { iconSize } from '../view/boardingIcons';
import { cardColumns } from '../view/shipConsole';
import type { CardCell, ShipCard } from '../view/shipConsole';
import { onTap } from './tapZone';
import { charWidth, messageSize, setMessageSize } from '../view/messageSize';
import { makeIconTextures } from './iconTextures';
import { INK, drawScroll } from './scrollPaper';
import { snap, textStyle } from './text';
import { shown } from '../view/lang';

const DEPTH = 138;
const LABEL = '#6a4a20';
const GREY = '#9a8660';
const ICON_BOX = 12; // the widest picture
const GAP = 4;

/**
 * M4f-2 (your note 6 Dec) / M4c-3 (your note 7 Dec): the ship card, a window with what is aboard as a compact table:
 * a picture, a name and a number for every kind of thing, in as few columns as the screen needs to show it all. The scene
 * gives the card (view/shipConsole.ts) and pauses Solo while it is open. A tap anywhere, the X, I or ESC closes it.
 * Your wish 22 Dec: a parchment scroll like the other windows, with the same [a]:A switch for the letters.
 */
export class ShipConsole {
  private readonly scene: Phaser.Scene;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly title: Phaser.GameObjects.Text;
  private readonly close: Phaser.GameObjects.Text;
  private readonly sizeText: Phaser.GameObjects.Text;
  private readonly cross: Phaser.GameObjects.Text;
  private readonly sizeZone: Phaser.GameObjects.Zone;
  private readonly closeZone: Phaser.GameObjects.Zone;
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
    onTap(scene, this.blocker, () => {
      if (!this.shown) return;
      if (this.page < this.pages - 1) {
        this.page++;
        this.draw();
      } else onClose();
    });
    this.title = scene.add.text(0, 0, 'SHIP', textStyle('big', INK.title)).setOrigin(0.5, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.close = scene.add.text(0, 0, 'TAP TO CLOSE', textStyle('small', LABEL)).setOrigin(0.5, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.sizeText = scene.add.text(0, 0, '', textStyle('main', INK.title)).setScrollFactor(0).setDepth(DEPTH + 1);
    this.cross = scene.add.text(0, 0, 'X', textStyle('main', '#fff4d0')).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH + 1);
    const zone = (press: () => void): Phaser.GameObjects.Zone => {
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(DEPTH + 2);
      z.on('pointerdown', () => {
        if (this.shown) press();
      });
      return z;
    };
    this.sizeZone = zone(() => {
      setMessageSize(messageSize() === 'large' ? 'normal' : 'large');
      this.page = 0;
      this.draw();
    });
    this.closeZone = zone(onClose);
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
    this.sizeText.setVisible(false);
    this.cross.setVisible(false);
    this.sizeZone.disableInteractive();
    this.closeZone.disableInteractive();
    for (const t of this.texts) t.setVisible(false);
    for (const i of this.images) i.setVisible(false);
  }

  private textAt = 0;
  private imageAt = 0;

  private text(s: string, px: number, colour: string, x: number, y: number, rightAligned = false): Phaser.GameObjects.Text {
    let t = this.texts[this.textAt];
    if (!t) {
      t = this.scene.add.text(0, 0, '', textStyle('small', colour)).setScrollFactor(0).setDepth(DEPTH + 1);
      this.texts.push(t);
    }
    this.textAt++;
    t.setStyle({ ...textStyle('small', colour), fontSize: `${px}px` });
    t.setText(shown(s)).setOrigin(rightAligned ? 1 : 0, 0).setVisible(true);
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
  private widest(words: readonly string[], px: number): number {
    const probe = this.scene.add.text(0, 0, '', { ...textStyle('small'), fontSize: `${px}px` }).setVisible(false);
    let w = 0;
    for (const s of words) w = Math.max(w, probe.setText(shown(s)).width);
    probe.destroy();
    return Math.ceil(w) || Math.ceil(charWidth(px));
  }

  private draw(): void {
    const card = this.card;
    if (!card) return;
    const w = this.width;
    const h = this.height;
    const low = h < 320; // a phone: the whole screen, a low head
    const cells: CardCell[] = card.sections.flatMap((s) => s.cells);
    const head = low ? 28 : 42;
    const foot = low ? 22 : 28;
    const room = h - 4 - head - foot;
    // The letters you chose; too big for this screen (a section alone does not fit a page, or more than three pages): the small ones.
    const sizes = messageSize() === 'large' ? [16, 8] : [8];
    let px = 8;
    let rowH = 13;
    let secH = 13;
    let cols = 1;
    let cellW = 100;
    let noteH = 0;
    let pages: ShipCard['sections'][] = [];
    for (const size of sizes) {
      px = size;
      rowH = px === 16 ? 19 : 13;
      secH = px === 16 ? 20 : 13;
      noteH = low ? 0 : 12;
      cellW = ICON_BOX + GAP + this.widest(cells.map((c) => c.label), px) + 10 + this.widest(cells.map((c) => c.value), px) + 14;
      cols = cardColumns(w - 8, cellW);
      const tall = (sec: ShipCard['sections'][number]): number => secH + Math.ceil(sec.cells.length / cols) * rowH + (sec.note ? noteH : 0) + 3;
      pages = [];
      let cur: ShipCard['sections'] = [];
      let used = 0;
      let fits = true;
      for (const sec of card.sections) {
        if (tall(sec) > room) fits = false;
        if (cur.length > 0 && used + tall(sec) > room) {
          pages.push(cur);
          cur = [];
          used = 0;
        }
        cur.push(sec);
        used += tall(sec);
      }
      if (cur.length > 0) pages.push(cur);
      if (fits && pages.length <= 3 && cellW <= w - 28) break;
    }
    this.pages = pages.length;
    this.page = Math.min(this.page, this.pages - 1);
    const secs = pages[this.page] ?? [];
    const noteW = noteH > 0 ? this.widest(card.sections.map((s) => s.note ?? ''), 8) : 0;
    const used = secs.reduce((sum, s) => sum + secH + Math.ceil(s.cells.length / cols) * rowH + (s.note ? noteH : 0) + 3, 0);
    const panelW = low ? w - 4 : Math.min(w - 8, Math.max(cols * cellW, noteW, 280) + 32);
    const panelH = low ? h - 4 : Math.min(h - 4, head + (this.pages > 1 ? room : used) + foot);
    const left = Math.round(w / 2 - panelW / 2);
    const top = Math.round(h / 2 - panelH / 2);
    this.textAt = 0;
    this.imageAt = 0;
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.4).fillRect(0, 0, w, h);
    drawScroll(g, left, top, panelW, panelH, -1, 7);
    this.blocker.setPosition(0, 0).setSize(w, h);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, w, h);
    this.title.setText(shown(card.title)).setStyle(textStyle(low ? 'main' : 'big', INK.title));
    this.title.setPosition(Math.round(w / 2), top + (low ? 11 : 15)).setVisible(true);
    const headY = top + (low ? 11 : 19);
    this.sizeText.setText(messageSize() === 'large' ? 'a:[A]' : '[a]:A').setPosition(left + 16, headY).setVisible(true);
    this.sizeZone.setPosition(left + 8, headY - 10).setSize(60, 28).setInteractive({ useHandCursor: true });
    const cx0 = left + panelW - 23;
    g.fillStyle(0x8a2a1a, 1).fillRect(cx0 - 8, headY - 4, 16, 16).lineStyle(1, 0x4a140c, 1).strokeRect(cx0 - 7.5, headY - 3.5, 15, 15);
    this.cross.setPosition(cx0 + 1, headY + 5).setVisible(true);
    this.closeZone.setPosition(cx0 - 18, headY - 10).setSize(36, 28).setInteractive({ useHandCursor: true });
    const x0 = left + Math.max(10, Math.round((panelW - cols * cellW) / 2) + 4);
    let y = top + head;
    for (const s of secs) {
      g.fillStyle(0xc9ac72, 0.75).fillRect(left + 12, y - 1, panelW - 24, secH);
      this.text(s.title, px, INK.title, left + 16, y + (px === 16 ? -1 : 1));
      y += secH + 1;
      s.cells.forEach((c, i) => {
        const cx = x0 + (i % cols) * cellW;
        const cy = y + Math.floor(i / cols) * rowH;
        const size = iconSize(c.icon);
        // the pictures are light: each stands on a small dark stamp
        g.fillStyle(0x4a3418, c.dim ? 0.45 : 1).fillRect(cx - 1, cy + Math.round((rowH - 1 - 13) / 2), ICON_BOX + 2, 13);
        this.image(`bi-${c.icon}`, cx + (ICON_BOX - size.w) / 2, cy + Math.round((rowH - size.h) / 2), c.dim ? 0x8a96a0 : null);
        const ty = cy + Math.round((rowH - px) / 2) - (px === 16 ? 2 : 1);
        this.text(c.label, px, c.dim ? GREY : LABEL, cx + ICON_BOX + GAP, ty);
        this.text(c.value, px, c.dim ? GREY : INK.plain, cx + cellW - 12, ty, true);
        if (c.share !== undefined) {
          const bar = { x: cx + ICON_BOX + GAP, y: cy + rowH - 2, w: cellW - 12 - ICON_BOX - GAP };
          const share = Math.max(0, Math.min(1, c.share));
          g.fillStyle(0x4a3418, 0.35).fillRect(bar.x, bar.y, bar.w, 2);
          g.fillStyle(share > 0.5 ? 0x2f7d3a : share > 0.3 ? 0xb06a10 : 0xa02a1a, 1).fillRect(bar.x, bar.y, Math.round(bar.w * share), 2);
        }
      });
      y += Math.ceil(s.cells.length / cols) * rowH;
      if (s.note && noteH > 0) {
        this.text(s.note, 8, GREY, left + 16, y + 1);
        y += noteH;
      }
      y += 2;
    }
    for (let i = this.textAt; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
    for (let i = this.imageAt; i < this.images.length; i++) this.images[i]?.setVisible(false);
    this.close.setText(shown(this.pages > 1 && this.page < this.pages - 1 ? `${this.touch ? 'TAP' : 'CLICK'}: NEXT ${this.page + 1}/${this.pages}` : this.touch ? 'TAP TO CLOSE' : 'I OR CLICK TO CLOSE'));
    this.close.setPosition(Math.round(w / 2), top + panelH - (low ? 20 : 22)).setVisible(true);
  }
}
