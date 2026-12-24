import Phaser from 'phaser';
import { ICONS, ICON_COLOURS, iconSize } from '../view/boardingIcons';
import type { IconKey } from '../view/boardingIcons';

const WOOD = 0xb07a45; // BS-1b: 'b' in an icon: a handle, a musket's stock

/** One white texture per pictogram (view/boardingIcons.ts). */
export function makeIconTextures(scene: Phaser.Scene): void {
  (Object.keys(ICONS) as IconKey[]).forEach((key) => {
    if (scene.textures.exists(`bi-${key}`)) return;
    const rows = ICONS[key];
    const size = iconSize(key);
    const colours = ICON_COLOURS[key];
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        if (c === '.' || c === undefined) continue;
        g.fillStyle(c === 'a' ? colours.accent : c === 'w' ? 0xffffff : c === 'b' ? WOOD : colours.base, 1).fillRect(x, y, 1, 1);
      }
    });
    g.generateTexture(`bi-${key}`, size.w, size.h);
    g.destroy();
  });
}
