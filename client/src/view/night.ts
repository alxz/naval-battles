// LS-2 (D110): the night as the screen shows it. Pure: no Phaser.
import { DAYLIGHT } from '../sim/daylight';

/** The darkness of the veil over the sea for this light: 0 by day, `max` at full night (smooth in between). */
export function nightShade(light: number, max = 0.58): number {
  const dark = Math.max(0, Math.min(1, (1 - light) / (1 - DAYLIGHT.nightLight)));
  return max * dark;
}

/** The time of day as a ship's clock would say it: the morning starts at 5:00, a day of 24 hours over dayLengthS. */
export function clockWords(clockS: number, dayLengthS = DAYLIGHT.dayLengthS): string {
  const hours = (5 + (clockS / dayLengthS) * 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** The message when night falls or dawn breaks (for your MESSAGES list), or null for the other phases. */
export function phaseMessage(phase: string, lanternsLit: boolean | null): { title: string; line: string; good: boolean } | null {
  if (phase === 'night') return { title: 'NIGHT FALLS', line: lanternsLit === null ? 'SHIPS ARE SEEN BY THEIR LANTERNS' : lanternsLit ? 'YOUR LANTERNS ARE LIT: K OR THE LANTERN BUTTON PUTS THEM OUT' : 'YOU SAIL DARK AND SLOW: K OR THE LANTERN BUTTON LIGHTS THEM', good: true };
  if (phase === 'morning') return { title: 'DAWN', line: 'THE NIGHT IS OVER', good: true };
  return null;
}

/**
 * LS-2: the port picture at night: every pixel darker and bluer by `dark` (0 day .. 1 night), except the warm bright ones
 * (lamps, lit windows, the sun's glow) which stay lit. Returns a new array (RGBA).
 */
export function nightPicture(rgba: ArrayLike<number>, dark: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(new ArrayBuffer(rgba.length));
  const d = Math.max(0, Math.min(1, dark));
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i]!;
    const g = rgba[i + 1]!;
    const b = rgba[i + 2]!;
    const warm = r > 200 && g > 140 && b < 140;
    const k = warm ? 1 : 1 - 0.68 * d;
    out[i] = r * k * (warm ? 1 : 1 - 0.25 * d);
    out[i + 1] = g * k * (warm ? 1 : 1 - 0.12 * d);
    out[i + 2] = Math.min(255, b * k + 18 * d);
    out[i + 3] = rgba[i + 3]!;
  }
  return out;
}

/**
 * LS-3b (your wish 18 Dec): where a ship carries her lanterns. `f` is along the ship (+1 the bow end of her half length, -1 the stern
 * end), `side` across (+1 starboard side, -1 port side, in half beams). Two for a small ship (bow, stern); three for a middle one
 * (one forward, two in the rear third); four for a big one (bow, port, starboard, stern).
 */
export function lanternSpots(count: number): { f: number; side: number }[] {
  if (count >= 4) return [{ f: 0.8, side: 0 }, { f: 0, side: -1 }, { f: 0, side: 1 }, { f: -0.85, side: 0 }];
  if (count === 3) return [{ f: 0.8, side: 0 }, { f: -0.55, side: -0.55 }, { f: -0.55, side: 0.55 }];
  return [{ f: 0.8, side: 0 }, { f: -0.85, side: 0 }];
}

/**
 * LS-3b: the sky dial (the day-night indicator). The upper half of the dial is the day (morning, day, evening from the left over the
 * top to the right), the lower half the night. Returns the angle of the sun or moon marker (radians, 0 = right, clockwise on a
 * screen: pi = left, 3pi/2 = top, pi/2 = bottom) and the angles where the four phases begin.
 */
export function skyDial(clockS: number, p = DAYLIGHT): { angle: number; edges: { morning: number; day: number; evening: number; night: number } } {
  const up = p.morningShare + p.dayShare + p.eveningShare; // the share of the day shown on the upper half
  const f = Math.max(0, Math.min(1, clockS / p.dayLengthS));
  const angle = f < up ? Math.PI + Math.PI * (f / up) : Math.PI * ((f - up) / (1 - up));
  const at = (share: number): number => Math.PI + Math.PI * (share / up);
  return { angle, edges: { morning: Math.PI, day: at(p.morningShare), evening: at(p.morningShare + p.dayShare), night: 2 * Math.PI } };
}
