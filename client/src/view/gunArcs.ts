// HC-6 (your design 21 Dec): on a phone the readiness of the guns is drawn round the ship: a half arc ahead (bow guns), astern
// (stern guns) and one on each side (the broadside), cut into one piece per gun. Pure layout; the picture is scenes/GunArcs.ts.

export type ArcSide = 'bow' | 'stern' | 'port' | 'starboard';

/** The part of the ellipse each battery takes, in degrees from the bow (clockwise, so the starboard side is +90). */
export const ARC_SPAN_DEG: Record<ArcSide, [number, number]> = {
  bow: [-45, 45],
  starboard: [55, 125],
  stern: [135, 225],
  port: [235, 305],
};

/** Distance of the arcs from the hull, in screen pixels (a few pixels clear of the bow, not too close). */
export const ARC_GAP_PX = 10;
/** The share of a piece that is left empty between it and the next one. */
export const ARC_PIECE_GAP = 0.08;

export interface ArcPiece {
  side: ArcSide;
  gun: number;
  /** Start and end angle of the piece (degrees from the bow, clockwise). */
  fromDeg: number;
  toDeg: number;
  /** 0 = empty (just fired) .. 1 = loaded. */
  fill: number;
  /** No gunner for this gun: a thin grey piece. */
  crewless: boolean;
  /** BT-1: the gun is broken: a red piece. */
  broken: boolean;
}

/**
 * The pieces of one battery: `guns` pieces side by side, gun 0 at the stern end of a side, as on the ship (and at the port end of the bow and stern arcs).
 * `left(i)` = seconds until gun i is loaded; `total` = the reload time; `manned` = the guns that have a gunner.
 */
export function arcPieces(side: ArcSide, guns: number, left: (gun: number) => number, total: number, manned: number, isBroken: (gun: number) => boolean = () => false): ArcPiece[] {
  const [a, b] = ARC_SPAN_DEG[side];
  const out: ArcPiece[] = [];
  if (guns <= 0) return out;
  const step = (b - a) / guns;
  // the angles run clockwise: on the starboard side from the bow to the stern, on the port side from the stern to the bow. BT-1: gun 0 is at the
  // stern on both (it was drawn at the bow: nobody saw it while all guns were alike)
  const reversed = side === 'starboard' || side === 'stern';
  for (let i = 0; i < guns; i++) {
    const slot = reversed ? guns - 1 - i : i;
    const from = a + slot * step;
    const to = from + step;
    const l = left(i);
    const crewless = i >= manned;
    const fill = crewless || l <= 0 ? 1 : Math.max(0, Math.min(1, 1 - l / Math.max(total, l)));
    out.push({ side, gun: i, fromDeg: from, toDeg: to, fill, crewless, broken: isBroken(i) });
  }
  return out;
}

/** A point of the readiness ellipse, in ship coordinates (x ahead, y to starboard), for an angle from the bow. */
export function arcPoint(angleDeg: number, halfLengthM: number, halfBeamM: number, gapM: number): { x: number; y: number } {
  const t = (angleDeg * Math.PI) / 180;
  return { x: Math.cos(t) * (halfLengthM + gapM), y: Math.sin(t) * (halfBeamM + gapM) };
}

/** The angles that bound the filled part of a piece (a piece fills from its start). */
export function filledSpan(p: ArcPiece): { fromDeg: number; toDeg: number } {
  const w = p.toDeg - p.fromDeg;
  const pad = w * ARC_PIECE_GAP;
  const from = p.fromDeg + pad;
  const to = p.toDeg - pad;
  return { fromDeg: from, toDeg: from + (to - from) * p.fill };
}

/** How long the range marker stays after the elevation slider stopped (your wish 21 Dec). */
export const RANGE_MARK_AFTER_SECONDS = 3;

/** Is the range marker shown now? `lastMovedAt` = when the slider last moved (seconds), null = never. */
export function rangeMarkShown(nowS: number, lastMovedAt: number | null): boolean {
  return lastMovedAt !== null && nowS - lastMovedAt <= RANGE_MARK_AFTER_SECONDS;
}
