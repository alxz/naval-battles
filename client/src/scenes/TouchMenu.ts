import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { menuButton } from '../view/hudLayout';
import { menuBadge, menuLayout, menuTiles } from '../view/touchMenu';
import type { MenuFacts, MenuId } from '../view/touchMenu';
import { VERSION } from '../view/version';
import { makeIconTextures } from './iconTextures';
import { onTap } from './tapZone';
import { FONT_SMALL, fitWord, paint, textStyle } from './text';

const DEPTH = 138;
const SURE_MS = 3000;

/** MOB-1 (your wish 26 Dec): the menu button of a touch screen (three lines, a red number: what is new) and the window behind it (view/touchMenu.ts). Solo waits while it is open. */
export class TouchMenu {
  private readonly button: Phaser.GameObjects.Graphics;
  private readonly badge: Phaser.GameObjects.Text;
  private readonly buttonZone: Phaser.GameObjects.Zone;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly cells: { icon: Phaser.GameObjects.Image; word: Phaser.GameObjects.Text; badge: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone; id: MenuId | null }[] = [];
  private readonly version: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;
  private open = false;
  private sureUntil = 0; // END waits for a second press
  private buttonKey = '';
  private key = '';

  constructor(scene: Phaser.Scene, onPick: (id: MenuId) => void) {
    makeIconTextures(scene);
    this.scene = scene;
    const text = (px: 8 | 16, depth: number): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { ...textStyle('small'), fontFamily: FONT_SMALL, fontSize: `${px}px` }).setOrigin(0.5).setScrollFactor(0).setDepth(depth).setVisible(false);
    this.button = scene.add.graphics().setScrollFactor(0).setDepth(110);
    this.badge = text(8, 111);
    this.buttonZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112);
    this.buttonZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.open = true;
    });
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH);
    this.blocker.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
    this.version = text(8, DEPTH + 0.5).setText(VERSION).setAlpha(0.6).setOrigin(1, 1);
    for (let i = 0; i < 14; i++) {
      const cell = {
        icon: scene.add.image(0, 0, 'bi-goal').setScrollFactor(0).setDepth(DEPTH + 0.5).setVisible(false),
        word: text(16, DEPTH + 0.5),
        badge: text(16, DEPTH + 0.7),
        zone: scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1),
        id: null as MenuId | null,
      };
      cell.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
      onTap(scene, cell.zone, () => {
        const id = cell.id;
        if (!this.open || !id) return;
        if (id === 'end' && scene.time.now > this.sureUntil) return void (this.sureUntil = scene.time.now + SURE_MS);
        if (id !== 'sound' && id !== 'text') this.open = false; // the sound and the letters only switch
        this.sureUntil = 0;
        if (id !== 'resume') onPick(id);
      });
      this.cells.push(cell);
    }
  }

  isOpen(): boolean {
    return this.open;
  }

  close(): void {
    this.open = false;
  }

  /** The menu button's rectangle. */
  rect(): Rect {
    return menuButton(this.scene.scale.width, this.scene.scale.height);
  }

  /** `shown`: the button may stand on the screen now (no other window, no arena). */
  update(shown: boolean, f: MenuFacts): void {
    if (!shown) this.open = false;
    this.drawButton(shown && !this.open, menuBadge(f));
    this.drawWindow(f);
  }

  private drawButton(on: boolean, badge: string): void {
    const r = this.rect();
    const key = on ? `${r.x}|${r.w}|${badge}` : '';
    if (key === this.buttonKey) return;
    this.buttonKey = key;
    const g = this.button.clear();
    this.badge.setVisible(on && badge !== '');
    if (!on) return void this.buttonZone.disableInteractive();
    g.fillStyle(0x0c243e, 0.65).fillRect(r.x, r.y, r.w, r.h).lineStyle(1, 0x96b4c8, 0.8).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    g.fillStyle(0xffffff, 1);
    const x = r.x + Math.round(r.w / 2) - 7;
    for (let i = -1; i <= 1; i++) g.fillRect(x, r.y + Math.round(r.h / 2) - 1 + i * 5, 14, 2);
    if (badge !== '') {
      const bx = r.x + r.w - 1;
      const by = r.y + 1;
      g.fillStyle(0xd63c32, 1).fillCircle(bx, by, 7).lineStyle(1, 0xffffff, 1).strokeCircle(bx, by, 7);
      paint(this.badge, badge).setPosition(bx + 1, by);
    }
    this.buttonZone.setPosition(r.x - 4, 0).setSize(r.w + 8, r.y + r.h + 6);
    if (!this.buttonZone.input?.enabled) this.buttonZone.setInteractive();
    this.buttonZone.input?.hitArea.setTo(0, 0, r.w + 8, r.y + r.h + 6);
  }

  private drawWindow(f: MenuFacts): void {
    const { width, height } = this.scene.scale;
    const sure = this.scene.time.now < this.sureUntil;
    const key = this.open ? `${JSON.stringify(f)}|${width}|${height}|${sure}` : '';
    if (key === this.key) return;
    this.key = key;
    const g = this.g.clear();
    for (const c of this.cells) {
      for (const o of [c.icon, c.word, c.badge]) o.setVisible(false);
      c.zone.disableInteractive();
      c.id = null;
    }
    this.version.setVisible(this.open).setPosition(width - 3, height);
    if (!this.open) return void this.blocker.disableInteractive();
    g.fillStyle(0x081018, 0.72).fillRect(0, 0, width, height);
    this.blocker.setSize(width, height);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
    const l = menuLayout(width, height, f.lan, f.career, f.text);
    const press = (i: number, id: MenuId, r: Rect): void => {
      const c = this.cells[i]!;
      c.id = id;
      c.zone.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive();
      c.zone.input?.hitArea.setTo(0, 0, r.w, r.h);
    };
    menuTiles(f).forEach((t, i) => {
      const r = l.tiles[i]!;
      const c = this.cells[i]!;
      const a = t.on ? 1 : 0.35;
      g.fillStyle(0x183454, 0.96).fillRect(r.x, r.y, r.w, r.h).lineStyle(1, 0x7896af, a).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      const own = t.icon.startsWith('icon-');
      const cx = Math.round(r.x + r.w / 2);
      c.icon.setTexture(own ? t.icon : `bi-${t.icon}`).setScale(own ? 2 : 3).setPosition(cx, Math.round(r.y + r.h * 0.4)).setAlpha(a).setVisible(true);
      fitWord(paint(c.word, t.word), 16, r.w - 2).setPosition(cx, Math.round(r.y + r.h - 12)).setAlpha(a).setVisible(true);
      if (t.badge !== '') {
        g.fillStyle(0xd63c32, 1).fillCircle(r.x + r.w - 13, r.y + 13, 10).lineStyle(1, 0xffffff, 1).strokeCircle(r.x + r.w - 13, r.y + 13, 10);
        paint(c.badge, t.badge).setPosition(r.x + r.w - 12, r.y + 13).setVisible(true);
      }
      if (t.on) press(i, t.id, r);
    });
    l.foot.forEach((b, i) => {
      const c = this.cells[l.tiles.length + i]!;
      const main = b.id === 'resume';
      const end = b.id === 'end';
      g.fillStyle(main ? 0xffe066 : end ? 0xbe2d23 : 0x2c5a80, 1).fillRect(b.r.x, b.r.y, b.r.w, b.r.h).lineStyle(1, 0xffffff, 0.9).strokeRect(b.r.x + 0.5, b.r.y + 0.5, b.r.w - 1, b.r.h - 1);
      fitWord(paint(c.word, end && sure ? 'SURE?' : b.word, main ? '#191923' : '#ffffff'), 16, b.r.w - 2).setPosition(Math.round(b.r.x + b.r.w / 2), Math.round(b.r.y + b.r.h / 2)).setAlpha(1).setVisible(true);
      press(8 + i, b.id, b.r);
    });
  }
}
