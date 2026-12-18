// LS-2 (D110, docs/living-sea-plan-en.md section 3): night and day. A day lasts dayLengthS (720 s at x1, D42): morning 10%,
// day 45%, evening 10%, night 35%. Pure functions of the world clock (world.daylight.startS + the ticks): the light (0..1) and
// what it does to the sight (visibility 1 by day, nightVisibility at night). A ship with lanterns lit is seen far at night (as a
// light, not a flag); within a port's safe water and near a lighthouse the night is almost day. A world without
// `world.daylight` (the old tests) is always day. Numbers: data/daylight.json.
import dayJson from '../data/daylight.json';
import mapPicture from '../data/mapPicture.json';
import { DAMAGE } from './data';
import { PORTS } from './port';
import type { ShipState, World } from './types';

export interface DaylightParams {
  dayLengthS: number;
  morningShare: number;
  dayShare: number;
  eveningShare: number;
  nightLight: number;
  nightVisibility: number;
  startMinShare: number;
  startMaxShare: number;
  lanternContactM: number;
  lanternSilhouetteM: number;
  litPlaceVisibility: number;
  lighthouseLightM: number;
  nightRevealFactor: number;
  botDarkHuntChance: number;
}

export const DAYLIGHT: DaylightParams = dayJson;
export type DayPhase = 'morning' | 'day' | 'evening' | 'night';

const LIGHTHOUSES: readonly { x: number; y: number }[] = (mapPicture as { lighthouses?: { x: number; y: number }[] }).lighthouses ?? [];

/** Turn night and day on for a new world: it starts in the morning or by day (never at night), by the seed. */
export function startDaylight(world: World, seed: number, p: DaylightParams = DAYLIGHT): void {
  const h = Math.imul((seed | 0) ^ 0x6a09e667, 0x9e3779b1) >>> 0;
  const share = p.startMinShare + (h / 4294967296) * (p.startMaxShare - p.startMinShare);
  world.daylight = { startS: Math.round(share * p.dayLengthS) };
}

/** Seconds into the day now (0 = the first light of the morning). */
export function dayClockS(world: World, p: DaylightParams = DAYLIGHT): number {
  if (!world.daylight) return p.dayLengthS * (p.morningShare + p.dayShare / 2); // no daylight: always noon
  const s = world.daylight.startS + world.tick / 30;
  return ((s % p.dayLengthS) + p.dayLengthS) % p.dayLengthS;
}

/** The part of the day at this clock (seconds into the day). */
export function phaseAt(clockS: number, p: DaylightParams = DAYLIGHT): DayPhase {
  const f = clockS / p.dayLengthS;
  if (f < p.morningShare) return 'morning';
  if (f < p.morningShare + p.dayShare) return 'day';
  if (f < p.morningShare + p.dayShare + p.eveningShare) return 'evening';
  return 'night';
}

/** The light at this clock: 1 by day, nightLight at night, a smooth ramp in the morning and the evening. */
export function lightAt(clockS: number, p: DaylightParams = DAYLIGHT): number {
  const f = clockS / p.dayLengthS;
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const dayEnd = p.morningShare + p.dayShare;
  if (f < p.morningShare) return p.nightLight + (1 - p.nightLight) * smooth(f / p.morningShare);
  if (f < dayEnd) return 1;
  if (f < dayEnd + p.eveningShare) return 1 - (1 - p.nightLight) * smooth((f - dayEnd) / p.eveningShare);
  return p.nightLight;
}

/** The light in the world now. */
export function lightNow(world: World, p: DaylightParams = DAYLIGHT): number {
  return world.daylight ? lightAt(dayClockS(world, p), p) : 1;
}

/** How far eyes reach in this light, as a share of the day ranges (1 by day, nightVisibility at night). */
export function visibilityForLight(light: number, p: DaylightParams = DAYLIGHT): number {
  const k = Math.max(0, Math.min(1, (light - p.nightLight) / (1 - p.nightLight)));
  return p.nightVisibility + (1 - p.nightVisibility) * k;
}

/** Is this place lit at night: a port's safe water, or within the reach of a lighthouse? */
export function litPlace(x: number, y: number, p: DaylightParams = DAYLIGHT): boolean {
  if (PORTS.some((port) => Math.hypot(port.x - x, port.y - y) <= DAMAGE.port.safeRange)) return true;
  return LIGHTHOUSES.some((l) => Math.hypot(l.x - x, l.y - y) <= p.lighthouseLightM);
}

/** The visibility of a ship at this place in this light (a lit place keeps most of the day's sight). */
export function visibilityAt(light: number, x: number, y: number, p: DaylightParams = DAYLIGHT): number {
  const v = visibilityForLight(light, p);
  return v < p.litPlaceVisibility && litPlace(x, y, p) ? p.litPlaceVisibility : v;
}

/** Are this ship's lanterns lit? (undefined = lit: a ship shows her lights unless her captain puts them out.) */
export function lanternsLit(ship: ShipState): boolean {
  return ship.lanterns !== false && !ship.sunk;
}

/**
 * The sight level a lit ship gives at night by her lanterns alone (0 = none): a light far off (level 1, "something there"),
 * the shape of her lit deck nearer (level 2). Never her flag. `fog` is the fog's visibility on the line (lanterns dim in fog).
 */
export function lanternLevel(distanceM: number, light: number, fog: number, p: DaylightParams = DAYLIGHT): 0 | 1 | 2 {
  if (light >= 0.999) return 0; // by day a lantern adds nothing
  const dark = 1 - (light - p.nightLight) / (1 - p.nightLight); // 0 by day .. 1 at night
  if (dark <= 0.05) return 0;
  if (distanceM <= p.lanternSilhouetteM * fog) return 2;
  if (distanceM <= p.lanternContactM * fog * Math.min(1, dark * 1.5)) return 1;
  return 0;
}

/** LS-2: the phase changed in this step (for the log): 'night' falls or 'morning' breaks. Pure: compares the last step. */
export function phaseChange(world: World, p: DaylightParams = DAYLIGHT): DayPhase | null {
  if (!world.daylight || world.tick === 0) return null;
  const now = phaseAt(dayClockS(world, p), p);
  const before = phaseAt(((world.daylight.startS + (world.tick - 1) / 30) % p.dayLengthS + p.dayLengthS) % p.dayLengthS, p);
  return now !== before ? now : null;
}

/** LS-2: the flash of a gun is seen farther at night: revealM x this (1 by day, nightRevealFactor at full night). */
export function revealFactor(light: number, p: DaylightParams = DAYLIGHT): number {
  const dark = Math.max(0, Math.min(1, 1 - (light - p.nightLight) / (1 - p.nightLight)));
  return 1 + (p.nightRevealFactor - 1) * dark;
}
