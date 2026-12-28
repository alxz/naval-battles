import { predictLanding } from '../sim/guns';
import { STEP_SECONDS } from '../sim/time';
import type { ShipParams, ShipState } from '../sim/types';

/** How far the guns reach now, lying still (metres from the ship's centre to the landing point). */
export function gunRange(ship: ShipState, params: ShipParams): number {
  const p = predictLanding({ ...ship, speed: 0 }, params, 'starboard', STEP_SECONDS);
  return Math.hypot(p.x - ship.x, p.y - ship.y);
}
