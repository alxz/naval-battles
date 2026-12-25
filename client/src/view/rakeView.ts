// ST-1: the RAKE sign over a ship you can rake now, the two cones at her bow and stern while you aim at her, and the cries of a raking hit.
// Pure: no Phaser (scenes/SeaScene.ts, ShipBars.ts and LandingMarkers.ts draw it).
import { planAimedFire } from '../sim/aim';
import { DAMAGE } from '../sim/data';
import { rakeFrom } from '../sim/rake';
import type { RakeEnd, ShipState, SimEvent } from '../sim/types';

export const RAKE_COLOUR = '#ffd24a';

export function rakeWords(end: RakeEnd): string {
  return `RAKE HER ${end === 'stern' ? 'STERN' : 'BOW'}!`;
}

/** The end you could rake now: she lies end-on to you, inside the arc and the range of one of your batteries (loaded or loading). */
export function rakeNow(me: ShipState, target: ShipState): RakeEnd | null {
  if (me.sunk || target.sunk || target.struck) return null;
  const end = rakeFrom(me, target);
  if (!end) return null;
  const plan = planAimedFire(me, target.x, target.y, target);
  return plan.reason === 'ok' || plan.reason === 'reload' ? end : null;
}

/** The two cones to stand in, as directions from the ship (radians), and half their width. */
export function rakeCones(headingRad: number): { stern: number; bow: number; half: number } {
  return { stern: headingRad + Math.PI, bow: headingRad, half: (DAMAGE.rake.signArcDeg * Math.PI) / 180 };
}

/** The cry for the raking hits of these events (you gave or took), or null. Men and guns are summed: a broadside comes as many balls. */
export function rakeCry(events: readonly SimEvent[], myId: number): { words: string; good: boolean } | null {
  for (const mine of [false, true]) {
    let end: RakeEnd | null = null;
    for (const e of events) if (e.type === 'hit' && e.rake && (mine ? e.byShipId === myId : e.shipId === myId)) end = e.rake;
    if (end) return mine ? { words: `YOU RAKE HER ${end === 'stern' ? 'STERN' : 'BOW'}`, good: true } : { words: `THEY RAKE YOUR ${end === 'stern' ? 'STERN' : 'BOW'}: TURN`, good: false };
  }
  return null;
}
