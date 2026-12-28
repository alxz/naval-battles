// FUN-2: the sirens and St Elmo's fire. Plain data types (see ../types.ts).

/** Two sirens on a rock by a small island, for a part of one night. */
export interface Sirens {
  id: number;
  x: number;
  y: number;
  /** Where the find drifts for the captain who did not listen to them. */
  findX: number;
  findY: number;
  bornTick: number;
  untilTick: number;
  /** Seconds each ship has been in the song (by ship id). */
  heard: Record<number, number>;
}

export interface SirenState {
  rngState: number;
  seq: number;
  nextTick: number; // none before this step
  now?: Sirens;
}

/** Blue fire on the mastheads: two are a good sign, one means lightning at `dueTick`. */
export interface ElmoFire {
  shipId: number;
  lights: 1 | 2;
  bornTick: number;
  dueTick: number;
}

export interface ElmoState {
  rngState: number;
  fires: ElmoFire[];
  /** The squall each ship was last asked about (one roll of the dice for each squall), and when she may see fire again. */
  asked: Record<number, number>;
  nextTick: Record<number, number>;
}
