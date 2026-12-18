// M3b 3z / 3aa (your wishes 2 Dec): the pure part of a lighthouse: where its lantern is and how its flame flickers.
// (3aa: the turning beam is gone: "just a burning light is enough".)

export interface Lighthouse {
  name: string;
  x: number;
  y: number;
  heightM: number;
}

/** The lantern's place on the picture: the tower's height lifts it straight up the screen (the same oblique view as the houses). */
export function lanternAt(light: Lighthouse): { x: number; y: number } {
  return { x: light.x, y: light.y - light.heightM + 0.6 }; // LS-3b: the middle of the lantern room, at the top of the tower (it was 2.4 m too low)
}

/** A light's own phase for its flicker, from its name (a fixed 0..1). */
export function beamPhase(name: string): number {
  let h = 17;
  for (let i = 0; i < name.length; i++) h = (Math.imul(h, 31) + name.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

/** How bright the flame is, 0.7..1: a slow breathing and a quicker small flicker. */
export function flameBrightness(seconds: number, phase = 0): number {
  const t = seconds + phase * 10;
  return 0.85 + 0.09 * Math.sin(t * 1.3) + 0.06 * Math.sin(t * 5.1 + 1.7);
}
