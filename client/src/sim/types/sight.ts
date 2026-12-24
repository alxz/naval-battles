// AUD-3: what a lookout sees, and the fog. Plain data types (see ../types.ts).

/**
 * M4b (D41): what a ship knows about another ship it has seen. Level 1 = something is there (a place only),
 * 2 = a silhouette (the class, course and speed), 3 = the flag, 4 = close enough to see hull, sails and crew.
 * Bots decide only from these lists (step 2 of M4b); they do not read the world.
 */
export type SightLevel = 1 | 2 | 3 | 4;

export interface Contact {
  id: number; // the other ship
  level: SightLevel; // the best level reached so far (what it has learned stays known)
  levelNow: SightLevel; // the level at the last sighting (what can be seen of it at this moment)
  visible: boolean; // seen at the last update (false = last known place only)
  x: number; // where it was when last seen
  y: number;
  headingRad?: number; // from level 2
  speed?: number;
  shipClass?: string;
  nation?: string; // from level 3
  hullShare?: number; // level 4: hull left, 0..1
  seenTick: number; // the world tick of the last sighting
  firstTick: number; // the tick of the first sighting
}

/** One ship's list of contacts (plain data in the world: `world.sight`). */
export interface ShipSight {
  shipId: number;
  contacts: Contact[];
}

/** One fog bank: a band of puffs lying along the wind (sim/fog.ts). Puff places are relative to the bank's middle. */
export interface FogBank {
  x: number; // metres, the middle of the bank
  y: number;
  speed: number; // the bank drifts at this share of the drift speed
  reachM: number; // no puff reaches farther than this from the middle (a quick cut-off)
  puffs: { along: number; across: number; size: number }[]; // along = metres down the wind, across = to the side, size = diameter
}

export interface FogState {
  banks: FogBank[];
}
