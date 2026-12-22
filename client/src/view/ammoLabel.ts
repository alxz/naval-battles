// The text for the loaded ammunition (pure: no Phaser). Computer: "CHAIN 5  (1 2 3)"; touch button: "CHN 5".

import { ammoLeftOf, ammoOf, ammoParams, loadableAmmo } from '../sim/ammo';
import { AMMO } from '../sim/data';
import type { AmmoType, ShipState } from '../sim/types';

const TINY: Record<AmmoType, string> = { round: 'RND', chain: 'CHN', grape: 'GRP' };

/** `touch`: the short form for the button. Round shot shows no count (it is not counted yet). */
export function ammoLabel(ship: ShipState, touch: boolean): string {
  const want = ammoOf(ship);
  const loaded = loadableAmmo(ship);
  const name = touch ? TINY[loaded] : ammoParams(loaded).short;
  const left = loaded === 'round' ? '' : ` ${ammoLeftOf(ship, loaded)}`;
  // The chosen kind ran out: say so, the guns load round shot instead.
  const out = want !== loaded ? (touch ? '!' : ` (no ${ammoParams(want).short.toLowerCase()})`) : '';
  return `${name}${left}${out}`;
}

/** HC-8: the next kind of shot after the loaded one that is still aboard (the middle of a phone's fire cross); null when there is no other. */
export function nextAmmo(ship: ShipState): AmmoType | null {
  const order = AMMO.order;
  const now = order.indexOf(loadableAmmo(ship));
  for (let k = 1; k < order.length; k++) {
    const type = order[(now + k) % order.length]!;
    if (ammoLeftOf(ship, type) > 0) return type;
  }
  return null;
}
