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

/** How far past the head of the pier the (i) button stands (screen pixels), and the margins it keeps from the edges. */
export const INFO_PAST_PIER_PX = 48;
export const INFO_MARGIN = { side: 28, top: 56, bottom: 76 } as const;

/**
 * TAV-4 (your note 23 Dec): where the port's (i) button floats, on the page: just past the head of the pier, along the pier, and always on the
 * screen. `foot` and `head`: the two ends of the pier in page pixels; `w`, `h`: the size of the page.
 */
export function infoButtonSpot(foot: { x: number; y: number }, head: { x: number; y: number }, w: number, h: number): { x: number; y: number } {
  const len = Math.hypot(head.x - foot.x, head.y - foot.y);
  const k = len > 0 ? INFO_PAST_PIER_PX / len : 0;
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(Math.max(lo, hi), v));
  return {
    x: Math.round(clamp(head.x + (head.x - foot.x) * k, INFO_MARGIN.side, w - INFO_MARGIN.side)),
    y: Math.round(clamp(head.y + (head.y - foot.y) * k, INFO_MARGIN.top, h - INFO_MARGIN.bottom)),
  };
}
