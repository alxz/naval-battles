import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { signRects } from '../view/hudLayout';
import { SIGNS, SIGN_WORDS } from '../net/signs';
import type { Sign } from '../net/signs';
import type { IconKey } from '../view/boardingIcons';
import { makeIconTextures } from './iconTextures';
import { onTap } from './tapZone';
import { paint, textStyle } from './text';

const ICONS: Readonly<Record<Sign, IconKey>> = { hit: 'swords', help: 'shield', follow: 'flag' };
const DEPTH = 113;
const OPEN_MS = 6000;

/** MOB-5: the small button with a speech bubble (a LAN game with a friend aboard): it opens three big signs. On a computer also the key N. */
export class SignButton {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly cells: { icon: Phaser.GameObjects.Image; word: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone }[];
  private readonly scene: Phaser.Scene;
  private openUntil = 0;
  private hasTarget = false;
  private key = '';

  constructor(scene: Phaser.Scene, onSign: (sign: Sign) => void) {
    makeIconTextures(scene);
    this.scene = scene;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    const zone = (press: () => void): Phaser.GameObjects.Zone => {
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 2);
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
      onTap(scene, z, press);
      return z;
    };
    this.zone = zone(() => this.toggle());
    this.cells = SIGNS.map((sign) => ({
      icon: scene.add.image(0, 0, `bi-${ICONS[sign]}`).setScale(2).setScrollFactor(0).setDepth(DEPTH + 1).setVisible(false),
      word: scene.add.text(0, 0, '', textStyle('main')).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH + 1).setVisible(false),
      zone: zone(() => {
        if (sign === 'hit' && !this.hasTarget) return;
        this.openUntil = 0;
        onSign(sign);
      }),
    }));
  }

  toggle(): void {
    this.openUntil = this.isOpen() ? 0 : this.scene.time.now + OPEN_MS;
  }

  isOpen(): boolean {
    return this.openUntil > this.scene.time.now;
  }

  /** Is this point on the button or on the open signs? */
  covers(x: number, y: number, width: number, height: number, touch: boolean): boolean {
    if (this.key === '') return false;
    const r = signRects(width, height, touch);
    return [r.button, ...(this.isOpen() ? r.cells : [])].some((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
  }

  update(shown: boolean, hasTarget: boolean, width: number, height: number, touch: boolean): void {
    if (!shown) this.openUntil = 0;
    this.hasTarget = hasTarget;
    const open = this.isOpen();
    const key = shown ? `${width}|${height}|${open}|${hasTarget}|${touch}` : '';
    if (key === this.key) return;
    this.key = key;
    this.g.clear();
    const r = signRects(width, height, touch);
    this.place(this.zone, shown ? r.button : null);
    if (shown) {
      this.plate(r.button, open ? 0x2a5a80 : 0x0c243e, 0xc8d7e6, 0.8);
      this.bubble(Math.round(r.button.x + r.button.w / 2), Math.round(r.button.y + r.button.h / 2));
    }
    SIGNS.forEach((sign, i) => {
      const c = this.cells[i]!;
      const q = r.cells[i]!;
      const on = sign !== 'hit' || hasTarget;
      c.icon.setVisible(open).setAlpha(on ? 1 : 0.35).setPosition(Math.round(q.x + q.w / 2), Math.round(q.y + q.h * 0.36));
      paint(c.word.setVisible(open), SIGN_WORDS[sign], on ? '#ffffff' : '#7f93a5').setPosition(Math.round(q.x + q.w / 2) + 1, Math.round(q.y + q.h * 0.8));
      this.place(c.zone, open ? q : null);
      if (open) this.plate(q, 0x0c243e, sign === 'hit' ? 0xff7864 : sign === 'help' ? 0xffe066 : 0x96eb96, 0.92);
    });
  }

  /** A speech bubble with a "!". */
  private bubble(x: number, y: number): void {
    this.g.fillStyle(0xffffff, 1).fillRect(x - 8, y - 9, 16, 13).fillRect(x - 9, y - 8, 18, 11).fillTriangle(x - 5, y + 3, x + 1, y + 3, x - 5, y + 9);
    this.g.fillStyle(0xc8321e, 1).fillRect(x - 1, y - 7, 3, 6).fillRect(x - 1, y + 1, 3, 2);
  }

  private plate(r: Rect, fill: number, edge: number, alpha: number): void {
    this.g.fillStyle(fill, alpha).fillRect(r.x, r.y, r.w, r.h).lineStyle(1, edge, 1).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  }

  private place(z: Phaser.GameObjects.Zone, r: Rect | null): void {
    if (!r) {
      if (z.input?.enabled) z.disableInteractive();
      return;
    }
    z.setPosition(r.x, r.y).setSize(r.w, r.h);
    if (!z.input?.enabled) z.setInteractive();
    z.input?.hitArea.setTo(0, 0, r.w, r.h);
  }
}
