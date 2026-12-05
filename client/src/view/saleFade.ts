// M4d-9 (auction 2, D100; your idea 4 Dec): after the hammer falls the sold ship melts away, the harbour is empty for a moment,
// then the same ship appears under its new flag and the victory ring flashes again. Pure: how visible the ship is `t` seconds after the sale.

export interface SaleFade {
  meltSeconds: number; // the old ship melts away
  hiddenSeconds: number; // nothing at the berth
  appearSeconds: number; // the ship under the new flag fades in
}

/** 1 = fully seen, 0 = gone. Solo: melt, gap, appear; after that 1. */
export function saleAlpha(t: number, f: SaleFade): number {
  if (t < 0) return 1;
  if (t < f.meltSeconds) return 1 - t / f.meltSeconds;
  const back = t - f.meltSeconds - f.hiddenSeconds;
  if (back < 0) return 0;
  return Math.min(1, back / f.appearSeconds);
}

/** When the new ship starts to appear (the second ring flash and the bell). */
export function appearAt(f: SaleFade): number {
  return f.meltSeconds + f.hiddenSeconds;
}

/** The whole show is over. */
export function saleDone(t: number, f: SaleFade): boolean {
  return t >= f.meltSeconds + f.hiddenSeconds + f.appearSeconds;
}

/**
 * The arena gives the sold ship back elsewhere later (respawn), so there it only melts and stays hidden
 * until it has moved away from the sale (more than `awayM`) or `maxHiddenSeconds` have passed.
 */
export function arenaSaleAlpha(t: number, movedM: number, f: SaleFade, awayM: number, maxHiddenSeconds: number): number {
  if (movedM > awayM || t > maxHiddenSeconds) return 1;
  return t < f.meltSeconds ? 1 - t / f.meltSeconds : 0;
}
