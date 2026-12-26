// MOB-2 (your test 26 Dec): the camera of a fight on a touch screen. It stands farther off, and it moves aside so that your ship AND the enemy lie
// in the free middle of the screen, never under the movement pad, the guns or the panels. Pure: no Phaser. Numbers: data/view.json "fightCamera".
import type { Point } from './combatCamera';
import { crossRects, hudLayout } from './hudLayout';
import type { Rect } from './hudLayout';
import { rotate } from './worldTurn';

/** The part of the screen where nothing stands on the sea: between the two crosses, under the top panels, above the target card. */
export function freeSea(width: number, height: number): Rect {
  const { move, fire } = crossRects(width, height);
  const l = hudLayout(width, height, true);
  const [a, b] = move.x < fire.x ? [move, fire] : [fire, move]; // (MOB-3: the left hand on the guns)
  const x = a.x + a.w;
  const y = l.ship.y + l.ship.h;
  return { x, y, w: b.x - x, h: l.target.y - y };
}

/** One axis, pixels: how far the camera moves from your ship. `d`: the enemy from your ship; the free strip from `lo` to `hi`; `mid`: the middle of the screen. */
export function shiftOnAxis(d: number, lo: number, hi: number, mid: number, lean: number): number {
  // where the camera may stand so that a ship at `at` (from yours) is inside the strip
  const from = (at: number): number => mid + at - hi;
  const to = (at: number): number => mid + at - lo;
  const want = Math.max(from(d), Math.min(to(d), d * lean));
  return Math.max(from(0), Math.min(to(0), want)); // too far apart for both: your own ship stays
}

export interface FightCameraRules {
  zoom: number;
  /** The camera leans this share of the way to the enemy, also when both fit without it. */
  lean: number;
  /** A ship needs this much room round its centre, pixels. */
  marginPx: number;
  /** The camera leaves its enemy for another only when that one is nearer than this share of his distance. */
  switchShare: number;
}

/** Where the camera stands from your ship, metres. `s`: pixels a metre; `turn`: the turn of the view (M4f-1). */
export function fightShift(me: Point, foe: Point, s: number, width: number, height: number, turn: number, r: FightCameraRules): Point {
  const free = freeSea(width, height);
  const d = rotate({ x: foe.x - me.x, y: foe.y - me.y }, turn);
  const x = shiftOnAxis(d.x * s, free.x + r.marginPx, free.x + free.w - r.marginPx, width / 2, r.lean);
  const y = shiftOnAxis(d.y * s, free.y + r.marginPx, free.y + free.h - r.marginPx, height / 2, r.lean);
  return rotate({ x: x / s, y: y / s }, -turn);
}

/** Whom the camera frames: the ship you aim at; else the one it had, until another is clearly nearer. */
export function framedFoe(foes: readonly { id: number; m: number }[], had: number | null, aimed: number | null, switchShare: number): number | null {
  if (aimed !== null && foes.some((f) => f.id === aimed)) return aimed;
  const near = foes.reduce<{ id: number; m: number } | null>((b, f) => (b === null || f.m < b.m ? f : b), null);
  const old = foes.find((f) => f.id === had);
  return old && near && near.m > old.m * switchShare ? old.id : (near?.id ?? null);
}
