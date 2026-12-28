// AUD-1b: who sank a ship when it was no ship. Every hit and every sinking carries `byShipId`; numbers below 0 are no ships:
//      -1 .. -99      the shore guns of port 0, 1, ... (sim/shore.ts)
//    -901 .. -907     the sea itself, see below
//   -1001 and lower   the guns of village 1, 2, ... (sim/villageGuns.ts)
// The sea had -2 .. -5 before, the same numbers as the guns of four ports: a ship sunk by the guns of the second port counted as
// "nobody sank her" (no lifeboat, no points), and the kraken was called the guns of a fort.

/** The old hull a captain left when he moved to a prize: she goes down empty, nobody's deed. */
export const ABANDONED = -901;
export const BY_WHIRLPOOL = -902;
export const BY_GHOST_SHIP = -903;
export const BY_KRAKEN = -904;
export const BY_WATERSPOUT = -905;
/** FIX-1: a leak or a fire in a ship you took: nobody else sinks her any more. */
export const BY_OWN_WOUNDS = -906;

/** HYD-1. */
export const BY_HYDRA = -907;

const WORDS: ReadonlyMap<number, string> = new Map([
  [ABANDONED, 'her own captain'],
  [BY_WHIRLPOOL, 'the whirlpool'],
  [BY_GHOST_SHIP, 'the ghost ship'],
  [BY_KRAKEN, 'the kraken'],
  [BY_WATERSPOUT, 'a waterspout'],
  [BY_HYDRA, 'the hydra'],
  [BY_OWN_WOUNDS, 'her own leak or fire'],
]);

/** What the sea is called in a line like "sunk by ...", or null when the number is a ship or a gun. */
export function seaCause(byId: number): string | null {
  return WORDS.get(byId) ?? null;
}
