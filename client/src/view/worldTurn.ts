// Pure helpers for the "world turns" view (M4f-1). In this mode your ship stays in the middle of the screen with its bow
// pointing north-east (the usual look of a pseudo-3D view) and the sea, the islands and the other ships turn around it.
// Angles in radians, 0 = east, clockwise (the sim rule); x east, y south.

/** Where your bow points on the screen when the world turns: north-east. */
export const BOW_ON_SCREEN_RAD = -Math.PI / 4;

export interface Vec {
  x: number;
  y: number;
}

/** How far the camera turns (clockwise, radians) so that a ship with this heading points north-east on the screen. 0 = the world stays still. */
export function turnAngle(worldTurns: boolean, headingRad: number): number {
  return worldTurns ? BOW_ON_SCREEN_RAD - headingRad : 0;
}

/** A vector turned clockwise by `turnRad` (the same turn the camera makes). */
export function rotate(v: Vec, turnRad: number): Vec {
  const c = Math.cos(turnRad);
  const s = Math.sin(turnRad);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/**
 * The screen position of a point of the world. `centre` = the world point that sits in the middle of the screen,
 * `s` = screen pixels per metre, the screen is width x height pixels.
 */
export function worldToScreen(p: Vec, centre: Vec, s: number, turnRad: number, width: number, height: number): Vec {
  const r = rotate({ x: (p.x - centre.x) * s, y: (p.y - centre.y) * s }, turnRad);
  return { x: width / 2 + r.x, y: height / 2 + r.y };
}

/** The opposite: the world point (metres) under a screen position. */
export function screenToWorld(p: Vec, centre: Vec, s: number, turnRad: number, width: number, height: number): Vec {
  const r = rotate({ x: p.x - width / 2, y: p.y - height / 2 }, -turnRad);
  return { x: centre.x + r.x / s, y: centre.y + r.y / s };
}

/** Half of the screen diagonal in pixels: a turned view needs the world out to this distance from its centre. */
export function halfDiagonal(width: number, height: number): number {
  return Math.hypot(width, height) / 2;
}
