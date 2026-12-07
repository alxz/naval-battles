// M4c-2 (your wish 7 Dec): ships can make way against the wind. Every ship has good sails from the start, but close to the wind
// they give only a crawl: minMps with the bow into the wind, edgeMps at the edge of the no-go angle. A crew with more seamanship
// makes more of it, up to topMps. It is a floor under the polar speed, so it never beats a ship that sails across or with the wind.

import { UPWIND } from './data';
import type { ShipState, UpwindParams } from './types';

/** The crew's factor for upwind sailing: 1 for an average crew (seamanship 1), more for a skilled one. */
export function upwindSkill(ship: Pick<ShipState, 'seamanship'>, u: UpwindParams = UPWIND): number {
  return Math.max(u.minSkillFactor, 1 + u.skillGain * ((ship.seamanship ?? 1) - 1));
}

/**
 * The headway in m/s (full sail, full wind, before damage) at `twaDeg` degrees off the wind. It rises in a straight line from
 * minMps at 0 deg to edgeMps at the no-go angle and stays at edgeMps beyond it (where the polar takes over); never above topMps.
 */
export function upwindMps(twaDeg: number, noGoDeg: number, ship: Pick<ShipState, 'seamanship'>, u: UpwindParams = UPWIND): number {
  if (noGoDeg <= 0) return 0;
  const t = Math.min(1, Math.max(0, twaDeg / noGoDeg));
  return Math.min(u.topMps, (u.minMps + (u.edgeMps - u.minMps) * t) * upwindSkill(ship, u));
}
