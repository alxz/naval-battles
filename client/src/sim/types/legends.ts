// AUD-3: light legends: the whirlpool, the kraken, the ghost and the Dutchman. Plain data types (see ../types.ts).

export interface Whirlpool {
  id: number;
  x: number;
  y: number;
  /** It pulls from this tick (before it only shows: the warning). */
  activeTick: number;
  untilTick: number;
}

export interface Tentacle {
  x: number;
  y: number;
  hp: number;
  cut: boolean;
  /** The ship it holds now, if any. */
  holds?: number;
}

export interface Kraken {
  id: number;
  x: number;
  y: number;
  activeTick: number;
  untilTick: number;
  tentacles: Tentacle[];
  /** Damage dealt to the tentacles by ship id (the purse is shared by it). */
  damage: Record<number, number>;
  /** The last tick a ship was within `lonelyM`. */
  lastNearTick: number;
}

export interface Ghost {
  id: number;
  kind: 'omen' | 'cursed';
  x: number;
  y: number;
  headingRad: number;
  speed: number;
  bornTick: number;
  untilTick: number;
  hull: number;
  hullMax: number;
  /** Seconds each ship has followed an omen within `followM` (ship id -> seconds). */
  follow: Record<number, number>;
  damage: Record<number, number>;
  nextSalvoTick: number;
  nextLeapTick: number;
  nextCryTick: number;
}

/** LS-7 (your note 18 Dec): the real Flying Dutchman: an empty black ship under torn sails that sails the open sea. */
export interface Dutchman {
  id: number;
  x: number;
  y: number;
  headingRad: number;
  speed: number;
  bornTick: number;
  /** She melts away unmet at this tick. */
  untilTick: number;
  hull: number;
  hullMax: number;
  /** Damage dealt by ship id. */
  damage: Record<number, number>;
  /** When a captain's lookout first saw her, and whose. The clock of the curse runs from it. */
  metTick?: number;
  metBy?: number;
}

/** LS-7: the hunt on a ship that met the Dutchman and did not sink her in time. */
export interface Curse {
  shipId: number;
  untilTick: number;
  nextTellTick: number;
}

/** HYD-1: one head of the hydra: where its neck leaves the water, and what is left of it. */
export interface HydraHead {
  x: number;
  y: number;
  hp: number;
  /** Cut: it grows again at this step. */
  growTick?: number;
  /** How often it was cut: a neck cut once too often is dead (`growTick` never comes). */
  cuts?: number;
  spitTick: number;
}

/** HYD-1: a ball of fire on its way: from a head to a place on the water. */
export interface HydraSpit {
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  fromTick: number;
  landTick: number;
}

export interface Hydra {
  id: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  activeTick: number;
  untilTick: number;
  turnRad: number;
  heads: HydraHead[];
  spits: HydraSpit[];
  /** Damage dealt to the heads by ship id (the hoard is shared by it). */
  damage: Record<number, number>;
  lastNearTick: number;
}

export interface LegendState {
  rngState: number;
  seq: number;
  whirlpools: Whirlpool[];
  ghost?: Ghost;
  dutchman?: Dutchman;
  curses?: Curse[];
  kraken?: Kraken;
  hydra?: Hydra;
  /** For the log: how many were born. */
  born: { whirlpool: number; omen: number; cursed: number; kraken: number; dutchman?: number; hydra?: number };
}

export interface LegendParams {
  everyTicks: number;
  nearMinM: number;
  nearMaxM: number;
  aheadDeg: number;
  minPortM: number;
  edgeM: number;
  whirlpool: { perHour: number; warnSeconds: number; lifeMinS: number; lifeMaxS: number; minLandM: number; pullRadiusM: number; coreM: number; pullMps: number; swirlDegPerS: number; hullPerS: number; sailsPerS: number; manEveryS: number; avoidM: number };
  ghost: { perHour: number; lifeMinS: number; lifeMaxS: number; minLandM: number; cursedShare: number; speedMps: number; turnDegPerS: number; seeM: number; cryRangeM: number; cryEveryS: number; fearRangeM: number; fearPerS: number; followM: number; followSeconds: number; hullMax: number; cursedRangeM: number; reloadFactor: number; leapEveryS: number; salvoEveryS: number; salvoRangeM: number; salvoHull: number; salvoMen: [number, number]; goldMin: number; goldMax: number; hitRadiusM: number; avoidM: number };
  dutchman: { perHour: number; lifeS: number; seeM: number; speedMps: number; turnDegPerS: number; minLandM: number; hitRadiusM: number; hullMax: number; graceS: number; fastS: number; fadeS: number; curseS: number; huntRangeM: number; tellEveryS: number; goldMin: number; goldMax: number; fastGoldFactor: number; grapeNorms: number; chainNorms: number };
  hydra: { perHour: number; minY: number; minLandM: number; minPortM: number; aheadM: number; hullShare: number; foeM: number; warnSeconds: number; lifeSeconds: number; lonelyM: number; lonelySeconds: number; heads: number; ringM: number; turnDegPerS: number; swimMps: number; seekM: number; homeM: number; headHp: number; regrowS: number; regrownShare: number; regrowTimes: number; hitRadiusM: number; topM: number; ammoDamage: { round: number; grape: number; chain: number }; spitEveryS: [number, number]; spitM: number; spitMinM: number; spitFlightS: number; spitLead: number; spitErrorM: number; splashM: number; spitHull: number; spitSails: number; gold: number; avoidM: number };
  kraken: { perHour: number; maxY: number; minLandM: number; minPortM: number; warnSeconds: number; lifeSeconds: number; lonelyM: number; lonelySeconds: number; tentacles: number; tentacleHp: number; reachM: number; tipMps: number; seekM: number; grabM: number; hitRadiusM: number; topM: number; hullPerS: number; manEveryS: number; axePerS: number; cutToDive: number; gold: number; ammoDamage: { round: number; grape: number; chain: number }; avoidM: number };
}
