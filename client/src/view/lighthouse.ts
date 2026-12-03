// M3b 3z (your wishes 2 Dec): the pure part of a lighthouse: how tall it is drawn, where its lantern is and how its beam turns.

export interface Lighthouse {
  name: string;
  x: number;
  y: number;
  heightM: number;
}

/** Seconds for the beam to go once round. */
export const BEAM_PERIOD_S = 9;

/** The beam's heading, radians (0 = east, clockwise), `seconds` after the start; `phase` (0..1) keeps two lights from turning together. */
export function beamHeadingRad(seconds: number, phase = 0): number {
  return (((seconds / BEAM_PERIOD_S + phase) % 1) + 1) % 1 * Math.PI * 2;
}

/** The lantern's place on the picture: the tower's height lifts it straight up the screen (the same oblique view as the houses). */
export function lanternAt(light: Lighthouse): { x: number; y: number } {
  return { x: light.x, y: light.y - light.heightM + 3 };
}

/** A light's own start phase for its beam, from its name (a fixed 0..1). */
export function beamPhase(name: string): number {
  let h = 17;
  for (let i = 0; i < name.length; i++) h = (Math.imul(h, 31) + name.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}
