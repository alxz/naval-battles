// VB-2b: the small signs that tell the captain what each side of a village is: BUSHES, FOREST, CLIFFS, LAKE. Drawn before the fight only.
import type { LandKind, VillageLand } from '../sim/types';
import type { IconKey } from '../view/boardingIcons';
import type { Rect } from '../view/boardingLayout';
import { LAND_HELP, LAND_INKS, LAND_SIGNS, LAND_WORDS } from '../view/villageScenery';
import { GATE_GUN } from '../view/assaultFight';
import { INK } from './BoardPainter';
import type { BoardPainter } from './BoardPainter';

type Place = { x: number; y: number };

/** The signs on the field; the gate has one only when it is not in the open. */
export function drawLand(u: BoardPainter, toScreen: (p: Place) => Place, field: Rect, land: VillageLand, help: Record<LandKind, string> = LAND_HELP, fireAt = -1): void {
  land.sides.forEach((kind, i) => {
    if (i === 1 && kind === 'open') return;
    let c = toScreen(LAND_SIGNS[i]!);
    // A low screen shows the village only: the sign stands over the watch, clear of the buttons below.
    if (c.y + 25 > field.y + field.h - 46) c = toScreen({ x: LAND_SIGNS[i]!.x + (i === 0 ? 47 : i === 2 ? -49 : 0), y: i === 1 ? 88 : 94 });
    const why = i === fireAt && kind === 'bush' ? 'LIT BY A FIRE' : help[kind]; // VB-2c
    const w = Math.max(LAND_WORDS[kind].length * 8, why.length * 7) + 10;
    const x = Math.max(4, Math.min(field.w - w - 4, Math.round(c.x - w / 2)));
    const y = Math.max(field.y + 4, Math.min(field.y + field.h - 30, c.y));
    u.plate({ x, y, w, h: 25 }, INK.panel, LAND_INKS[kind], 0.9, 2);
    u.text('main', LAND_WORDS[kind], x + w / 2, y + 4, '#ffffff', 0.5, w - 4);
    u.text('small', why, x + w / 2, y + 14, '#c5d2de', 0.5, w - 4);
  });
}

const LAND_ICONS: Record<LandKind, IconKey> = { open: 'eye', bush: 'bushes', forest: 'tree', rock: 'cliff', lake: 'water' };

/**
 * MOB-3b: the same signs for a touch screen: the land as a picture and how many men watch there, big. Returns the places, so a tap can tell more.
 * `watch`: a number, "?" or "" for each side.
 */
export function drawLandShort(u: BoardPainter, toScreen: (p: Place) => Place, field: Rect, land: VillageLand, watch: readonly string[], fireAt = -1, close = false): (Rect | null)[] {
  return land.sides.map((kind, i) => {
    let c = toScreen(LAND_SIGNS[i]!);
    if (close && (c.x < field.x || c.x > field.x + field.w || c.y < field.y || c.y > field.y + field.h)) return null; // looked at closer: this side is not on the screen
    if (!close && c.y + 30 > field.y + field.h - 34) c = toScreen({ x: LAND_SIGNS[i]!.x + (i === 0 ? 47 : i === 2 ? -49 : 0), y: i === 1 ? 88 : 94 });
    const words = watch[i] ?? '';
    const w = words === '' ? 34 : 40 + words.length * 12;
    const x = Math.max(4, Math.min(field.w - w - 4, Math.round(c.x - w / 2)));
    const y = Math.max(field.y + 4, Math.min(field.y + field.h - 34, c.y));
    const r = { x, y, w, h: 28 };
    u.plate(r, INK.panel, LAND_INKS[kind], 0.9, 2);
    u.icon(i === fireAt ? 'bomb' : i === 1 && kind === 'open' ? 'man' : LAND_ICONS[kind], x + 17, y + 14, 2);
    if (words !== '') u.text('wide', words, x + 34, y + 6, '#ffffff', 0);
    return r;
  });
}

/** VB-2d: the gun that waits at the gate has a name of its own, or it is taken for a cart. */
export function drawGateGun(u: BoardPainter, toScreen: (p: Place) => Place): void {
  const c = toScreen({ x: GATE_GUN.x + 17, y: GATE_GUN.y - 13 });
  u.plate({ x: c.x, y: c.y, w: 32, h: 13 }, INK.red, INK.light);
  u.text('main', 'GUN', c.x + 16, c.y + 3, '#ffffff');
}

/** In the panel: this road is no road. */
export function drawCliff(u: BoardPainter, r: Rect, words: string, why: string): void {
  u.plate(r, INK.dim, INK.edge);
  u.text('main', words, r.x + r.w / 2, r.y + r.h / 2 - 9, '#c5d2de', 0.5, r.w - 6);
  u.text('small', why, r.x + r.w / 2, r.y + r.h / 2 + 4, '#9fb0c0', 0.5, r.w - 6);
}
