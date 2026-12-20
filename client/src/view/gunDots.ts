/** Distance of the key disc's centre from the side edge of the gun panel (room for the ring of gun circles). */
export const GUN_DISC_INSET = 24;
/** Radius of the ring of gun circles round the key disc (the disc itself is 12 px). */
export const GUN_RING_R = 18;

/** GN-2b: where the circle of every gun goes: on a ring round the key disc, the first at the top, then clockwise. */
export function gunRing(guns: number): { dx: number; dy: number }[] {
  const out: { dx: number; dy: number }[] = [];
  for (let i = 0; i < guns; i++) {
    const a = -Math.PI / 2 + (i / guns) * Math.PI * 2;
    out.push({ dx: Math.cos(a) * GUN_RING_R, dy: Math.sin(a) * GUN_RING_R });
  }
  return out;
}
