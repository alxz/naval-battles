import type Phaser from 'phaser';
import viewJson from '../data/view.json';
import type { ShipToast } from '../view/boardingUi';
import type { Rect } from '../view/hudLayout';
import { shortMessage } from '../view/shortMessage';
import { makeIconTextures } from './iconTextures';
import { FONT_SMALL, paintRaw, textStyle } from './text';

const INK = { good: '#96eb96', bad: '#ff8c78', plain: '#ffffff' };

/**
 * MOB-1 (your wish 26 Dec): a message of a touch screen: one line at the top with a picture, up to three words and a number, for a few seconds.
 * A tap opens the whole message (the parchment). What it says: view/shortMessage.ts.
 */
export class ShortLine {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly words: Phaser.GameObjects.Text;
  private readonly valueIcon: Phaser.GameObjects.Image;
  private readonly value: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  private toast: ShipToast | null = null;
  private until = 0;
  private opened = false;
  private key = '';

  constructor(scene: Phaser.Scene) {
    makeIconTextures(scene);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(105);
    const text = (): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { ...textStyle('small'), fontFamily: FONT_SMALL, fontSize: '16px' }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(106).setVisible(false);
    const image = (): Phaser.GameObjects.Image => scene.add.image(0, 0, 'bi-check').setScrollFactor(0).setDepth(106).setVisible(false);
    this.icon = image();
    this.valueIcon = image();
    this.words = text();
    this.value = text();
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(107);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.opened = true;
    });
  }

  /** The player opened this message: the scene shows it whole. */
  isOpened(toast: ShipToast): boolean {
    return this.opened && toast === this.toast;
  }

  /** `toast`: the message of the scene now; `hidden`: a window or a fight keeps it off the screen (its time runs on). */
  update(toast: ShipToast | null, r: Rect, nowS: number, hidden: boolean): void {
    if (toast !== this.toast) {
      this.toast = toast;
      this.opened = false;
      this.until = nowS + (toast?.good === false ? viewJson.shortMessage.badSeconds : viewJson.shortMessage.seconds);
    }
    const on = toast !== null && !hidden && !this.opened && nowS < this.until;
    const key = on ? `${toast.title}|${toast.line}|${r.x}|${r.w}` : '';
    if (key === this.key) return;
    this.key = key;
    this.g.clear();
    for (const o of [this.icon, this.words, this.value, this.valueIcon]) o.setVisible(false);
    if (!on) return void this.zone.disableInteractive();
    const s = shortMessage(toast);
    const ink = toast.good ? INK.good : INK.bad;
    paintRaw(this.words, s.words, ink).setVisible(true);
    paintRaw(this.value, s.value?.text ?? '', s.value?.good === false ? INK.bad : INK.plain).setVisible(s.value !== null);
    const valueW = s.value ? 8 + (s.value.icon ? 16 : 0) + Math.ceil(this.value.width) : 0;
    // too long for this screen: whole words go from the end
    while (26 + this.words.width + valueW + 6 > r.w && this.words.text.includes(' ')) this.words.setText(this.words.text.slice(0, this.words.text.lastIndexOf(' ')));
    const w = Math.round(26 + this.words.width + valueW + 6);
    const x = Math.round(r.x + (r.w - w) / 2);
    const cy = r.y + r.h / 2;
    this.g.fillStyle(0x0c243e, 0.85).fillRect(x, r.y, w, r.h).lineStyle(1, toast.good ? 0x96eb96 : 0xff8c78, 1).strokeRect(x + 0.5, r.y + 0.5, w - 1, r.h - 1);
    this.icon.setTexture(`bi-${s.icon}`).setPosition(x + 14, cy).setVisible(true);
    this.words.setPosition(x + 26, cy);
    if (s.value) {
      let vx = x + 26 + Math.ceil(this.words.width) + 8;
      if (s.value.icon) {
        this.valueIcon.setTexture(`bi-${s.value.icon}`).setPosition(vx + 6, cy).setVisible(true);
        vx += 16;
      }
      this.value.setPosition(vx, cy);
    }
    this.zone.setPosition(x - 4, r.y - 6).setSize(w + 8, r.h + 12);
    if (!this.zone.input?.enabled) this.zone.setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, w + 8, r.h + 12);
  }
}
