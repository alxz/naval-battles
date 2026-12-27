// Pure helpers for the picture. No Phaser here, so they can be unit tested.

/** How the logical picture is laid onto the real screen. */
export interface PixelLayout {
  pixelScale: number; // device pixels per logical pixel: always a whole number
  width: number; // logical pixels
  height: number; // logical pixels
  cssZoom: number; // CSS pixels per logical pixel (pixelScale / devicePixelRatio)
}

/**
 * Integer pixel scaling (plan D27).
 * Every logical pixel becomes exactly `pixelScale` x `pixelScale` device pixels, so pixel art
 * never looks uneven. The height ends up close to `targetHeight`; the width follows the screen.
 *
 * cssWidth, cssHeight: the window size in CSS pixels; dpr: window.devicePixelRatio.
 * minWidth: the narrowest logical width allowed (0 = no limit); a tall window gets a smaller scale.
 */

/** A touch screen held upright (portrait): the game asks to turn it sideways (M3 step 4c). */
export function isPortraitTouch(cssWidth: number, cssHeight: number, touch: boolean): boolean {
  return touch && cssHeight > cssWidth;
}
export function pixelLayout(cssWidth: number, cssHeight: number, dpr: number, targetHeight: number, minWidth = 0, lowerBy = 0): PixelLayout {
  const deviceWidth = Math.round(cssWidth * dpr);
  const deviceHeight = Math.round(cssHeight * dpr);
  // A tall, narrow window (M3 step 4c): never fewer than `minWidth` logical pixels across,
  // or the HUD panels would not fit side by side.
  const byWidth = minWidth > 0 ? Math.floor(deviceWidth / minWidth) : Infinity;
  const base = Math.max(1, Math.min(Math.round(deviceHeight / targetHeight), byWidth));
  // UI-11: LARGE letters of a fight screen: one scale higher, if the smallest layout still fits (a phone 844 x 390).
  if (lowerBy < 0) return layoutOf(deviceWidth, deviceHeight, deviceWidth / (base + 1) >= LARGE_MIN_W && deviceHeight / (base + 1) >= LARGE_MIN_H ? base + 1 : base, dpr);
  // M4g-4: the phone's STANDARD text size is one whole scale lower, but never below x2 (and never above what the screen gave).
  const pixelScale = lowerBy > 0 ? Math.max(Math.min(base, 2), base - lowerBy) : base;
  return layoutOf(deviceWidth, deviceHeight, pixelScale, dpr);
}

const LARGE_MIN_W = 420;
const LARGE_MIN_H = 194;

function layoutOf(deviceWidth: number, deviceHeight: number, pixelScale: number, dpr: number): PixelLayout {
  return {
    pixelScale,
    // Round up: the picture may be a few device pixels bigger than the window (cut off at the edges),
    // never smaller (no black bars).
    width: Math.ceil(deviceWidth / pixelScale),
    height: Math.ceil(deviceHeight / pixelScale),
    cssZoom: pixelScale / dpr,
  };
}

/** A phone is a touch screen whose short side is small. A tablet counts as a computer here. */
export function isPhoneScreen(cssWidth: number, cssHeight: number, touch: boolean, maxShortSide: number): boolean {
  return touch && Math.min(cssWidth, cssHeight) < maxShortSide;
}
