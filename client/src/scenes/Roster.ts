import type Phaser from 'phaser';
import { iconSize } from '../view/boardingIcons';
import type { GoalsPage } from '../view/goalsPage';
import { GoalsScroll } from './GoalsScroll';
import { makeIconTextures } from './iconTextures';

/**
 * M4g-4 (your note 9 Dec): GOALS is a flag icon above the MESSAGES icon. JOB-1 (your test 22 Dec): a tap opens the parchment page CURRENT GOALS
 * (scenes/GoalsScroll.ts); Solo waits while it is open, as it does for MESSAGES. (The old list of all foes went with the lists on dark plates.)
 */
export class Roster {
  private readonly plate: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly scene: Phaser.Scene;
  private readonly scroll: GoalsScroll;
  private expanded = false;
  private box = { x: 0, y: 0, w: 0, h: 0 };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    makeIconTextures(scene);
    this.icon = scene.add.image(0, 0, 'bi-flag').setOrigin(0, 0).setScrollFactor(0).setDepth(104).setVisible(false);
    this.plate = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.scroll = new GoalsScroll(scene, () => void (this.expanded = false));
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.expanded = true;
    });
  }

  hide(): void {
    this.scroll.hide();
    this.expanded = false;
    this.plate.clear();
    this.icon.setVisible(false);
    this.zone.disableInteractive();
  }

  /** `at`: the icon's place; `flash`: the goal has just ended (the flag turns gold for a while). `page` is asked for only while the page is open. */
  update(shown: boolean, at: { x: number; y: number; w: number; h: number }, flash: boolean, page: () => GoalsPage): void {
    if (!shown) return this.hide();
    const size = iconSize('flag');
    const k = at.w >= size.w * 2 + 4 && at.h >= size.h * 2 + 4 ? 2 : 1;
    this.box = { ...at };
    this.plate.clear().fillStyle(0x000000, 0.55).fillRect(at.x, at.y, at.w, at.h).lineStyle(1, 0x6fa8c8, 0.8).strokeRect(at.x + 0.5, at.y + 0.5, at.w - 1, at.h - 1);
    this.icon.setScale(k).setPosition(at.x + Math.round((at.w - size.w * k) / 2), at.y + Math.round((at.h - size.h * k) / 2)).setTint(flash || this.expanded ? 0xffe066 : 0xcfe6f7).setVisible(true);
    this.zone.setPosition(at.x, at.y).setSize(at.w, at.h);
    if (!this.zone.input?.enabled) this.zone.setInteractive({ useHandCursor: true });
    if (this.expanded) this.scroll.show(this.scene.scale.width, this.scene.scale.height, page());
    else this.scroll.hide();
  }

  /** The bottom edge of the icon (a computer puts MESSAGES under it). */
  bottom(): number {
    return this.box.y + this.box.h;
  }

  isExpanded(): boolean {
    return this.expanded;
  }

  collapse(): void {
    this.scroll.close();
    this.expanded = false;
  }
}
