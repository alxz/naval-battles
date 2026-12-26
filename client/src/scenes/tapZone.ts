import Phaser from 'phaser';

const SLOP_PX = 10;

/**
 * MOB-2 (your test 26 Dec): a press that counts when the finger goes UP in the same place. Where two fingers may change the size of the letters, a press
 * that counts at once would push a button with the first finger of the pinch.
 */
export function onTap(scene: Phaser.Scene, zone: Phaser.GameObjects.GameObject, press: () => void): void {
  let id: number | null = null;
  zone.on('pointerdown', (p: Phaser.Input.Pointer) => void (id = p.id));
  zone.on('pointerup', (p: Phaser.Input.Pointer) => {
    const mine = id === p.id;
    id = null;
    // a computer has no second finger: Phaser gives undefined there, whatever its types say
    const fingers: readonly (Phaser.Input.Pointer | undefined)[] = [scene.input.pointer1, scene.input.pointer2];
    const other = fingers.some((f) => f !== undefined && f.isDown && f.id !== p.id);
    if (mine && !other && Phaser.Math.Distance.Between(p.downX, p.downY, p.x, p.y) <= SLOP_PX) press();
  });
}
