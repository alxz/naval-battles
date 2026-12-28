// LS-2 (D110, docs/living-sea-plan-en.md section 3): night and day. A day lasts dayLengthS (720 s at x1, D42): morning 10%,
// day 45%, evening 10%, night 35%. Pure functions of the world clock (world.daylight.startS + the ticks): the light (0..1) and
// what it does to the sight (visibility 1 by day, nightVisibility at night). A ship with lanterns lit is seen far at night (as a
// light, not a flag); within a port's safe water and near a lighthouse the night is almost day. A world without
// `world.daylight` (the old tests) is always day. Numbers: data/daylight.json.
import { STEPS_PER_SECOND, onTheSecond, worldSeconds } from './time';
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
  /** LS-3b: lanterns a ship carries by class (small 2, middle 3, big 4); each more lengthens the range she is seen at by lanternCountStep. */
  lanternsByClass: Record<string, number>;
  lanternCountBase: number;
  lanternCountStep: number;
  /** LS-3b: at night a ship with her lanterns out is seen only this share of the (already short) night range, unless a lamp of a port lights her. */
  darkShipFactor: number;
  darkSpeedFactor: number; // SO-1: a ship without lanterns keeps this share of her speed at full night
  /** LS-3b: harbour lights and lighthouses burn when the light is below lampsBelowLight (evening and night); a dim lamp only when it is below dimLampBelowLight (the night proper). */
  lampsBelowLight: number;
  dimLampBelowLight: number;
  dimLampLevel: number;
  poorLampsBelow: number;
  mediumFullLampsAbove: number;
  shoreReachDay: Record<string, number>;
  shoreReachNight: Record<string, number>;
  nightStormDefence: number;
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
  const s = world.daylight.startS + worldSeconds(world);
  return ((s % p.dayLengthS) + p.dayLengthS) % p.dayLengthS;
}

