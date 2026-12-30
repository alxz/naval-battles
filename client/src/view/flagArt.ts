// FLAG-1 (your note 30 Dec): the flag on the picture of a ship. The pictures of the ships have an empty staff; the flag is a small picture of its own
// (tools/make_flags.py), laid over the ship. Which flag: scenes/sea/SeaPicture.ts flagOn, the same rule as for the small flag beside the bars.
// Pure: no Phaser (scenes/ShipArt.ts draws it).
import artJson from '../data/flagArt.json';
import shipArt from '../data/shipArt.json';
import type { FlagKey } from './flags';

interface FlagPlaces {
  w: number; // a tile, pixels of its sheet
  h: number;
  at: number[][]; // the left upper corner of the tile in the picture of the ship, for each direction
}
const CLASSES: Readonly<Record<string, Readonly<Record<string, FlagPlaces>>>> = artJson.classes;

export const FLAG_CLASSES: readonly string[] = Object.keys(CLASSES);
export const flagSheet = (shipClass: string, detail: number): string => `${shipClass}_flags_${detail}x`;
export const flagTile = (shipClass: string, detail: number): FlagPlaces | undefined => CLASSES[shipClass]?.[String(detail)];

export interface FlagPlace {
  frame: number;
  /** The origin that puts the tile on its place when it stands where the ship stands. */
  originX: number;
  originY: number;
}

/** `shipFrame`: the picture of the ship that is shown now, one of `directions`; `anchor`: the point of that picture (pixels of the sheet) that stands on her place. Null: no such flag. */
export function flagPlace(shipClass: string, detail: number, key: FlagKey, shipFrame: number, directions: number, anchor: { x: number; y: number }): FlagPlace | null {
  const t = flagTile(shipClass, detail);
  const row = artJson.keys.indexOf(key);
  const d = (shipFrame * artJson.directions) / directions;
  const at = t?.at[d];
  if (!t || !at || row < 0) return null;
  return { frame: row * artJson.directions + d, originX: (anchor.x - at[0]!) / t.w, originY: (anchor.y - at[1]!) / t.h };
}

/** How far over the place of the ship the top of her flag can stand, metres (the highest of all directions: what stands over it must not step up and down while she turns). */
export function flagTopM(shipClass: string): number {
  const t = flagTile(shipClass, 1);
  const frame = (shipArt.frames as Readonly<Record<string, number>>)[shipClass];
  return t && frame ? frame * shipArt.anchorY - Math.min(...t.at.map((q) => q[1]!)) : 0;
}
