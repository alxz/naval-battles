/**
 * MP-1 (D107): the living captains of a world. Until MP-1 the world had one player (`world.playerId`, one
 * `boardingManual` switch, one `prizeWindow`). Now it has a list: every human-steered ship has a `Captain` with his own
 * boarding mode and his own plunder window. Solo is a list of one; the LAN game (MP-3) adds one per connection.
 *
 * Rules read these helpers only (`isHuman`, `captainOf`, `prizeWindowOf`), never a single "the player".
 */
import type { Captain, World } from './types';

/** The captain of this ship, or undefined (a bot, or nobody at all). */
export function captainOf(world: World, shipId: number): Captain | undefined {
  return world.captains?.find((c) => c.shipId === shipId);
}

/** Is this ship steered by a living person? */
export function isHuman(world: World, shipId: number): boolean {
  return captainOf(world, shipId) !== undefined;
}

/** The ships of all living captains, in the order they joined. */
export function humanIds(world: World): number[] {
  return (world.captains ?? []).map((c) => c.shipId);
}

/** LAN-3: whom this ship's captain sails for: his own choice, else the side of the world (Solo). Undefined for a bot or an old world. */
export function sideOfCaptain(world: World, shipId: number): World['captainSide'] {
  const c = captainOf(world, shipId);
  return c ? (c.side ?? world.captainSide) : undefined;
}

/** LAN-3: the nations that living navy captains serve now. */
export function navyNations(world: World): Set<string> {
  const out = new Set<string>();
  for (const c of world.captains ?? []) {
    if ((c.side ?? world.captainSide) !== 'navy') continue;
    const nation = c.navy ?? world.ships.find((s) => s.id === c.shipId)?.nation;
    if (nation) out.add(nation);
  }
  return out;
}

/** Add a captain (or update the one of this ship). */
export function addCaptain(world: World, shipId: number, name: string, manualBoarding: boolean, serves?: { side: NonNullable<Captain['side']>; navy?: string }): Captain {
  const old = captainOf(world, shipId);
  if (old) {
    old.name = name;
    old.manualBoarding = manualBoarding;
    if (serves) Object.assign(old, serves);
    return old;
  }
  const c: Captain = { shipId, name, manualBoarding, ...serves };
  world.captains = [...(world.captains ?? []), c];
  return c;
}

/** The captain leaves (his ship becomes nobody's: it keeps its last orders). */
export function removeCaptain(world: World, shipId: number): void {
  if (!world.captains) return;
  world.captains = world.captains.filter((c) => c.shipId !== shipId);
  if (world.captains.length === 0) delete world.captains;
}

/** The ship this captain took and has not decided about yet, or undefined. */
export function prizeWindowOf(world: World, shipId: number): { prizeId: number } | undefined {
  return captainOf(world, shipId)?.prizeWindow;
}

/**
 * MP-10: is this ship a prize that a captain has not yet decided about (his plunder window is open)? Nobody else may board her meanwhile:
 * in a LAN game the sea does not stop, and in the log of 11 Dec a friendly bot took a struck brigantine 5 s after a human captain had won
 * her, and the sale money went to the bot.
 */
export function inPlunderWindow(world: World, shipId: number): boolean {
  return (world.captains ?? []).some((c) => c.prizeWindow?.prizeId === shipId);
}

/** Close every window that asks about this prize. */
export function closePrizeWindows(world: World, prizeId: number): void {
  for (const c of world.captains ?? []) if (c.prizeWindow?.prizeId === prizeId) delete c.prizeWindow;
}

/** Close the windows whose captain's ship or prize is gone (a stray ball sank it). */
export function tidyPrizeWindows(world: World): void {
  for (const c of world.captains ?? []) {
    const w = c.prizeWindow;
    if (!w) continue;
    const a = world.ships.find((s) => s.id === c.shipId);
    const b = world.ships.find((s) => s.id === w.prizeId);
    if (!a || !b || a.sunk || b.sunk) delete c.prizeWindow;
  }
}

/** The fields a world saved before MP-1 had (one player). */
interface LegacyWorld {
  playerId?: number;
  boardingManual?: boolean;
  boardingAutoDefence?: boolean;
  prizeWindow?: { captorId: number; prizeId: number };
}

/**
 * A world saved before MP-1 (session save of M4f-2) has `playerId`, `boardingManual` and `prizeWindow`.
 * Turn them into a list of one captain. Safe to run on a new world (it does nothing).
 */
export function migrateLegacyPlayer(world: World): void {
  const old = world as World & LegacyWorld;
  if (old.playerId !== undefined && !captainOf(world, old.playerId)) {
    const c = addCaptain(world, old.playerId, 'YOU', !!old.boardingManual);
    if (old.prizeWindow && old.prizeWindow.captorId === old.playerId) c.prizeWindow = { prizeId: old.prizeWindow.prizeId };
  }
  delete old.playerId;
  delete old.boardingManual;
  delete old.boardingAutoDefence;
  delete old.prizeWindow;
}
