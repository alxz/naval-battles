// AUD-3: treasure maps and secret places. Plain data types (see ../types.ts).

/** LS-4 (D110): the kinds of secret places (data/secrets.json). */
export type SecretKind = 'cove' | 'wreck' | 'ice';

/** LS-4: a treasure map in a captain's hands: the circle centre is `fuzzM` off the true spot. */
export interface TreasureMap {
  id: number;
  shipId: number;
  spot: number;
  cx: number;
  cy: number;
  fuzzM: number;
  /** The lookout has seen the X (within revealM of the shore point). */
  revealed?: boolean;
}

/** LS-4: work going on: a landing party digging, or divers at the wreck. */
export interface TreasureDig {
  shipId: number;
  what: 'dig' | 'salvage';
  /** Index of the spot (dig) or of the place (salvage). */
  target: number;
  startX: number;
  startY: number;
  leftS: number;
}

export interface TreasureState {
  maps: TreasureMap[];
  digs: TreasureDig[];
  /** Spots already dug (nobody digs twice). */
  dug: number[];
  /** Places a captain has seen: [shipId, place index]. */
  known: [number, number][];
  /** Wreck salvaged once per captain: [shipId, place index]. */
  salvaged: [number, number][];
  /** The tick from which a ship may be mended by the smugglers again, by ship id. */
  coveReady: Record<number, number>;
  /** Ships being mended at the cove just now. */
  coveBusy: number[];
  /** Bot ships that sail to dig a map they hold (at most maxBotDiggers). */
  diggers: number[];
  seq: number;
  rngState: number;
}

export interface TreasureSpot {
  /** The mark: a point on the beach. */
  x: number;
  y: number;
  /** Where a ship lies to land the party: open water a little off the beach. */
  landX: number;
  landY: number;
  island: string;
  /** 0 poor, 1 fair, 2 rich. */
  rich: 0 | 1 | 2;
  special?: 'santa';
}

export interface SecretPlace {
  kind: SecretKind;
  name: string;
  x: number;
  y: number;
  /** LS-4b: for a place on a shore (the ice cove): the beach point behind it, on dry land. */
  beachX?: number;
  beachY?: number;
}

export interface SecretsParams {
  everyTicks: number;
  digRangeM: number;
  digSeconds: number;
  digMaxMps: number;
  digDriftM: number;
  digEnemyM: number;
  mapFuzzM: number;
  revealM: number;
  mapChance: { captured: number; village: number; bottle: number };
  gold: [number, number][];
  santaGold: [number, number];
  itemChance: number;
  ambushChance: number;
  ambushRangeM: number;
  emptyChance: number;
  maxMapsPerShip: number;
  maxBotDiggers: number;
  botSeekM: number;
  maxSpots: number;
  spotMinPortM: number;
  salvage: { seconds: number; rangeM: number; goldMin: number; goldMax: number };
  cove: { rangeM: number; repairShare: number; perSecond: number; cooldownS: number };
  places: { kind: SecretKind; name: string; island?: string; side?: 'n' | 's'; near?: string; dx?: number; dy?: number; seeM: number }[];
}
