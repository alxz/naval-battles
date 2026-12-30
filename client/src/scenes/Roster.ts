import type Phaser from 'phaser';
import type { GoalsPage } from '../view/goalsPage';
import { GoalsScroll } from './GoalsScroll';
import type { FlagKey } from '../view/flags';
import { CornerIcon } from './CornerIcon';

/**
 * M4g-4 (your note 9 Dec): GOALS is a flag icon above the MESSAGES icon. JOB-1 (your test 22 Dec): a tap opens the parchment page CURRENT GOALS
 * (scenes/GoalsScroll.ts); Solo waits while it is open, as it does for MESSAGES. (The old list of all foes went with the lists on dark plates.)
 */
export class Roster {
  private readonly icon: CornerIcon;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly scene: Phaser.Scene;
  private readonly scroll: GoalsScroll;
  private expanded = false;
  private box = { x: 0, y: 0, w: 0, h: 0 };

  constructor(scene: Phaser.Scene, onCancel: (action: string) => void) {
    this.scene = scene;
    this.icon = new CornerIcon(scene, 'goal');
    this.scroll = new GoalsScroll(scene, () => void (this.expanded = false), onCancel);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.expanded = true;
    });
  }

  hide(): void {
    this.scroll.hide();
    this.expanded = false;
    this.icon.hide();
    this.zone.disableInteractive();
  }

  /** `icon` false (MOB-1, a touch screen): no icon on the sea, the menu opens the page. `at`: the icon's place; `flash`: the goal has just ended (the flag turns gold for a while). `page` is asked for only while the page is open. */
  update(shown: boolean, at: { x: number; y: number; w: number; h: number }, flash: boolean, page: () => GoalsPage, icon = true, flag: FlagKey | null = null): void {
    if (!shown) return this.hide();
    this.icon.wear(flag);
    this.box = { ...at };
    if (icon) {
      this.icon.place(at, at.w > at.h ? 'left' : 'centre', flash || this.expanded ? 0xffe066 : 0xffffff);
      this.zone.setPosition(at.x, at.y).setSize(at.w, at.h);
      if (!this.zone.input?.enabled) this.zone.setInteractive({ useHandCursor: true });
    } else {
      this.icon.hide();
      this.zone.disableInteractive();
    }
    if (this.expanded) this.scroll.show(this.scene.scale.width, this.scene.scale.height, page());
    else this.scroll.hide();
  }

  /** The bottom edge of the icon (a computer puts MESSAGES under it). */
  bottom(): number {
    return this.box.y + this.box.h;
  }

  expand(): void {
    this.expanded = true;
  }

  isExpanded(): boolean {
    return this.expanded;
  }

  collapse(): void {
    this.scroll.close();
    this.expanded = false;
  }
}
