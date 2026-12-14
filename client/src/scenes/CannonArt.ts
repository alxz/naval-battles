import Phaser from 'phaser';
import { assetUrl } from '../assets';
import art from '../data/cannonArt.json';
import { directionFrame } from '../view/shipFrame';

/** MP 18: the cannon pictures of tools/render_cannon.py (16 directions, the same way as the ships). */
export type CannonKind = 'field' | 'wreck'; // a ship's guns are part of the ship pictures (tools/render_ship.py)

/** The little side view of a field gun (muzzle to the west), for the storm picture of a village. */
export const CANNON_SIDE = 'cannon-side';

const sheetKey = (kind: CannonKind, detail: number): string => `cannon_${kind}_${detail}x`;

/** Call from the scene's preload(). */
export function loadCannonSheets(scene: Phaser.Scene): void {
  for (const kind of art.kinds as CannonKind[]) {
    for (const detail of art.details) {
      const size = art.frame * detail;
      scene.load.spritesheet(sheetKey(kind, detail), assetUrl(`assets/cannons/${kind}_${detail}x.png`), { frameWidth: size, frameHeight: size });
    }
  }
  scene.load.image(CANNON_SIDE, assetUrl('assets/cannons/field_side.png'));
}

/**
 * Puts a cannon picture at (x, y) metres, its muzzle toward `headingRad`. s = screen pixels per metre; `turnRad` = the
 * camera's turn (as in showShip: the picture is chosen for the direction on the screen and stays upright).
 */
export function showCannon(image: Phaser.GameObjects.Image, kind: CannonKind, x: number, y: number, headingRad: number, s: number, turnRad = 0): void {
  const detail = s >= 1.5 ? 2 : 1;
  const key = sheetKey(kind, detail);
  const frame = directionFrame(headingRad + turnRad, art.directions);
  if (image.texture.key !== key || image.frame.name !== String(frame)) image.setTexture(key, frame);
  image
    .setOrigin(art.anchorX, art.anchorY)
    .setRotation(-turnRad)
    .setScale(s / detail)
    .setPosition(x * s, y * s);
}
