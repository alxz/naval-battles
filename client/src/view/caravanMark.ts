// Squadrons 3 (your idea 9 Dec): the caravan badge. A circle with the caravan's serial number beside a ship's bars, "?" while a
// trader waits in port for an escort; the ships of one caravan share one colour in the lists. Pure: no Phaser.
import type { CaravanMark } from '../sim/convoy';

/** Eight distinct, readable colours (on a dark plate and on the sea); the number picks one, so a caravan keeps its colour. */
export const CARAVAN_COLOURS: readonly number[] = [0xffd23f, 0x4ecdc4, 0xff6b6b, 0xa0e75a, 0xc792ea, 0xff9f43, 0x6cb6ff, 0xf78fb3];

export const WAIT_COLOUR = 0xd8d8d8;

/** The colour of a mark, as a number (0xRRGGBB). */
export function markColour(mark: CaravanMark): number {
  return 'wait' in mark ? WAIT_COLOUR : CARAVAN_COLOURS[(mark.no - 1) % CARAVAN_COLOURS.length]!;
}

/** The same colour as '#rrggbb' (for Text). */
export function markCss(mark: CaravanMark): string {
  return `#${markColour(mark).toString(16).padStart(6, '0')}`;
}

/** The words of a mark: "3" or "?" (the badge) . */
export function markLabel(mark: CaravanMark): string {
  return 'wait' in mark ? '?' : String(mark.no);
}

/** The tag in a list line: "[C3]" or "[C?]". */
export function markTag(mark: CaravanMark | null): string {
  return mark ? `[C${markLabel(mark)}]` : '';
}
