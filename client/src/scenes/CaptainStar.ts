import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { CornerIcon } from './CornerIcon';

/** CR-2: the gold star beside the GOALS flag: on the screen only while the captain has a point to spend; a tap opens his window. */
export class CaptainStar {
  private readonly icon: CornerIcon;
  private readonly zone: Phaser.GameObjects.Zone;

  constructor(scene: Phaser.Scene, onTap: () => void) {
    this.icon = new CornerIcon(scene, 'veteran');
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      onTap();
    });
  }

  /** `beside`: the place of the GOALS icon. */
  update(shown: boolean, beside: Rect): void {
    if (!shown) {
      this.icon.hide();
      this.zone.disableInteractive();
      return;
    }
    const r = { x: beside.x + beside.w + 6, y: beside.y, w: Math.max(beside.w, 26), h: beside.h };
    this.icon.place(r, 'centre', 0xffe066);
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h);
    if (!this.zone.input?.enabled) this.zone.setInteractive({ useHandCursor: true });
  }
}
