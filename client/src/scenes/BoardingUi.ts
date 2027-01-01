import Phaser from 'phaser';
import { drawScroll, INK } from './scrollPaper';
import { MAX_H_SHARE, messageSize, setMessageSize, stepMessageSize, toastBox } from '../view/messageSize';
import { scrolled } from '../view/infoCardLayout';
import { FONT_MAIN, FONT_SMALL } from './text';
import { flagWave, hintPlace, shutChoice } from '../view/boardingUi';
import type { Box, BoardHint, BoardingBar, ChoiceNote, PlunderWindow, ShipToast } from '../view/boardingUi';
import type { PrizeChoice } from '../sim/types';
import { shown } from '../view/lang';
import { paint, paintRaw, textStyle } from './text';
import type { TextKind } from './text';

/**
 * M4-4: everything the player sees of boarding.
 *   - the hint under your ship: "G: BOARD SLOOP" (a button on touch screens), or what to do first (CLOSE IN, SLOW DOWN);
 *   - the fight bar at the top: "BOARDING 34 vs 12  2/6" with a split bar;
 *   - the plunder window: TAKE THE SHIP / SEND AS PRIZE / SINK IT / LET IT GO (keys 1..4, or tap).
 * The scene decides what to show (view/boardingUi.ts) and what the buttons do. Plates are drawn only when something changes.
 */
const HINT_TOP = 22; // UI-10: the hint of the key G stands under the row of icons
const FLAG_W = 14; // the flag pictures are 14 x 10
const FLAG_H = 10;

export class BoardingUi {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly hintText: Phaser.GameObjects.Text;
  private readonly hintHit: Phaser.GameObjects.Zone;
  private readonly barText: Phaser.GameObjects.Text;
  private readonly title: Phaser.GameObjects.Text;
  private readonly info: Phaser.GameObjects.Text;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly notes: Phaser.GameObjects.Text[] = [];
  private readonly hits: Phaser.GameObjects.Zone[] = [];
  private readonly top: Phaser.GameObjects.Graphics; // crosses over the loser's flag (above the flag pictures)
  private readonly cloth: Phaser.GameObjects.Image[][] = [[], []]; // M4-10: each flag as 14 one-pixel columns that wave
  private wave: { wx: number; lx: number; fy: number; fs: number } | null = null;
  private readonly noteLines: Phaser.GameObjects.Text[] = [];
  private readonly toastTitle: Phaser.GameObjects.Text;
  private readonly toastLine: Phaser.GameObjects.Text;
  private readonly toastSwitch: Phaser.GameObjects.Text; // LS-5b: [a: A]
  private readonly toastSwitchHit: Phaser.GameObjects.Zone;
  private readonly toastZone: Phaser.GameObjects.Zone; // LS-7: a long message scrolls (wheel, finger drag)
  private toastOffset = 0;
  private toastLines = 0;
  private toastFit = 0;
  private toastRowH = 10;
  private toastRect = { x: 0, y: 0, w: 0, h: 0 };
  private toastSlot: 'top' | 'bottom' = 'top'; // HC-5
  private toastDragY: number | null = null;
  private toastTextKey = '';
  /** LS-7: set by a touch, a drag or the wheel on the message; the scene keeps the message up while it is read (read it with takeToastTouch). */
  private toastTouch = false;
  private readonly toastCloseText: Phaser.GameObjects.Text; // LS-8: the X of a message
  private readonly toastCloseHit: Phaser.GameObjects.Zone;
  private toastClosed = false;
  private toastPx = 8;
  private toastTitlePx = 8;
  private readonly okText: Phaser.GameObjects.Text;
  private readonly okHit: Phaser.GameObjects.Zone;
  private noteShown = false;
  private readonly rope: Phaser.GameObjects.Graphics; // the grapple lines between two locked ships (above the hulls, under the HUD)
  private ropesDrawn = false;
  private width = 640;
  private height = 360;
  private drawn = '';
  private hint: BoardHint | null = null;
  private windowShown = false;
  private readonly shutText: Phaser.GameObjects.Text; // FIX-2: the X of the plunder window
  private readonly shutHit: Phaser.GameObjects.Zone;
  private shutMeans: PrizeChoice = 'release';