/** GN-2d: which day it is (0 = the day the game began), for the town gazette. */
export function dayNumber(world: World, p: DaylightParams = DAYLIGHT): number {
  const s = (world.daylight?.startS ?? 0) + worldSeconds(world);
  return Math.max(0, Math.floor(s / p.dayLengthS));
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

/** LS-3b: the size of each port's town (large / medium / small), by the port's name; a pirate haven counts as medium (it feasts at night). */
const TOWN_SIZE: Record<string, string> = Object.fromEntries(
  ((mapPicture as { towns?: { port?: string; size?: string }[] }).towns ?? []).filter((t) => t.port).map((t) => [t.port as string, t.size ?? 'medium']),
);
export function portSize(index: number): 'large' | 'medium' | 'small' {
  const port = PORTS[index];
  if (!port) return 'small';
  if (port.haven) return 'medium';
  const size = TOWN_SIZE[port.name];
  return size === 'large' || size === 'small' ? size : 'medium';
}

/** The harbour lamps and lighthouses now: 0 out, dimLampLevel dim (the night proper only), 1 burning. */
export interface Lamps {
  ports: number[];
  houses: number[];
}

/**
 * LS-3b (your wish 18 Dec): the lamps of the coast burn in the evening and at night by themselves. A big town's harbour light burns
 * unless its port is poor (the treasury under poorLampsBelow: the oil is sold); a middle town's: full when it has money
 * (mediumFullLampsAbove), dim (the night proper only) when it is short, out when poor; a small town's: none. Villages have none.
 * A lighthouse belongs to the nearest port and goes out when that port is poor. `stepLamps` keeps the answer in `world.lamps` once a
 * second (plain JSON, so a LAN screen reads the host's lamps and the host keeps its money back).
 */
export function computeLamps(world: World, p: DaylightParams = DAYLIGHT): Lamps {
  const light = lightNow(world, p);
  const dark = !!world.daylight && light < p.lampsBelowLight;
  const night = !!world.daylight && light < p.dimLampBelowLight;
  const level = (i: number): number => {
    if (!dark) return 0;
    const money = world.economy?.ports[i];
    const gold = money ? money.treasury : Infinity;
    const poor = gold < p.poorLampsBelow;
    const size = portSize(i);
    if (size === 'small' || poor) return 0;
    if (size === 'medium' && gold < p.mediumFullLampsAbove) return night ? p.dimLampLevel : 0;
    return 1;
  };
  const ports = PORTS.map((_, i) => level(i));
  const houses = LIGHTHOUSES.map((l) => {
    let nearest = -1;
    let best = Infinity;
    PORTS.forEach((port, i) => {
      const d = Math.hypot(port.x - l.x, port.y - l.y);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    const money = world.economy?.ports[nearest];
    return dark && !(money && money.treasury < p.poorLampsBelow) ? 1 : 0;
  });
  return { ports, houses };
}

/** Once a second (and the first step): the lamps of the coast into the world. */
export function stepLamps(world: World, p: DaylightParams = DAYLIGHT): void {
  if (!world.daylight) return;
  if (onTheSecond(world) || !world.lamps) world.lamps = computeLamps(world, p);
}

/** The lamps now: the world's own (stepLamps), else computed. */
export function lampsOf(world: World, p: DaylightParams = DAYLIGHT): Lamps {
  return world.lamps ?? computeLamps(world, p);
}

/** How brightly this place is lit at night (0 none .. 1): a port's safe water by its lamp, the sea round a lighthouse. */
export function litLevel(x: number, y: number, lamps: Lamps | undefined, p: DaylightParams = DAYLIGHT): number {
  if (!lamps) {
    // no lamps given (old callers): ports and lighthouses burn
    if (PORTS.some((port) => Math.hypot(port.x - x, port.y - y) <= DAMAGE.port.safeRange)) return 1;
    return LIGHTHOUSES.some((l) => Math.hypot(l.x - x, l.y - y) <= p.lighthouseLightM) ? 1 : 0;
  }
  let best = 0;
  for (let i = 0; i < PORTS.length; i++) {
    const level = lamps.ports[i] ?? 0;
    if (level > best && Math.hypot(PORTS[i]!.x - x, PORTS[i]!.y - y) <= DAMAGE.port.safeRange) best = level;
  }
  for (let i = 0; i < LIGHTHOUSES.length; i++) {
    if ((lamps.houses[i] ?? 0) > best && Math.hypot(LIGHTHOUSES[i]!.x - x, LIGHTHOUSES[i]!.y - y) <= p.lighthouseLightM) best = 1;
  }
  return best;
}

/** Is this place lit at night? (A lamp or a lighthouse burns over it.) */
export function litPlace(x: number, y: number, lamps?: Lamps, p: DaylightParams = DAYLIGHT): boolean {
  return litLevel(x, y, lamps, p) > 0;
}

/** The visibility of a ship at this place in this light (a lit place keeps most of the day's sight: by its lamp's level). */
export function visibilityAt(light: number, x: number, y: number, lamps?: Lamps, p: DaylightParams = DAYLIGHT): number {
  const v = visibilityForLight(light, p);
  const level = litLevel(x, y, lamps, p);
  const lit = p.nightVisibility + (p.litPlaceVisibility - p.nightVisibility) * level;
  return v < lit ? lit : v;
}

/** LS-3b: how many lanterns this class carries (small 2, middle 3, big 4). */
export function lanternCount(shipClass: string, p: DaylightParams = DAYLIGHT): number {
  return p.lanternsByClass[shipClass] ?? 2;
}

/** LS-3b: the factor on the lantern ranges for a class: more lanterns, seen farther (2: 1.0, 3: 1.2, 4: 1.4). */
export function lanternFactor(shipClass: string, p: DaylightParams = DAYLIGHT): number {
  return p.lanternCountBase + p.lanternCountStep * lanternCount(shipClass, p);
}

/** LS-3b: the extra darkness on a ship without lanterns, 1 by day .. darkShipFactor at full night. */
export function darkShipMultiplier(light: number, p: DaylightParams = DAYLIGHT): number {
  const dark = Math.max(0, Math.min(1, 1 - (light - p.nightLight) / (1 - p.nightLight)));
  return 1 - (1 - p.darkShipFactor) * dark;
}

/**
 * SO-1 (your idea 22 Dec): a ship that sails dark feels her way: nobody sees the rocks, the ropes or the other ship. 1 by day or with the
 * lanterns lit, darkSpeedFactor at full night; in a lit place (a port with its lamps, the sea round a lighthouse) no loss. One rule for all.
 */
export function darkSpeedFactor(world: World, ship: Pick<ShipState, 'x' | 'y' | 'lanterns'>, p: DaylightParams = DAYLIGHT): number {
  if (!world.daylight || ship.lanterns !== false) return 1;
  const light = lightNow(world, p);
  if (light >= 1) return 1;
  const dark = Math.max(0, Math.min(1, 1 - (light - p.nightLight) / (1 - p.nightLight))) * (1 - litLevel(ship.x, ship.y, lampsOf(world, p), p));
  return 1 - (1 - p.darkSpeedFactor) * dark;
}

/** LS-3b: how far a port's guns reach (a factor on the law range): bigger by day for a big town, smaller at night, smallest with the lamps out. */
export function shoreReachFactor(world: World, port: number, p: DaylightParams = DAYLIGHT): number {
  if (!world.daylight) return 1; // a world without night and day (the old tests): the plain law range
  const size = portSize(port);
  const day = p.shoreReachDay[size] ?? 1;
  const light = lightNow(world, p);
  const k = Math.max(0, Math.min(1, (light - p.nightLight) / (1 - p.nightLight))); // 1 by day .. 0 at night
  const lamp = lampsOf(world, p).ports[port] ?? 0;
  const night = lamp >= 1 ? p.shoreReachNight.full ?? 1 : lamp > 0 ? p.shoreReachNight.dim ?? 1 : p.shoreReachNight.off ?? 1;
  return night + (day - night) * k;
}

/** LS-3b: a landing at night meets a garrison that is not at its posts: its worth x this (1 by day). */
export function nightStormFactor(world: World, p: DaylightParams = DAYLIGHT): number {
  if (!world.daylight) return 1;
  const k = Math.max(0, Math.min(1, (lightNow(world, p) - p.nightLight) / (1 - p.nightLight)));
  return p.nightStormDefence + (1 - p.nightStormDefence) * k;
}

/** Are this ship's lanterns lit? (undefined = lit: a ship shows her lights unless her captain puts them out.) */
export function lanternsLit(ship: ShipState): boolean {
  return ship.lanterns !== false && !ship.sunk;
}

/**
 * The sight level a lit ship gives at night by her lanterns alone (0 = none): a light far off (level 1, "something there"),
 * the shape of her lit deck nearer (level 2). Never her flag. `fog` is the fog's visibility on the line (lanterns dim in fog).
 */
export function lanternLevel(distanceM: number, light: number, fog: number, count = 1, p: DaylightParams = DAYLIGHT): 0 | 1 | 2 {
  if (light >= 0.999) return 0; // by day a lantern adds nothing
  const dark = 1 - (light - p.nightLight) / (1 - p.nightLight); // 0 by day .. 1 at night
  if (dark <= 0.05) return 0;
  if (distanceM <= p.lanternSilhouetteM * fog * count) return 2;
  if (distanceM <= p.lanternContactM * fog * count * Math.min(1, dark * 1.5)) return 1;
  return 0;
}

/** LS-2: the phase changed in this step (for the log): 'night' falls or 'morning' breaks. Pure: compares the last step. */
export function phaseChange(world: World, p: DaylightParams = DAYLIGHT): DayPhase | null {
  if (!world.daylight || world.tick === 0) return null;
  const now = phaseAt(dayClockS(world, p), p);
  const before = phaseAt(((world.daylight.startS + (world.tick - 1) / STEPS_PER_SECOND) % p.dayLengthS + p.dayLengthS) % p.dayLengthS, p);
  return now !== before ? now : null;
}

/** LS-2: the flash of a gun is seen farther at night: revealM x this (1 by day, nightRevealFactor at full night). */
export function revealFactor(light: number, p: DaylightParams = DAYLIGHT): number {
  const dark = Math.max(0, Math.min(1, 1 - (light - p.nightLight) / (1 - p.nightLight)));
  return 1 + (p.nightRevealFactor - 1) * dark;
}
