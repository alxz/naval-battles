// M4-6 (your note 3 Dec): pinch to zoom on a phone or an iPad. Pure: the scene feeds the distance between two fingers.

/** Fingers this much further apart (x1.3) zoom in one step, this much closer (/1.3) zoom out one step. */
export const PINCH_RATIO = 1.2; // M4e-5c: a little easier (was 1.3)

export class PinchTracker {
  private base = 0;

  /** The distance between the two fingers now (px); returns +1 (zoom in), -1 (zoom out) or 0. */
  move(distance: number): 1 | -1 | 0 {
    if (distance <= 0) return 0;
    if (this.base === 0) {
      this.base = distance;
      return 0;
    }
    const ratio = distance / this.base;
    if (ratio >= PINCH_RATIO) {
      this.base = distance;
      return 1;
    }
    if (ratio <= 1 / PINCH_RATIO) {
      this.base = distance;
      return -1;
    }
    return 0;
  }

  /** A finger was lifted: the next pinch starts afresh. */
  end(): void {
    this.base = 0;
  }
}

/** A finger that went down on the sea (not on a button): the buttons sit in the corners and along the top and bottom. */
export function onSea(x: number, y: number, width: number, height: number): boolean {
  return x > width * 0.12 && x < width * 0.88 && y > height * 0.15 && y < height * 0.7;
}

/**
 * GN-1b / GN-2b: may a click at (x, y) fire in AIMED mode? The first version cut fixed boxes round the screen (the whole bottom band of the
 * gun panel, the compass and the minimap columns), so a target 100 m or more on the lower side of the ship sat "under" the gun panel and the
 * click was thrown away. Now only the REAL rectangles of the panels (`panels`) block a click; on touch screens also a thin edge for the strips.
 */
export function onAimSea(x: number, y: number, width: number, height: number, panels: readonly { x: number; y: number; w: number; h: number }[] = [], touch = false): boolean {
  const edge = touch ? 0.08 : 0.01;
  if (x < width * edge || x > width * (1 - edge) || y < height * 0.01) return false;
  for (const r of panels) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return false;
  return true;
}