  constructor(scene: Phaser.Scene, onBoard: () => void, onChoice: (choice: PrizeChoice) => void, onOk: () => void) {
    // Above the HUD, under the banner (depth 130); texts after the plates (see the note in RangeRings.ts).
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(125);
    this.top = scene.add.graphics().setScrollFactor(0).setDepth(126.5);
    for (const flag of this.cloth) for (let c = 0; c < FLAG_W; c++) flag.push(scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 0).setScrollFactor(0).setDepth(126).setVisible(false));
    this.rope = scene.add.graphics().setDepth(2.5); // in the sea (scrolls with the view)
    const text = (kind: TextKind, colour: string, origin = 0.5): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setOrigin(origin, 0).setScrollFactor(0).setDepth(126).setVisible(false);
    this.hintText = text('main', '#1b1b1b');
    this.barText = text('main', '#ffffff');
    this.title = text('main', '#ffe066');
    this.info = text('small', '#cfe6f7');
    for (let i = 0; i < 6; i++) this.noteLines.push(text('small', '#e8f2fa', 0));
    this.toastTitle = text('main', '#ffffff');
    this.toastLine = text('small', '#e8f2fa');
    this.toastSwitch = text('main', INK.title, 0);
    this.toastSwitchHit = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(128);
    this.toastSwitchHit.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      setMessageSize(messageSize() === 'large' ? 'normal' : 'large');
      this.drawn = '';
    });
    this.toastCloseText = text('main', '#ffffff', 0);
    this.toastCloseHit = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(129); // GN-2d: origin 0: the zone sat half a size up-left of the X and missed it
    this.toastCloseHit.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toastClosed = true;
    });
    this.toastZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(127);
    this.toastZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.toastDragY = p.y;
      this.toastTouch = true;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.toastDragY === null || !p.isDown || this.toastLines <= this.toastFit) return;
      const steps = -Math.trunc((p.y - this.toastDragY) / this.toastRowH);
      if (steps !== 0) {
        this.toastDragY -= steps * this.toastRowH;
        this.scrollToast(steps);
      }
    });
    scene.input.on('pointerup', () => {
      this.toastDragY = null;
    });
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const r = this.toastRect;
      if (this.toastLines === 0 || p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) return;
      if (this.toastLines > this.toastFit) this.scrollToast(Math.sign(dy) * 2);
      else stepMessageSize(-dy); // UI-10: nothing to roll: the letters
    });
    this.okText = text('main', '#1b1b1b');
    this.okHit = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(127);
    this.okHit.on('pointerdown', () => {
      if (this.noteShown) onOk();
    });
    this.hintHit = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(127);
    this.hintHit.on('pointerdown', () => {
      if (this.hint?.reason === 'ok') onBoard();
    });
    const choices: PrizeChoice[] = ['take', 'prize', 'sink', 'release', 'keep'];
    choices.forEach((choice, i) => {
      this.labels.push(text('main', '#ffffff', 0));
      this.notes.push(text('small', '#cfe6f7', 0));
      const zone = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(127);
      zone.on('pointerdown', () => {
        if (this.windowShown && this.okRows[i]) onChoice(choice);
      });
      this.hits.push(zone);
    });
    this.shutText = text('main', '#2a190c');
    this.shutHit = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(128);
    this.shutHit.on('pointerdown', () => {
      if (this.windowShown) onChoice(this.shutMeans);
    });
    this.hide();
  }

  private okRows: boolean[] = [false, false, false, false, false];

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.drawn = ''; // draw again
  }

  /** Grapple lines: for each locked pair two ropes between the hulls (sea pixels = metres x zoom; `hx, hy` = half the span along the hull). */
  ropes(pairs: readonly { ax: number; ay: number; bx: number; by: number; hx: number; hy: number }[]): void {
    if (pairs.length === 0) {
      if (this.ropesDrawn) this.rope.clear();
      this.ropesDrawn = false;
      return;
    }
    this.ropesDrawn = true;
    const g = this.rope;
    g.clear();
    g.lineStyle(1, 0xe8d8a8, 0.95);
    for (const p of pairs) {
      for (const k of [-1, 1]) {
        g.lineBetween(p.ax + k * p.hx, p.ay + k * p.hy, p.bx + k * p.hx, p.by + k * p.hy);
      }
    }
  }

  /** M4-10: the two flags of the plunder window as columns of their pictures. */
  private setWave(winner: string, loser: string, wx: number, lx: number, fy: number, fs: number): void {
    this.wave = { wx, lx, fy, fs };
    [winner, loser].forEach((nation, i) => {
      this.cloth[i]!.forEach((col, c) => col.setTexture(`flag-${nation}`).setCrop(c, 0, 1, FLAG_H).setScale(fs).setVisible(true));
    });
    this.waveFlags();
  }

  /** Every frame: the cloth waves away from the pole (a sine along the flag), darker in the troughs. */
  private waveFlags(): void {
    const w = this.wave;
    if (!w) return;
    const t = performance.now() / 1000;
    [w.wx, w.lx].forEach((fx, i) => {
      const left = fx - (FLAG_W / 2) * w.fs;
      const top = w.fy - (FLAG_H / 2) * w.fs;
      this.cloth[i]!.forEach((col, c) => {
        const k = flagWave(c, t + i * 0.7);
        col.setPosition(left, Math.round(top + k.dy * w.fs));
        col.setTint(k.shade);
      });
    });
  }

  isWindowShown(): boolean {
    return this.windowShown || this.noteShown;
  }

  private hide(): void {
    this.g.clear();
    this.top.clear();
    this.wave = null;
    for (const flag of this.cloth) for (const col of flag) col.setVisible(false);
    for (const t of [this.hintText, this.barText, this.title, this.info, this.okText, this.toastTitle, this.toastLine, this.toastSwitch, ...this.labels, ...this.notes, ...this.noteLines]) t.setVisible(false);
    this.okHit.disableInteractive();
    this.shutText.setVisible(false);
    this.shutHit.disableInteractive();
    this.toastSwitchHit.disableInteractive();
    this.toastCloseHit.disableInteractive();
    this.toastCloseText.setVisible(false);
    this.toastZone.disableInteractive();
    this.toastLines = 0;
    this.toastFit = 0;
    this.hintHit.disableInteractive();
    for (const z of this.hits) z.disableInteractive();
    this.drawn = '';
  }

  private scrollToast(steps: number): void {
    this.toastOffset = scrolled(this.toastOffset, steps, this.toastLines, this.toastFit);
    this.toastTouch = true;
    this.drawn = '';
  }

  /** LS-7: was the message touched, dragged or scrolled since the last call? (the scene then keeps it on the screen a while longer) */
  takeToastClose(): boolean {
    const c = this.toastClosed;
    this.toastClosed = false;
    return c;
  }

  /** HC-5: the message stands near the top or near the bottom of the screen. */
  setToastSlot(slot: 'top' | 'bottom'): void {
    if (slot === this.toastSlot) return;
    this.toastSlot = slot;
    this.drawn = ''; // draw again
  }

  /** HC-5: where the message would stand in a slot (its size is the same in both). */
  toastRectIn(slot: 'top' | 'bottom'): { x: number; y: number; w: number; h: number } | null {
    const r = this.toastRect;
    if (!r || !this.toastLines) return null;
    const y = slot === 'bottom' ? Math.max(4, this.height - r.h - Math.round(this.height * 0.2)) : Math.max(4, Math.round(this.height * 0.16));
    return { x: r.x, y, w: r.w, h: r.h };
  }

  /** HC-4: the message's transparency (1 = solid). */
  setToastAlpha(a: number): void {
    this.g.setAlpha(a);
    for (const o of [this.toastTitle, this.toastLine, this.toastSwitch, this.toastCloseText]) o.setAlpha(a);
  }

  /** HC-4: the message's rectangle while one shows, else null. */
  toastBounds(): { x: number; y: number; w: number; h: number } | null {
    return this.toastZone.input?.enabled ? this.toastRect : null;
  }

  /** HC-4: is this game object a part of the message (its body, its X)? */
  isToast(o: unknown): boolean {
    return o === this.toastZone || o === this.toastCloseHit;
  }

  takeToastTouch(): boolean {
    const t = this.toastTouch;
    this.toastTouch = false;
    return t;
  }

  /** Every frame: what to show now (any of them may be null). */
  update(hint: BoardHint | null, bar: BoardingBar | null, win: PlunderWindow | null, touch: boolean, note: ChoiceNote | null = null, toast: ShipToast | null = null, avoid: readonly Box[] = []): void {
    this.hint = win || note ? null : hint;
    this.noteShown = note !== null;
    this.windowShown = win !== null;
    this.waveFlags();
    const key = JSON.stringify([avoid, messageSize(), this.width, this.height, touch, this.hint?.label, this.hint?.reason, bar?.text, bar ? Math.round((bar.mine / Math.max(1, bar.mine + bar.theirs)) * 40) : 0, win?.title, win?.info, win?.choices.map((c) => `${c.label}${c.ok}${c.note}`), win?.winner, win?.loser, note?.title, note?.lines, toast?.title, toast?.line, messageSize(), this.toastOffset]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.hide();
    this.drawn = key;
    const g = this.g;
    const cx = Math.round(this.width / 2);
    if (bar) {
      const w = Math.min(this.width - 16, 232);
      const x = cx - Math.round(w / 2);
      const y = 30;
      g.fillStyle(0x000000, 0.7);
      g.fillRoundedRect(x, y, w, 30, 6);
      const share = bar.mine / Math.max(1, bar.mine + bar.theirs);
      g.fillStyle(0xd05a4a, 1);
      g.fillRect(x + 6, y + 19, w - 12, 5);
      g.fillStyle(0x6fd06a, 1);
      g.fillRect(x + 6, y + 19, Math.round((w - 12) * share), 5);
      paint(this.barText, bar.text, bar.attacking ? '#ffffff' : '#ff9a8a').setPosition(cx, y + 6).setVisible(true);
    }
    if (win) {
      const w = Math.min(this.width - 16, 360);
      const n = win.choices.length; // CR-4a: a career has a fifth answer
      const big = this.height >= 320; // flags x3 (42 x 30) on a tall screen, x2 on the phone
      const fs = big ? 3 : 2;
      const fh = 10 * fs;
      // M4-10 (your test 4 Dec: the wreath ran out of the window at the top): the head is as tall as the wreath.
      const r = Math.round(fh / 2) + (big ? 13 : 9);
      const len = 5 + fs;
      const head = 2 * (r + len) + 10;
      const rowH = Math.max(26, Math.min(touch ? 36 : 34, Math.floor((this.height - 4 - head - 24) / n))); // label at +5, note at +19: nothing is clipped; five on a phone stand closer
      const tight = rowH < 32;
      const h = head + 14 + rowH * n + (tight ? 4 : 10);
      const x = cx - Math.round(w / 2);
      const y = Math.max(2, Math.round(this.height / 2 - h / 2 - 6));
      g.fillStyle(0x000000, 0.85);
      g.fillRoundedRect(x, y, w, h, 10);
      // A lighter sky band behind the flags, so their shadow shows (your note: on black there was no 3D).
      g.fillStyle(0x2e6286, 1);
      g.fillRoundedRect(x + 4, y + 4, w - 8, head - 8, { tl: 8, tr: 8, bl: 4, br: 4 });
      g.fillStyle(0x4a86ad, 1);
      g.fillRoundedRect(x + 4, y + 4, w - 8, Math.round((head - 8) / 3), { tl: 8, tr: 8, bl: 0, br: 0 });
      g.lineStyle(1, 0xffe066, 0.8);
      g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 10);
      const fy = y + 5 + r + len;
      const wx = x + 14 + 7 * fs + 6;
      const lx = x + w - (14 + 7 * fs + 6);
      this.setWave(win.winner, win.loser, wx, lx, fy, fs);
      // M4-7 (your note 3 Dec): flags a little "3D": a shadow, a pole with a gold knob, a light top edge and a darker bottom edge.
      for (const fx of [wx, lx]) {
        const left = fx - 7 * fs;
        const top = fy - 5 * fs;
        g.fillStyle(0x000000, 0.45);
        g.fillRect(left + 4, top + 5, 14 * fs, 10 * fs);
        g.fillStyle(0x000000, 0.25);
        g.fillRect(left + 2, top + 3, 14 * fs + 4, 10 * fs + 4);
        g.fillStyle(0x6b4a28, 1);
        g.fillRect(left - 3, top - 4, 3, 10 * fs + 9);
        g.fillStyle(0xffe066, 1);
        g.fillCircle(left - 1, top - 5, 2);
      }
      // The golden laurel wreath (bigger, your note 3 Dec): leaf pairs along an arc open at the top, a ribbon at the bottom.
      const leaf = (bx: number, by: number, tx: number, ty: number, len: number, colour: number): void => {
        const nx = -ty;
        const ny = tx;
        g.fillStyle(colour, 1);
        g.fillTriangle(bx, by, bx + tx * len * 0.5 + nx * len * 0.35, by + ty * len * 0.5 + ny * len * 0.35, bx + tx * len, by + ty * len);
        g.fillTriangle(bx, by, bx + tx * len * 0.5 - nx * len * 0.35, by + ty * len * 0.5 - ny * len * 0.35, bx + tx * len, by + ty * len);
      };
      for (let k = 0; k < 10; k++) {
        const a = ((34 + k * 15) * Math.PI) / 180; // from the upper side round to the bottom (0 = up)
        for (const side of [1, -1]) {
          const px = wx + side * Math.sin(a) * r;
          const py = fy - Math.cos(a) * r;
          // the leaf points along the arc (towards the bottom), a second one outwards makes the wreath full
          const tx = side * Math.cos(a);
          const ty = Math.sin(a);
          leaf(px, py, tx, ty, len, k % 2 === 0 ? 0xffd23c : 0xd9a21c);
          leaf(px, py, side * Math.sin(a), -Math.cos(a), len * 0.7, k % 2 === 0 ? 0xf0b92a : 0xffe680);
        }
      }
      g.fillStyle(0xd02828, 1); // the ribbon
      g.fillRect(wx - 5, fy + r - 1, 10, 3);
      g.fillStyle(0xffe066, 1);
      g.fillCircle(wx, fy + r, 2);
      // The loser's flag is crossed out.
      this.top.lineStyle(2, 0xd02828, 1);
      const hw = 7 * fs + 2;
      const hh = 5 * fs + 2;
      this.top.lineBetween(lx - hw, fy - hh, lx + hw, fy + hh);
      this.top.lineBetween(lx - hw, fy + hh, lx + hw, fy - hh);
      paint(this.title, win.title, '#ffe066').setPosition(cx, fy - 4).setVisible(true);
      // FIX-2: the X on the corner of the window: the usual answer (shutChoice)
      const cs = touch ? 22 : 18;
      const sx = x + w - cs + 4;
      const sy = Math.max(1, y - 4);
      this.top.fillStyle(0x160b04, 1).fillRect(sx, sy, cs, cs).fillStyle(0xffe066, 1).fillRect(sx + 2, sy + 2, cs - 4, cs - 4);
      this.shutMeans = shutChoice(win);
      paint(this.shutText, 'X', '#2a190c').setPosition(sx + cs / 2 + 0.5, sy + cs / 2 - 4).setVisible(true).setDepth(126.6);
      this.shutHit.setPosition(sx - 6, sy - 4).setSize(cs + 12, cs + 10).setInteractive();
      this.shutHit.input?.hitArea.setTo(0, 0, cs + 12, cs + 10);
      paint(this.info, win.info, '#cfe6f7').setPosition(cx, y + head).setVisible(true);
      win.choices.forEach((c, i) => {
        const ry = y + head + 14 + i * rowH;
        this.okRows[i] = c.ok;
        g.fillStyle(c.ok ? 0xffe066 : 0x444444, c.ok ? 0.95 : 0.6);
        g.fillRoundedRect(x + 8, ry, w - 16, rowH - 3, 5);
        const colour = c.ok ? '#1b1b1b' : '#9aa4ac';
        paintRaw(this.labels[i]!, `${touch ? '' : c.key + ' '}${shown(c.label)}`, colour).setPosition(x + 14, ry + (tight ? 2 : 5)).setVisible(true);
        paint(this.notes[i]!, c.note, c.bad ? '#b01818' : c.ok ? '#3a3a1a' : '#808a92').setPosition(x + 14, ry + (tight ? 12 : 19)).setVisible(true);
        const zone = this.hits[i]!;
        zone.setPosition(x + w / 2, ry + (rowH - 3) / 2).setSize(w - 16, rowH - 3).setInteractive();
        zone.input?.hitArea.setTo(0, 0, w - 16, rowH - 3);
      });
    }
    if (toast && !win && !note) {
      // M4-10 (your iPhone test 4 Dec: the message covered the goal and the foes list): on a phone it sits at the bottom,
      // between the broadside buttons, and wraps to two lines.
      // LS-5b (your wish 18 Dec): a big scroll, up to 70% of the width and 60% of the height, with large letters and the [a: A] switch.
      const title = shown(toast.title);
      const box = toastBox(messageSize(), this.width, this.height, title, shown(toast.line));
      // LS-7 (your note 18 Dec): a message that does not fit scrolls (wheel or a finger drag); touching it keeps it on the screen
      const textKey = `${toast.title}|${toast.line}`;
      if (textKey !== this.toastTextKey) {
        this.toastTextKey = textKey;
        this.toastOffset = 0;
      }
      const rowH = box.linePx + box.lineSpacing + (box.linePx === 16 ? 2 : 1);
      const headH = 22 + box.titlePx + 6 + 4;
      const fit = Math.max(2, Math.min(box.lines.length, Math.floor((Math.floor(this.height * MAX_H_SHARE) - headH) / rowH)));
      this.toastLines = box.lines.length;
      this.toastFit = fit;
      this.toastRowH = rowH;
      this.toastOffset = scrolled(this.toastOffset, 0, box.lines.length, fit);
      if (box.lines.length > fit) {
        box.lines = box.lines.slice(this.toastOffset, this.toastOffset + fit);
        box.h = headH + fit * rowH;
        box.w = Math.min(Math.floor(this.width * 0.7), box.w + 10);
      }
      const x = Math.round((this.width - box.w) / 2);
      const y = this.toastSlot === 'bottom' ? Math.max(4, this.height - box.h - Math.round(this.height * 0.2)) : Math.max(4, Math.round(this.height * 0.16));
      drawScroll(g, x, y, box.w, box.h, toast.good ? 0x3c8a3a : 0xa8321f, 5);
      if (this.toastLines > fit) {
        const tr = fit * rowH;
        const th = Math.max(8, Math.round((fit / this.toastLines) * tr));
        const top = y + box.lineY;
        g.fillStyle(0x5a3818, 0.25).fillRect(x + box.w - 16, top, 4, tr);
        g.fillStyle(0x6a3a1a, 0.95).fillRect(x + box.w - 16, top + Math.round((tr - th) * (this.toastOffset / (this.toastLines - fit))), 4, th);
      }
      this.toastZone.setPosition(x, y).setSize(box.w, box.h).setInteractive();
      this.toastRect = { x, y, w: box.w, h: box.h };
      this.toastZone.input?.hitArea.setTo(0, 0, box.w, box.h);
      const tx = x + Math.round(box.w / 2);
      if (this.toastTitlePx !== box.titlePx) this.toastTitle.setFontFamily(FONT_MAIN).setFontSize(box.titlePx), (this.toastTitlePx = box.titlePx);
      if (this.toastPx !== box.linePx) this.toastLine.setFontFamily(FONT_SMALL).setFontSize(box.linePx), (this.toastPx = box.linePx);
      paintRaw(this.toastTitle, title, toast.good ? INK.good : INK.bad).setPosition(tx, y + box.titleY).setVisible(true);
      paintRaw(this.toastLine.setLineSpacing(box.lineSpacing).setAlign('center'), box.lines.join('\n'), INK.plain).setPosition(tx, y + box.lineY).setVisible(true);
      const large = messageSize() === 'large';
      paint(this.toastSwitch, large ? 'a:[A]' : '[a]:A', INK.title).setPosition(x + 14, y + box.titleY).setVisible(true);
      this.toastSwitchHit.setPosition(x + 14 + 20, y + box.titleY + 4).setSize(48, 18).setInteractive({ useHandCursor: true });
      this.toastSwitchHit.input?.hitArea.setTo(0, 0, 48, 18);
      // LS-8 (your test 19 Dec): every message has an X; a tap on it closes the message (it stays in the MESSAGES list)
      const cs = 20;
      const cxx = x + box.w - cs - 8;
      const cyy = y + 5;
      // GN-2d: the port card's X: gold with a dark edge and dark letter, the hand cursor over it
      g.fillStyle(0x8a6a34, 1).fillRoundedRect(cxx + 1, cyy + 2, cs, cs, 3);
      g.fillStyle(0xd8b44c, 1).fillRoundedRect(cxx, cyy, cs, cs, 3);
      g.fillStyle(0xeccf72, 1).fillRect(cxx + 2, cyy + 2, cs - 4, 4);
      g.lineStyle(2, 0x2a190c, 1).strokeRoundedRect(cxx, cyy, cs, cs, 3);
      paint(this.toastCloseText, 'X', '#2a190c').setPosition(cxx + cs / 2, cyy + 4).setVisible(true);
      this.toastCloseHit.setPosition(cxx - 6, cyy - 4).setSize(cs + 12, cs + 8).setInteractive({ useHandCursor: true });
      this.toastCloseHit.input?.hitArea.setTo(0, 0, cs + 12, cs + 8);
    }
    if (note) {
      const w = Math.min(this.width - 16, 360);
      const lines = note.lines.length;
      const h = 14 + 8 + 8 + lines * 14 + 12 + 24;
      const x = cx - Math.round(w / 2);
      const y = Math.max(4, Math.round(this.height / 2 - h / 2 - 6));
      g.fillStyle(0x000000, 0.85);
      g.fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(1, 0xffe066, 0.8);
      g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 10);
      paint(this.title, note.title, '#ffe066').setPosition(cx, y + 10).setVisible(true);
      note.lines.forEach((line, i) => paint(this.noteLines[i]!, line, '#e8f2fa').setPosition(x + 14, y + 30 + i * 14).setVisible(true));
      const bw = 96;
      const by = y + h - 30;
      g.fillStyle(0xffe066, 1);
      g.fillRoundedRect(cx - bw / 2, by, bw, 22, 6);
      paint(this.okText, 'OK', '#1b1b1b').setPosition(cx, by + 7).setVisible(true);
      this.okHit.setPosition(cx, by + 11).setSize(bw, 22).setInteractive();
      this.okHit.input?.hitArea.setTo(0, 0, bw, 22);
    }
    if (this.hint && this.hint.label !== '') {
      const ok = this.hint.reason === 'ok';
      const label = shown(this.hint.label);
      const w = Math.min(this.width - 16, label.length * 8 + (touch ? 28 : 16));
      const h = touch ? 28 : 18;
      const x = cx - Math.round(w / 2);
      // UI-10 (your test 25 Dec: the hint lay on a parchment): over the message, else under it, else not at all (G still works).
      const windows = [...avoid, ...(bar ? [{ x: cx - 116, y: 30, w: 232, h: 30 }] : []), ...(this.toastLines > 0 ? [this.toastRect] : [])];
      const y = hintPlace(x, w, h, Math.round(this.height / 2) + 44, windows, HINT_TOP, this.height - (touch ? 8 : 64));
      if (y === null) return;
      g.fillStyle(ok ? 0xffe066 : 0x000000, ok ? 1 : 0.55);
      g.fillRoundedRect(x, y, w, h, 6);
      if (!ok) {
        g.lineStyle(1, 0xffffff, 0.4);
        g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 6);
      }
      paintRaw(this.hintText, label, ok ? '#1b1b1b' : '#ffffff').setPosition(cx, y + Math.round((h - 8) / 2)).setVisible(true);
      if (ok) {
        this.hintHit.setPosition(cx, y + h / 2).setSize(w, h).setInteractive();
        this.hintHit.input?.hitArea.setTo(0, 0, w, h);
      }
    }
  }
}
