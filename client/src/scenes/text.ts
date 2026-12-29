import type Phaser from 'phaser';
import { assetUrl } from '../assets';
import { shown } from '../view/lang';

// Text in a pixel-art game (M2 UI review, 15 Nov).
//
// The whole picture is drawn in "logical" pixels and then scaled up by a whole number
// (x3 on a computer, x4 on a phone). Text must therefore be drawn exactly on that logical
// grid, one texture pixel per logical pixel (resolution 1). Fonts drawn bigger and then
// squeezed into the grid look broken and shimmer, which is what you saw.
//
// So we use two real pixel fonts (SIL Open Font License, files in public/assets/fonts):
//   Press Start 2P  the main font: clear letters and digits; crisp only at 8, 16, 24 or 32 px
//   Silkscreen      narrow, for dense text (debug, labels); crisp at 8 or 16 px
// Russian letters (L10N-1) are in files of their own under the SAME two names, so no style knows about them: the browser takes a letter from the file
// whose range has it. Silkscreen has no Russian: there they come from Tiny5 (tools/make_fonts.py). They are loaded in every language: a captain of a LAN
// game may have a Russian name.
// Use only the sizes below, and whole-pixel positions.

export const FONT_MAIN = '"Press Start 2P"';
export const FONT_SMALL = 'Silkscreen';

/** One texture pixel per logical pixel (see above). */
export const TEXT_RESOLUTION = 1;

export type TextKind = 'small' | 'main' | 'wide' | 'big' | 'huge';

const KINDS: Record<TextKind, { family: string; size: number }> = {
  small: { family: FONT_SMALL, size: 8 }, // debug text, ring labels, units
  main: { family: FONT_MAIN, size: 8 }, // most HUD text
  wide: { family: FONT_SMALL, size: 16 }, // MOB-3b: one big word on a button of a phone (narrower than `big`)
  big: { family: FONT_MAIN, size: 16 }, // speed, banner title
  huge: { family: FONT_MAIN, size: 24 }, // touch button labels
};

/**
 * Change a text's words and colour only when they really change (M3 step 6e, speed). Phaser draws a
 * text again into its own picture and sends that picture to the graphics card on every setColor, even
 * with the same colour: the HUD did that 7 times a frame, the arena 14 times.

 * L10N-2a: `text` is English; here it becomes the language of the player. Who measures or wraps a text before it is drawn asks shown() himself.
 */
export function paint(t: Phaser.GameObjects.Text, text: string, colour?: string): Phaser.GameObjects.Text {
  return paintRaw(t, shown(text), colour);
}

/** L10N-2b: a word wider than its button is written in the small letters (8 px); `px`: its usual size. Call it after paint(). */
export function fitWord(t: Phaser.GameObjects.Text, px: number, maxW: number): Phaser.GameObjects.Text {
  if (t.style.fontSize !== `${px}px`) t.setFontSize(px);
  return t.width > maxW ? t.setFontSize(8) : t;
}

/** The words as they are: the arena and the test tools, which stay English. */
export function paintRaw(t: Phaser.GameObjects.Text, text: string, colour?: string): Phaser.GameObjects.Text {
  if (t.text !== text) t.setText(text);
  if (colour !== undefined && t.style.color !== colour) t.setColor(colour);
  return t;
}

/**
 * Put a text where its picture's top-left corner falls on a whole pixel, whatever its origin. A text centred (origin 0.5)
 * with an odd width, or one that follows a moving ship at fractional places, otherwise lies on half pixels and seems to
 * tremble (M4e-5).
 */
export function snap(t: Phaser.GameObjects.Text, x: number, y: number): Phaser.GameObjects.Text {
  const ox = t.width * t.originX;
  const oy = t.height * t.originY;
  return t.setPosition(Math.round(x - ox) + ox, Math.round(y - oy) + oy);
}

/** The text style for one kind of text. */
export function textStyle(kind: TextKind, colour = '#ffffff'): Phaser.Types.GameObjects.Text.TextStyle {
  const k = KINDS[kind];
  return { fontFamily: k.family, fontSize: `${k.size}px`, color: colour, resolution: TEXT_RESOLUTION };
}

const RUSSIAN = 'U+0400-04FF, U+2116';
const FONT_FILES: readonly (readonly [family: string, file: string, range?: string])[] = [
  ['Press Start 2P', 'assets/fonts/press-start-2p.woff2'],
  ['Silkscreen', 'assets/fonts/silkscreen.woff2'],
  ['Press Start 2P', 'assets/fonts/press-start-2p-ru.woff2', RUSSIAN],
  ['Silkscreen', 'assets/fonts/tiny5-ru.woff2', RUSSIAN],
];

/**
 * Load the fonts before the game starts: Phaser draws text once into a texture and measures
 * the font only once, so a font that arrives later leaves fallback letters and cut-off digits
 * (seen on the iPhone, 15 Nov: Safari said "ready" before the files were there).
 * So we fetch the font files ourselves (FontFace), add them to the page, and then make sure
 * the browser can really draw with them before the game starts.
 */
export async function loadFonts(): Promise<void> {
  try {
    const faces = await Promise.all(FONT_FILES.map(([family, file, range]) => new FontFace(family, `url(${assetUrl(file)})`, range ? { unicodeRange: range } : {}).load()));
    for (const face of faces) document.fonts.add(face);
    await document.fonts.ready;
    // Belt and braces: wait (at most 3 s) until the fonts answer "yes, I can draw this".
    const ready = (): boolean => [FONT_MAIN, FONT_SMALL].every((f) => document.fonts.check(`8px ${f}`, 'AЯ'));
    for (let i = 0; i < 60 && !ready(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  } catch {
    // No font? The game still runs with the browser's fallback font.
  }
}
