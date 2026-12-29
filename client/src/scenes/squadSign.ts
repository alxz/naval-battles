import type Phaser from 'phaser';
import type { SquadOrder } from '../sim/types';
import type { Rect } from '../view/hudLayout';
import { SQUAD_INK, SQUAD_SIGNS } from '../view/squadPad';

/** CR-4b: the 11 x 11 sign of an order in the middle of `r`, `k` pixels a dot. */
export function drawSquadSign(g: Phaser.GameObjects.Graphics, o: SquadOrder, r: Rect, k: number): void {
  const x0 = Math.round(r.x + (r.w - 11 * k) / 2);
  const y0 = Math.round(r.y + (r.h - 11 * k) / 2);
  SQUAD_SIGNS[o].forEach((line, j) => {
    for (let i = 0; i < line.length; i++) {
      const ink = SQUAD_INK[line[i]!];
      if (ink !== undefined) g.fillStyle(ink, 1).fillRect(x0 + i * k, y0 + j * k, k, k);
    }
  });
}

/** A press zone on the screen; `act` gets every press, the sea under it none. */
export function pressZone(scene: Phaser.Scene, depth: number, act: () => void): Phaser.GameObjects.Zone {
  const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    act();
  });
  return z;
}

/** Put the zone there, or (null) take it away. */
export function setZone(z: Phaser.GameObjects.Zone, r: Rect | null): void {
  if (!r) return void z.disableInteractive();
  z.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive({ useHandCursor: true });
  z.input?.hitArea.setTo(0, 0, r.w, r.h);
}
