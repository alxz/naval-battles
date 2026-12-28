/**
 * NET-1: how far the gunners of a captain have settled on his aim is worked out by the host, with the same rule as on his screen. Before, the
 * host took the word of the page: a changed one could say "settled" and hit like a master gunner at the first moment. The page tells where it
 * aims (`{t: 'aim'}`), and a shot can be no better settled than the host's own count.
 */
import { aimBearingRel, batteryOrigin, planAimedFire, settleStep } from '../sim/aim';
import { SHIP_CLASSES } from '../sim/data';
import { STEP_SECONDS } from '../sim/time';
import type { World } from '../sim/types';

export interface AimAt {
  x: number;
  y: number;
  targetId?: number;
}

/** The messages do not come at an even pace: so much more than the host's count a shot may claim. */
export const AIM_GRACE = 0.12;

export class AimWatch {
  private at: AimAt | null = null;
  private rel: number | null = null;
  settled = 0;

  aim(at: AimAt | null): void {
    this.at = at;
  }

  step(world: World, shipId: number): void {
    const me = world.ships.find((s) => s.id === shipId);
    const params = me && SHIP_CLASSES[me.shipClass];
    const target = this.at?.targetId === undefined ? undefined : world.ships.find((s) => s.id === this.at?.targetId && !s.sunk);
    const point = target ?? this.at;
    const plan = me && params && !me.sunk && point ? planAimedFire(me, point.x, point.y, target) : null;
    if (!me || !params || !point || !plan?.side || (plan.reason !== 'ok' && plan.reason !== 'reload' && plan.reason !== 'crew')) {
      this.settled = 0;
      this.rel = null;
      return;
    }
    const rel = aimBearingRel(me, batteryOrigin(me, params, plan.side), point.x, point.y);
    this.settled = settleStep(this.settled, STEP_SECONDS, this.rel === null ? 0 : rel - this.rel, me);
    this.rel = rel;
  }

  /** What this shot may have of what it claims. */
  allow(claimed: number | undefined): number {
    return Math.max(0, Math.min(claimed ?? 1, this.settled + AIM_GRACE));
  }
}
