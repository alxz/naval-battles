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
  if (phase === 'night') return { title: 'NIGHT FALLS', line: lanternsLit === null ? 'SHIPS ARE SEEN BY THEIR LANTERNS' : lanternsLit ? 'YOUR LANTERNS ARE LIT: K OR THE MOON PUTS THEM OUT' : 'YOU SAIL DARK: K OR THE MOON LIGHTS THE LANTERNS', good: true };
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
