// CR-4a: who sails with the free captain. (A file of its own: it needs nothing but the world, so every rule may ask it.)
import type { Mate, ShipState, World } from './types';

export const shipOf = (world: World, id: number): ShipState | undefined => world.ships.find((s) => s.id === id);

/** Her line in the captain's list (undefined: she is no companion). */
export const mateEntry = (world: World, shipId: number): Mate | undefined => world.career?.squad?.find((m) => m.shipId === shipId);

/** Is this ship a companion of the free captain? */
export const isMate = (world: World, shipId: number): boolean => mateEntry(world, shipId) !== undefined;

/** Whose deed is it: the captain's for his companions, else her own. */
export function doerOf(world: World, shipId: number): number {
  return isMate(world, shipId) ? world.career!.shipId : shipId;
}

/** The captain a companion follows (undefined: she is no companion, or he is sunk). */
export function captainOfMate(world: World, shipId: number): ShipState | undefined {
  const me = isMate(world, shipId) ? shipOf(world, world.career!.shipId) : undefined;
  return me && !me.sunk ? me : undefined;
}

/** The companions afloat. */
export function matesOf(world: World): ShipState[] {
  return (world.career?.squad ?? []).map((m) => shipOf(world, m.shipId)).filter((s): s is ShipState => !!s && !s.sunk);
}
