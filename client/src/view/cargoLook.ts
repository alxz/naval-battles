/**
 * M4-3 (your test 3 Dec: "is there cargo on the victim, or was it thrown over the side? how do I tell?"):
 * a laden trader shows small crates beside its flag (seen at the flag's range): 3 = a full hold, 2 = about half, 1 = a little,
 * none = an empty hold. Pure screen logic.
 */
export function crateCount(cargo: number | undefined): 0 | 1 | 2 | 3 {
  const c = cargo ?? 0;
  if (c < 0.05) return 0;
  if (c < 0.34) return 1;
  if (c < 0.67) return 2;
  return 3;
}

/** How many barrels and crates float where cargo went over the side (share of the hold thrown). */
export function flotsamCount(thrown: number): number {
  return Math.max(3, Math.min(10, Math.round(thrown * 12)));
}
