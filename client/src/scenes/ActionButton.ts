import type Phaser from 'phaser';
import type { ActionWord } from '../view/actionWord';
import type { Rect } from '../view/hudLayout';
import { makeIconTextures } from './iconTextures';
import { paint, textStyle } from './text';

/** MOB-1: the big round button of a touch screen for the one thing to do here: PORT, LAND, BOARD (words: view/actionWord.ts, places: view/hudLayout.ts). */
export class ActionButton {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly word: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  private key = '';

  constructor(scene: Phaser.Scene, onTap: () => void) {
    makeIconTextures(scene);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(110);
    this.icon = scene.add.image(0, 0, 'bi-anchor').setScrollFactor(0).setDepth(111).setVisible(false);
    this.word = scene.add.text(0, 0, '', textStyle('main')).setOrigin(0.5).setScrollFactor(0).setDepth(111).setVisible(false);
    this.note = scene.add.text(0, 0, '', textStyle('small')).setOrigin(0.5).setScrollFactor(0).setDepth(111).setVisible(false);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      onTap();
    });
  }

  update(a: ActionWord | null, r: Rect): void {
    const key = a ? `${a.icon}|${a.word}|${a.note}|${a.warn}|${r.x}|${r.y}|${r.w}` : '';
    if (key === this.key) return;
    this.key = key;
    this.g.clear();
    for (const o of [this.icon, this.word, this.note]) o.setVisible(a !== null);
    if (!a) return void this.zone.disableInteractive();
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const ring = a.warn ? 0xff7864 : 0x96eb96;
    this.g.fillStyle(0x0c243e, 0.8).fillCircle(cx, cy, r.w / 2).lineStyle(2, ring, 1).strokeCircle(cx, cy, r.w / 2 - 1);
    this.icon.setTexture(`bi-${a.icon}`).setScale(2).setPosition(Math.round(cx), Math.round(cy - r.h * 0.14));
    const ink = a.warn ? '#ff9a8a' : '#aaf0aa';
    paint(this.word, a.word, ink).setPosition(Math.round(cx) + 1, Math.round(cy + r.h * 0.2));
    paint(this.note, a.note, ink).setPosition(Math.round(cx) + 1, Math.round(cy + r.h * 0.2) + 10);
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h);
    if (!this.zone.input?.enabled) this.zone.setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, r.w, r.h);
  }
}
