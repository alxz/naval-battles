// BT-1: your ship from above with her broken parts (view/hullCard.ts says what is on it). A press puts the nearest broken part first.
import type Phaser from 'phaser';
import { HULL_H, HULL_W, hullPicture, pickPart } from '../view/hullCard';
import type { HullCard as Card, HullPick } from '../view/hullCard';
import type { Rect } from '../view/hudLayout';
import type { ShipState } from '../sim/types';
import { BoardPainter } from './BoardPainter';

const DEPTH = 106; // with the HUD, under every card and window
const PICTURE = 'hull-card';

export class HullCard {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly picture: Phaser.Textures.CanvasTexture | null;
  private readonly image: Phaser.GameObjects.Image;
  private card: Card | null = null;
  private ship: ShipState | null = null;
  private painted = '';
  private drawn = '';

  constructor(scene: Phaser.Scene, onPick: (part: HullPick) => void) {
    this.ui = new BoardPainter(scene, DEPTH);
    if (scene.textures.exists(PICTURE)) scene.textures.remove(PICTURE);
    this.picture = scene.textures.createCanvas(PICTURE, HULL_W, HULL_H);
    this.image = scene.add.image(0, 0, PICTURE).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 0.4).setVisible(false);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const part = this.card && this.ship ? pickPart(this.ship, p.x - this.card.pic.x, p.y - this.card.pic.y) : null;
      if (part) onPick(part);
    });
  }

  /** What it covers (a press there is no shot), or null. */
  bounds(): Rect | null {
    return this.card?.r ?? null;
  }

  /** Every frame; null: nothing to show. */
  update(card: Card | null, ship: ShipState): void {
    this.card = card;
    this.ship = ship;
    const key = card ? [card.key, card.words, card.help, card.r.x, card.r.y, card.textX, card.textY].join('|') : '';
    if (key === this.drawn) return;
    this.drawn = key;
    this.image.setVisible(card !== null);
    if (!card) {
      this.zone.disableInteractive();
      this.ui.hide();
      return;
    }
    if (card.key !== this.painted) this.paint(ship, card.key);
    const { r } = card;
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, r.w, r.h);
    this.image.setPosition(card.pic.x, card.pic.y);
    this.ui.begin();
    this.ui.plate(r, 0x0d1a2b, 0x6c88a4, 0.88, 1);
    this.ui.text('small', card.words, card.textX, card.textY, '#9fe870', 0);
    if (card.help) this.ui.text('small', card.help, card.textX, card.textY + 10, '#ffe066', 0);
    this.ui.end();
  }

  private paint(ship: ShipState, key: string): void {
    this.painted = key;
    const c = this.picture?.context;
    if (!c) return;
    c.clearRect(0, 0, HULL_W, HULL_H);
    hullPicture(ship).forEach((row, y) =>
      row.forEach((ink, x) => {
        if (ink < 0) return;
        c.fillStyle = `#${ink.toString(16).padStart(6, '0')}`;
        c.fillRect(x, y, 1, 1);
      }),
    );
    this.picture?.refresh();
  }
}
