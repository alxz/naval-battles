// HC-6b (your design 21 Dec): the gun panel of a computer is a thin strip: a cannon with a circle for every gun of the port side under it,
// the angle and the range in the middle, a cannon with the circles of the starboard side. Many guns stand in two rows. The bow and stern
// guns are thin bars in the middle (view/chaserBar.ts). No letters: the keys show when the mouse is over a part. Pure: no Phaser.
import type { Rect } from './hudLayout';

/** The width of a battery at each end of the strip. */
export const BATTERY_W = 58;
/** The radius of a gun's circle and the distance between two. */
export const GUN_DOT_R = 3;
export const GUN_DOT_STEP = 9;
/** More guns than this stand in two rows. */
export const GUNS_IN_A_ROW = 6;

export type GunPanelPart = 'port' | 'middle' | 'starboard';

/** The three parts of the strip. */
export function gunPanelParts(panel: Rect): Record<GunPanelPart, Rect> {
  return {
    port: { x: panel.x, y: panel.y, w: BATTERY_W, h: panel.h },
    middle: { x: panel.x + BATTERY_W, y: panel.y, w: panel.w - 2 * BATTERY_W, h: panel.h },
    starboard: { x: panel.x + panel.w - BATTERY_W, y: panel.y, w: BATTERY_W, h: panel.h },
  };
}

/** Which part of the strip is under this point (null: none). */
export function gunPanelPartAt(panel: Rect, x: number, y: number): GunPanelPart | null {
  if (x < panel.x || x >= panel.x + panel.w || y < panel.y || y >= panel.y + panel.h) return null;
  return x < panel.x + BATTERY_W ? 'port' : x >= panel.x + panel.w - BATTERY_W ? 'starboard' : 'middle';
}

/** The centres of the circles of a battery, under its cannon: gun 0 (at the bow) first; more than GUNS_IN_A_ROW in two rows. */
export function batteryDots(part: Rect, guns: number): { x: number; y: number }[] {
  if (guns <= 0) return [];
  const rows = guns > GUNS_IN_A_ROW ? 2 : 1;
  const perRow = Math.ceil(guns / rows);
  const bottom = part.y + part.h - GUN_DOT_R - 2;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < guns; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, guns - row * perRow);
    const x0 = part.x + part.w / 2 - ((inRow - 1) * GUN_DOT_STEP) / 2;
    const y = rows === 2 ? bottom - (1 - row) * (2 * GUN_DOT_R + 1.5) : bottom - 4;
    out.push({ x: Math.round(x0 + (i - row * perRow) * GUN_DOT_STEP), y: Math.round(y) });
  }
  return out;
}

/** NAV-2 (your idea 30 Dec): what is in the guns, a small sign beside each battery: right of the port cannon, left of the starboard one. The middles of the two signs. */
export function shotSpots(panel: Rect): { x: number; y: number }[] {
  const { middle } = gunPanelParts(panel);
  const y = panel.y + 13;
  return [{ x: middle.x + SHOT_W / 2 + 1, y }, { x: middle.x + middle.w - SHOT_W / 2 - 1, y }];
}
export const SHOT_W = 22;

/** The words of the hint over a part of the strip. `loaded` / `guns`: of that battery; `auto`: the guns lay themselves (aimed fire). */
export function gunPanelHint(part: GunPanelPart, loaded: number, guns: number, auto: boolean, bow: number, stern: number): string[] {
  if (part !== 'middle') return [`${part === 'port' ? 'Q' : 'E'}: fire the ${part} guns (${loaded} of ${guns} loaded)`];
  const lines = [auto ? 'Angle: automatic (B: by hand)' : '+ / -: raise or lower the guns'];
  if (bow > 0) lines.push('SPACE: bow gun');
  if (stern > 0) lines.push('SHIFT + SPACE: stern gun');
  return lines;
}
