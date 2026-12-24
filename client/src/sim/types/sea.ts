// AUD-3: the sea: wind, islands, weather, finds. Plain data types (see ../types.ts).

/** The wind as a ship feels it right now. */
export interface WindNow {
  fromRad: number; // where the wind comes FROM, sim radians
  strength: number; // 0 (calm) .. 1 (strong)
}

/** One wind for the whole sea (plan 4.2). */
export interface Wind extends WindNow {
  baseFromRad: number; // the drift wanders around this direction
  shiftInSeconds?: number; // the base direction swings to a new one in this many seconds (set at the first drift)
}

/**
 * A piece of land: a polygon of corners in game metres. Three sources (sim/data.ts):
 *   data/islands.json           islands made by hand
 *   data/islandsGenerated.json  islands made by tools/make_islands.py, each with a picture
 *   the reef at the edge of the chart, built from data/world.json
 */
export interface Island {
  name: string;
  points: { x: number; y: number }[];
  /** 'reef' = the edge of the chart; 'big' | 'medium' | 'small' from the generator; 'structure' = a pier or a moored boat; none = hand-made. */
  kind?: string;
  /** A ready picture at 1 pixel per metre: file in assets/islands/, and where its top left corner goes. */
  picture?: { file: string; x: number; y: number };
  /**
   * A neutral port on this island: the anchorage, a point in open water off the pier, and the
   * places of its shore guns (both written by make_islands.py).
   */
  port?: { x: number; y: number; guns?: { x: number; y: number }[] };
  /** M3b (D83): the ports of a map island (an island may have several); `owner` is the nation whose flag the port flies. */
  ports?: { name: string; owner: string; x: number; y: number; guns?: { x: number; y: number }[]; towM?: number; quay?: { x: number; y: number }; haven?: boolean; harbourR?: number }[];
  /** A river mouth a ship can sail into: the middle of its mouth and its head (written by make_islands.py). */
  inlet?: {
    x: number;
    y: number;
    headX: number;
    headY: number;
    /** The middle line from the mouth to the head, then the middle of the harbour. */
    path?: { x: number; y: number }[];
    harbour?: { x: number; y: number; r: number };
  };
  /** Solid things on the water that belong to this island: quay, piers, moored boats (written by make_islands.py). */
  solids?: { name: string; points: { x: number; y: number }[] }[];
}

/** The sea: a rectangle closed by a reef (data/world.json). Beyond it lies the open ocean, not in this game. */
export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  reefWidth: number; // metres; the reef lies inside the rectangle, along its four sides
  startX?: number; // where your ship starts in Solo (new sea: map.json start; test sea: 160, 90)
  startY?: number;
  stormBandM?: number; // M3b (D83): the storm band inside the edge: fog and a current, in front of the reef wall
  spawnMinM?: number; // M4b 5d: the bots of a battle start between these distances from you (data/world.json)
  spawnMaxM?: number;
}

/** LS-1 (D110): the kinds of things to find at sea (more come in later LS steps). */
export type HappeningKind = 'flotsam' | 'bottle' | 'castaways';

/** LS-1: something to find at sea (data/seaEvents.json). Plain data in the world. */
export interface Happening {
  id: number;
  kind: HappeningKind;
  x: number;
  y: number;
  /** How near a ship's hull must come to take it, metres. */
  radiusM: number;
  bornTick: number;
  untilTick: number;
  gold?: number;
  men?: number;
  /** Of the castaways: how many are old hands (veterans). */
  vets?: number;
  /** Of the flotsam: a cask of powder ('chain' | 'grape': one broadside more). */
  item?: string;
  /** Ships whose lookout has seen it (or that heard of it from a letter). */
  seenBy: number[];
}

export interface HappeningKindParams {
  perHour: number;
  maxAlive: number;
  lifeSeconds: number;
  radiusM: number;
  /** A lookout at the reference mast sees it this far (times the masts and the fog). */
  seeM: number;
  /** Where: 'open' = open water at least minLandM from land; 'shore' = 40-90 m off the beach of a small island. */
  place: 'open' | 'shore';
  minLandM: number;
  goldMin?: number;
  goldMax?: number;
  itemChance?: number;
  menMin?: number;
  menMax?: number;
  vetChance?: number;
}

export interface SeaEventParams {
  everyTicks: number;
  /** A new find is born this far from a living captain (min, max), so it can be found. */
  nearMinM: number;
  nearMaxM: number;
  /** A new find is born ahead of the captain, within this many degrees of his heading (so he sails into it). */
  aheadDeg: number;
  minPortM: number;
  edgeM: number;
  /** A ship takes a find when its hull is within the find's radius and it goes slower than this (m/s). */
  takeMps: number;
  /** A bot on cruise sails to a find it has seen within this range. */
  botSeekM: number;
  botSlowM: number;
  vetGain: number;
  kinds: Record<HappeningKind, HappeningKindParams>;
}

/** LS-3 (D110): the kinds of weather cells. */
export type WeatherKind = 'rain' | 'squall' | 'snow';

/** LS-3: a cell of weather drifting down the wind. */
export interface WeatherCell {
  id: number;
  kind: WeatherKind;
  x: number;
  y: number;
  radiusM: number;
  /** 0..1: how hard (a squall's gusts, the rain's density). */
  strength: number;
  bornTick: number;
  untilTick: number;
  /** Drift speed x the wind's drift. */
  speed: number;
}

/** LS-3: a waterspout: a column that wanders and mauls a ship it touches (once per ship). */
export interface Waterspout {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radiusM: number;
  untilTick: number;
  touched: number[];
}

export interface WeatherState {
  cells: WeatherCell[];
  spouts: Waterspout[];
  seq: number;
  rngState: number;
  /** The Christmas season: cells in the north fall as snow. */
  snow?: boolean;
}
