import { endBoarding } from './boarding';
import type { ShipState, World } from './types';
import { endLanding } from './villages';

/**
 * AU2-14: a captain gets a new ship somewhere else (`placeShip`): what the old ship was busy with ends with her. Her men ashore stay lost
 * (the new ship has a full crew of her own), a boarding is cut, a dig is given up, and the men lent to the walls of a village stay there.
 */
export function leaveBehind(world: World, ship: ShipState): void {
  for (const b of [...(world.boardings ?? [])]) if (b.attackerId === ship.id || b.defenderId === ship.id) endBoarding(world, b);
  for (const l of [...(world.landings ?? [])]) {
    if (l.shipId === ship.id) endLanding(world, l, 'lost');
    else if (l.defender === ship.id) delete l.helpers;
  }
  const t = world.treasure;
  for (const d of t?.digs.filter((x) => x.shipId === ship.id) ?? []) world.events.push({ type: 'digStop', shipId: ship.id, what: d.what, why: 'moved' });
  if (t) t.digs = t.digs.filter((x) => x.shipId !== ship.id);
}
