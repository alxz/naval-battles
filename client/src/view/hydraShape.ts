// HYD-1: the shape of a neck of the hydra and the arc of her fire, for scenes/HydraView.ts. Pure: no Phaser.
import { headsUp } from '../sim/hydra';
import type { World } from '../sim/types';

export interface NeckPoint {
  /** To the right on the screen, and up, metres from where the neck leaves the water. */
  r: number;
  u: number;
  /** Half the thickness. */
  w: number;
}

const RINGS = 15;
export const NECK_M = 38;

/** A neck from the water up: it leans back from what it looks at (`way` 1 right, -1 left), then bends over to it. `tall` 0..1: how far it is out. */
export function neckPoints(tall: number, clock: number, way: number): NeckPoint[] {
  const sway = Math.sin(clock * 1.3) * 2.2;
  return Array.from({ length: RINGS }, (_, i) => {
    const f = (i / (RINGS - 1)) * tall;
    return { r: way * (-15 * Math.sin(f * Math.PI * 0.85) + 13 * f * f) + sway * f, u: NECK_M * Math.sin(f * Math.PI * 0.53), w: 7 - 3 * f };
  });
}

/** Which way a head looks on the screen: 1 to the right, -1 to the left. */
export const facing = (from: { x: number; y: number }, to: { x: number; y: number }, side: { x: number; y: number }): 1 | -1 => ((to.x - from.x) * side.x + (to.y - from.y) * side.y >= 0 ? 1 : -1);

/** How high the fire is over the water after the share `t` of its way: out of the mouth, a little up, down to the water. */
export const arcHeight = (t: number): number => NECK_M * (1 - t) * (1 + 1.1 * t);

/** What of the beasts of the sea can be aimed at now: the ghost ships, arms of the kraken, heads of the hydra. */
export function beastParts(world: Pick<World, 'legends' | 'tick'>): { x: number; y: number }[] {
  const l = world.legends;
  return [l?.dutchman, l?.ghost, ...(l?.kraken?.tentacles.filter((t) => !t.cut) ?? []), ...headsUp(world)].filter((q) => q !== undefined);
}
