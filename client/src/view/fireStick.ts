// MOB-3 (your idea 26 Dec): the fire joystick of a touch screen. The game holds the aim on the target; a finger on the joystick shifts it (left, right,
// farther, nearer), the shift stays and goes with the target; a tap fires. Pure: no Phaser. Numbers: data/view.json "fireStick".
import type { AimReason } from '../sim/aim';
import { rotate } from './worldTurn';

export interface Vec {
  x: number;
  y: number;
}

export interface StickRules {
  /** The longest shift from a target, metres. */
  shiftM: number;
  /** A finger that moved less is a tap, pixels. */
  tapPx: number;
  /** A finger that lay still longer is no tap, seconds: it only looked. */
  tapSeconds: number;
}

/** No longer than `max`. */
export function clampLength(v: Vec, max: number): Vec {
  const d = Math.hypot(v.x, v.y);
  return d <= max || d === 0 ? { x: v.x, y: v.y } : { x: (v.x * max) / d, y: (v.y * max) / d };
}

/**
 * The shift (metres, on the sea) after the finger moved by (dx, dy) pixels from where it came down. `from`: the shift it began with, so a second
 * touch goes on from the first. The whole radius of the joystick is the whole way `maxM`. `turn`: the turn of the view: left on the screen is left.
 */
export function dragShift(from: Vec, dx: number, dy: number, radiusPx: number, maxM: number, turn: number): Vec {
  const k = maxM / Math.max(1, radiusPx);
  const d = rotate({ x: dx * k, y: dy * k }, -turn);
  return clampLength({ x: from.x + d.x, y: from.y + d.y }, maxM);
}

/** Where the knob stands from the middle of the joystick, pixels. */
export function knobAt(shift: Vec, maxM: number, travelPx: number, turn: number): Vec {
  const d = rotate(clampLength(shift, maxM), turn);
  return { x: (d.x / maxM) * travelPx, y: (d.y / maxM) * travelPx };
}

export type StickState = 'none' | 'arc' | 'range' | 'reload' | 'crew' | 'hasty' | 'settled';

/** What a tap would do now. */
export function stickState(aim: boolean, reason: AimReason, settle: number): StickState {
  if (!aim) return 'none';
  if (reason !== 'ok') return reason;
  return settle >= 0.98 ? 'settled' : 'hasty';
}

/** One short word on the knob (four letters fit on a phone; the mark is never shown). */
export function stickWord(s: StickState, reloadS: number): string {
  if (s === 'none') return 'AIM|stick';
  if (s === 'arc') return 'TURN|stick';
  if (s === 'range') return 'FAR|stick';
  if (s === 'crew') return 'MEN!|stick';
  if (s === 'reload') return String(Math.max(1, Math.ceil(reloadS)));
  return 'FIRE|stick';
}

export const STICK_COLOUR: Record<StickState, number> = { none: 0xc8d7e6, arc: 0xff7a5a, range: 0xff7a5a, crew: 0xff7a5a, reload: 0x9aa5ad, hasty: 0xffe066, settled: 0x7ee06a };

/** The next target: nearest first, round and round. */
export function nextTarget(foes: readonly { id: number; m: number }[], now: number | null): number | null {
  const list = [...foes].sort((a, b) => a.m - b.m);
  const i = list.findIndex((f) => f.id === now);
  return list[(i + 1) % Math.max(1, list.length)]?.id ?? null;
}

/** FULL help: does the bosun fire now? Settled guns, at least half of the side loaded, no finger on the joystick, a clear line. */
export function bosunFires(s: StickState, ready: number, guns: number, held: boolean, clear: boolean): boolean {
  return s === 'settled' && !held && clear && ready >= Math.ceil(guns / 2);
}
