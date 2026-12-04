// M4d-3 (your wish 4 Dec): a long press on a fire button (L, R, B, S) opens a small menu of the three kinds of shot, next to
// the button that was pressed: an icon, the name, one short line, and how many broadsides are left. Pure: places and rows.
import { AMMO } from '../sim/data';
import type { AmmoType, ShipState } from '../sim/types';
import { ammoSlots } from './ammoIcons';
import type { AmmoSlot } from './ammoIcons';
import type { Rect } from './hudLayout';

/** Hold the button this long (seconds) and the menu opens; a shorter press fires. */
export const LONG_PRESS_SECONDS = 0.35;
const ROW_H = 26;
const ROW_W = 150;
const GAP = 4;

export interface AmmoRow {
  type: AmmoType;
  name: string;
  hint: string;
  count: string; // "" = not counted (round shot)
  loaded: boolean;
  empty: boolean;
}

export function ammoRows(ship: ShipState): AmmoRow[] {
  return ammoSlots(ship).map((s: AmmoSlot) => ({ type: s.type, name: AMMO.types[s.type].name.toUpperCase(), hint: AMMO.types[s.type].hint, count: s.count, loaded: s.loaded, empty: s.empty }));
}

export interface AmmoMenuLayout {
  panel: Rect;
  rows: Rect[];
}

/**
 * The menu next to the pressed button: a button in the left half of the screen gets the menu on its right, one in the right half
 * on its left; the bottom of the menu is level with the button's bottom, kept on the screen.
 */
export function ammoMenuLayout(anchor: Rect, width: number, height: number, count = 3): AmmoMenuLayout {
  const w = Math.min(ROW_W, width - 2 * GAP);
  const h = count * ROW_H;
  const leftHalf = anchor.x + anchor.w / 2 < width / 2;
  const x = leftHalf ? anchor.x + anchor.w + GAP : anchor.x - GAP - w;
  const y = Math.max(GAP, Math.min(height - GAP - h, anchor.y + anchor.h - h));
  const px = Math.max(GAP, Math.min(width - GAP - w, x));
  const rows: Rect[] = Array.from({ length: count }, (_, i) => ({ x: px, y: y + i * ROW_H, w, h: ROW_H }));
  return { panel: { x: px, y, w, h }, rows };
}

/** Which row is under this point (-1: none). */
export function ammoRowAt(layout: AmmoMenuLayout, x: number, y: number): number {
  return layout.rows.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}
