import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { CornerIcon } from './CornerIcon';

/** CR-2, UI-10: the captain's star in the column of GOALS and MESSAGES, all through a career. Grey: no point to spend; gold: one waits; it blinks where it can be spent. A tap opens his window. */
export type StarLook = 'grey' | 'gold' | 'blink';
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

  update(look: StarLook | null, r: Rect): void {
    if (look === null) {
      this.icon.hide();
      this.zone.disableInteractive();
      return;
    }
    this.icon.place(r, 'centre', look === 'grey' ? 0x8a8f98 : look === 'blink' && Math.floor(performance.now() / 450) % 2 === 0 ? 0xffffff : 0xffc83c);
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h);
    if (!this.zone.input?.enabled) this.zone.setInteractive({ useHandCursor: true });
  }
}
