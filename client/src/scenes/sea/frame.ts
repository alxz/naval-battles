import type { knownShips } from '../../view/knownShips';
import type { Pose } from '../../sim/simulation';
import type { ShipState } from '../../sim/types';
import type { TuningPanel } from '../TuningPanel';

/** A press that moves less than this (logical px) is a tap, not a drag. */
export const DRAG_START_PX = 8;

/** What one frame draws, worked out once and handed to every step of the picture. */
export interface Frame {
  v: TuningPanel['values'];
  seconds: number; // since the last frame
  alpha: number; // how far we are between two steps of the simulation, 0..1
  s: number; // screen pixels per metre
  halfW: number; // half the view, in metres
  halfH: number;
  poses: Pose[]; // the ships between two steps, by their place in world.ships
  known: ReturnType<typeof knownShips>; // what the viewer knows of each
  seeAll: boolean; // the watcher of the arena
  renegades: ReadonlySet<number>;
  blackSails: ReadonlySet<number>;
}

/** ... with the ship you sail or follow. */
export interface OwnFrame extends Frame {
  me: Pose;
  myShip: ShipState;
}

/** The keys the scene listens to. */
export type KeyMap = Record<'N' | 'W' | 'A' | 'S' | 'D' | 'Z' | 'X' | 'SHIFT' | 'CTRL' | 'Q' | 'E' | 'R' | 'F' | 'G' | 'H' | 'I' | 'J' | 'M' | 'O' | 'Y' | 'V' | 'T' | 'L' | 'B' | 'C' | 'U' | 'P' | 'K' | 'SPACE', Phaser.Input.Keyboard.Key>;
