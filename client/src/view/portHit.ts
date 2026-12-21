// HC-4 (your test 21 Dec): a click inside the port ring no longer opens the card; only the buoy in the middle, the town (its square and
// buildings) and the name do. Pure: where is a click, in metres, in relation to a port?

export interface PortSpot {
  x: number; // the buoy (the anchorage centre), metres
  y: number;
  townX: number; // the middle of the town (its square), metres
  townY: number;
}

export const BUOY_PX = 20; // the buoy sprite and a finger's width round it, on the screen
export const TOWN_RADIUS_M = 42; // the town: the square and the buildings round it

/** The index of the port whose buoy or town lies under (wx, wy), or -1. `s` is pixels per metre now. */
export function portHitIndex(spots: readonly PortSpot[], wx: number, wy: number, s: number): number {
  let best = -1;
  let bestD = Infinity;
  const buoyM = BUOY_PX / Math.max(s, 0.01);
  spots.forEach((p, i) => {
    const dBuoy = Math.hypot(p.x - wx, p.y - wy);
    const dTown = Math.hypot(p.townX - wx, p.townY - wy);
    const hit = dBuoy <= buoyM || dTown <= TOWN_RADIUS_M;
    const d = Math.min(dBuoy, dTown);
    if (hit && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
