import type Phaser from 'phaser';
import type { SquadOrder, SquadTemper } from '../sim/types';
import type { Rect } from '../view/hudLayout';
import { SQUAD_INK, SQUAD_SIGNS, TEMPER_INK, TEMPER_SIGNS } from '../view/squadPad';

/** An 11 x 11 sign in the middle of `r`, `k` pixels a dot. */
function drawSign(g: Phaser.GameObjects.Graphics, sign: readonly string[], inks: Readonly<Record<string, number>>, r: Rect, k: number): void {
  const x0 = Math.round(r.x + (r.w - 11 * k) / 2);
  const y0 = Math.round(r.y + (r.h - 11 * k) / 2);
  sign.forEach((line, j) => {
    for (let i = 0; i < line.length; i++) {
      const ink = inks[line[i]!];
      if (ink !== undefined) g.fillStyle(ink, 1).fillRect(x0 + i * k, y0 + j * k, k, k);
    }
  });
}
/** CR-4b: the sign of an order. */
export const drawSquadSign = (g: Phaser.GameObjects.Graphics, o: SquadOrder, r: Rect, k: number): void => drawSign(g, SQUAD_SIGNS[o], SQUAD_INK, r, k);
/** CR-4b3: the sign of a temper. */
export const drawTemperSign = (g: Phaser.GameObjects.Graphics, t: SquadTemper, r: Rect, k: number): void => drawSign(g, TEMPER_SIGNS[t], TEMPER_INK, r, k);

const HOLD_MS = 450;

/** A press zone on the screen; `act` gets every press, the sea under it none. With `hold` (touch) `act` waits until the finger goes up, and a long press is `hold`. */
export function pressZone(scene: Phaser.Scene, depth: number, act: () => void, hold?: () => void): Phaser.GameObjects.Zone {
  const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  let timer: Phaser.Time.TimerEvent | null = null;
  z.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    if (!hold || !p.wasTouch) return act();
    timer?.remove();
    timer = scene.time.delayedCall(HOLD_MS, () => {
      timer = null;
      hold();
    });
  });
  if (hold) {
    z.on('pointerup', () => {
      if (!timer) return;
      timer.remove();
      timer = null;
      act();
    });
    z.on('pointerout', () => {
      timer?.remove();
      timer = null;
    });
  }
  return z;
}

/** Put the zone there, or (null) take it away. */
export function setZone(z: Phaser.GameObjects.Zone, r: Rect | null): void {
  if (!r) return void z.disableInteractive();
  z.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive({ useHandCursor: true });
  z.input?.hitArea.setTo(0, 0, r.w, r.h);
}
