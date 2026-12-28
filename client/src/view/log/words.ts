// AU2-12: the words of the logs: a ship, a place, the time, a ship that comes into view. No state (but whose log it is).
import { seaCause } from '../../sim/causes';
import { villageOfOwner } from '../../sim/villageGuns';
import { crewShare, sailShare, wholeCrew } from '../../sim/condition';
import { damageSpeedFactor } from '../../sim/step';
import { ARENA, pilotScore } from '../../sim/arena';
import { compassPoint, headingRadToBearingDeg } from '../../sim/angles';
import { BOTS, DAMAGE, GUNS, ISLANDS, SHIP_CLASSES, SHORE, WIND, WORLD } from '../../sim/data';
import { distanceToLand } from '../../sim/land';
import { nearestPort, PORTS } from '../../sim/port';
import { relationOf } from '../../sim/relations';
import { BUILD_LABEL } from '../buildLabel';
import type { ArenaState, ShipState, World } from '../../sim/types';

/** Your ship in a battle against bots (the log names it YOU). */
export const BATTLE_PLAYER_ID = 1;

/** MP-3: the ship the log calls YOU. Solo and the host's first captain: ship 1; a LAN client: the ship the host gave him. */
export let youShipId = BATTLE_PLAYER_ID;
export function setLogYou(shipId: number): void {
  youShipId = shipId;
}

export const villageName = (world: World, id: number): string => world.villages?.find((v) => v.id === id)?.name ?? `village ${id}`;

/** Audit 5 Dec: the median of the strength ratios, one decimal ("-" when there are none). */
export function medianRatio(ratios: readonly number[]): string {
  if (ratios.length === 0) return '-';
  const a = [...ratios].sort((x, y) => x - y);
  const m = a.length % 2 ? a[(a.length - 1) / 2]! : (a[a.length / 2 - 1]! + a[a.length / 2]!) / 2;
  return m.toFixed(1);
}

/** M4b step 4: the sight levels as words (1 something there, 2 silhouette, 3 flag, 4 hull / sails / crew). */
export const SIGHT_LEVEL_WORDS = ['', 'a sail', 'silhouette', 'flag', 'deck'] as const;

/** "SIGHTED: #1 A (sloop) sees #4 B (frigate): silhouette, 870 m" (`again`: it was in view before). */
export function sightedLine(world: World, watcherId: number, otherId: number, level: number, distance: number, again: boolean, heard = false): string {
  // M4b step 5a: `heard` = it gave itself away by firing (behind land or in fog).
  return `SIGHTED${again ? ' again' : ''}: ${who(world, watcherId)} ${heard ? 'hears the guns of' : 'sees'} ${who(world, otherId)}: ${heard ? 'gunfire' : SIGHT_LEVEL_WORDS[level] ?? '?'}, ${Math.round(distance)} m`;
}

/** "LOST SIGHT: #1 A (sloop) loses #4 B (frigate) behind land, 520 m, last seen at (x, y)". */
export function lostSightLine(world: World, watcherId: number, otherId: number, x: number, y: number, distance?: number, why?: 'land' | 'range'): string {
  const how = why === 'land' ? ' behind land' : why === 'range' ? ' out of sight range' : '';
  return `LOST SIGHT: ${who(world, watcherId)} loses ${who(world, otherId)}${how}${distance !== undefined ? `, ${distance} m` : ''}, last seen at (${x}, ${y})`;
}

/** "mm:ss" (or "h:mm:ss") of game time. */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`;
}

/** "the port of Isla Verde" for a port index. */
export function portName(port: number): string {
  return `the port of ${PORTS[port]?.name ?? '?'}`;
}

/** A short fingerprint of a piece of data (FNV-1a, 32 bits, in hex): equal data, equal fingerprint. */
export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** "N 045 (NE)" for a wind that comes from this direction. */
export function windText(fromRad: number, strength: number): string {
  const b = Math.round(headingRadToBearingDeg(fromRad));
  return `from ${String(b).padStart(3, '0')}\u00b0 ${compassPoint(b)}, strength ${strength.toFixed(2)}`;
}

/** Where a ship is, and how far the nearest land and port are: "(x, y), land 310 m (Gull Rock), port 1200 m". */
export function placeText(x: number, y: number): string {
  const land = distanceToLand(x, y, ISLANDS);
  const port = nearestPort(x, y);
  const landText = land.distance === 0 ? `ON LAND (${land.name})` : `land ${Math.round(land.distance)} m (${land.name})`;
  return `(${Math.round(x)}, ${Math.round(y)}), ${landText}${port ? `, port ${Math.round(port.distance)} m` : ''}`;
}

/**
 * The top of the log: which code and which data made it. When the developer's islands or numbers
 * differ from the ones in the workspace, the fingerprints differ, and that is the first thing to check.
 */
export function headerLines(world: World, seed: number): string[] {
  const lines = [
    `build: ${BUILD_LABEL}`,
    `data fingerprints: islands ${ISLANDS.length} shapes ${fingerprint(ISLANDS)}, ships ${fingerprint(SHIP_CLASSES)}, guns ${fingerprint(GUNS)}, damage ${fingerprint(DAMAGE)}, bots ${fingerprint(BOTS)}, shore ${fingerprint(SHORE)}, arena ${fingerprint(ARENA)}, wind ${fingerprint(WIND)}, world ${fingerprint(WORLD)}`,
    `sea: x ${WORLD.minX}..${WORLD.maxX}, y ${WORLD.minY}..${WORLD.maxY}, reef ${WORLD.reefWidth} m; wind ${windText(world.wind.fromRad, world.wind.strength)}`,
    `ports: ${PORTS.map((p) => `${p.name} at (${Math.round(p.x)}, ${Math.round(p.y)}), ${p.guns?.length ?? 0} guns`).join('; ') || 'none'}`,
    `seed ${seed}`,
  ];
  for (const b of world.bots) if (b.escortOf !== undefined) lines.push(`CONVOY: ${who(world, b.shipId)} escorts ${who(world, b.escortOf)}`); // Squadrons 1
  return lines;
}

const NATION_ADJ: Record<string, string> = { spain: 'Spanish', france: 'French', england: 'English', netherlands: 'Dutch', pirates: 'pirate' };
export const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** GN-2d: a ship as the town gazette names her: "the Black Gull", "your sloop", "a Spanish brigantine". */
export function calledShip(world: World, shipId: number): string {
  if (seaCause(shipId)) return seaCause(shipId)!;
  if (shipId < 0) return villageOfOwner(shipId) > 0 ? 'village guns' : `the guns of ${PORTS[-shipId - 1]?.name ?? 'a fort'}`;
  const ship = world.ships.find((s) => s.id === shipId);
  const pilot = world.arena?.pilots.find((p) => p.shipId === shipId);
  if (pilot) return `the ${pilot.name}`;
  if (!ship) return 'a ship';
  if (!world.arena && ship.id === youShipId) return `your ${ship.shipClass}`;
  const captain = world.captains?.find((c) => c.shipId === ship.id);
  if (captain) return `Captain ${captain.name}'s ${ship.shipClass}`;
  const adj = ship.nation ? NATION_ADJ[ship.nation] : undefined;
  if (ship.name) return `the ${adj ? `${adj} ` : ''}${ship.shipClass} ${ship.name}`; // LIFE-1
  return `${adj ? (/^[aeiou]/i.test(adj) ? 'an' : 'a') : /^[aeiou]/i.test(ship.shipClass) ? 'an' : 'a'} ${adj ? `${adj} ` : ''}${ship.shipClass}`;
}

/** "#3 Black Gull (brigantine)"; a ball owner below 0 is a shore battery: "the shore guns of ...". */
export function who(world: World, shipId: number): string {
  const village = villageOfOwner(shipId);
  if (village > 0) return `the guns of ${world.villages?.find((v) => v.id === village)?.name ?? 'a'} village`;
  if (seaCause(shipId)) return seaCause(shipId)!;
  if (shipId < 0) return `the shore guns of ${PORTS[-shipId - 1]?.name ?? 'a port'}`;
  const pilot = world.arena?.pilots.find((p) => p.shipId === shipId);
  const ship = world.ships.find((s) => s.id === shipId);
  if (pilot) return `#${pilot.number} ${pilot.name} (${ship?.shipClass ?? '?'})`;
  // M3 step 7d: a battle against bots has no names: YOU, or the class and number.
  if (!world.arena && ship) {
    if (ship.id === youShipId) return `YOU (${ship.shipClass})`;
    const captain = world.captains?.find((c) => c.shipId === ship.id); // MP-3: another living captain is called by his name
    if (captain) return `${captain.name} (${ship.shipClass}) [${ship.nation ?? '?'}]`;
    return `${ship.shipClass.toUpperCase()} ${ship.id}${ship.name ? ` ${ship.name.toUpperCase()}` : ''}${ship.nation ? ` [${ship.nation}]` : ''}`;
  }
  return `ship ${shipId}`;
}

/** The score table, best first. */
export function standings(arena: ArenaState, world: World): string[] {
  const rows = [...arena.pilots].sort((a, b) => pilotScore(b) - pilotScore(a) || a.losses - b.losses);
  return rows.map((p) => {
    const hitRate = p.balls > 0 ? (p.hullHits / p.balls).toFixed(2) : '-';
    return `   ${who(world, p.shipId).padEnd(32)} score ${pilotScore(p).toFixed(1).padStart(5)}  wins ${String(p.wins).padStart(3)}  escapes ${String(p.escapes ?? 0).padStart(3)}  losses ${String(p.losses).padStart(3)}  balls ${String(p.balls).padStart(4)}  hull hits ${String(p.hullHits).padStart(4)}  hits/ball ${hitRate}`;
  });
}

/** SO-1: the helmsman's standing orders at work, for the log. */
export function helmOrderWords(what: string, kind?: string, whom?: string): string {
  if (what === 'evade') return `ORDER (${kind ?? 'enemy'}): evades ${whom ?? 'her'}, full sails`;
  if (what === 'alarm') return `ORDER (${kind ?? 'legend'}): stops with an alarm: ${whom ?? 'danger'}`;
  if (what === 'attack') return `ORDER (${kind ?? 'village'}): attacks ${whom ?? 'her'}`;
  if (what === 'breakoff') return 'ORDER: breaks off the attack, the hull is too weak';
  if (what === 'alongside') return `ORDER: comes alongside ${whom ?? 'the prize'}`;
  if (what === 'silenced') return `ORDER: the guns of ${whom ?? 'the village'} are silent`;
  if (what === 'giveUp') return 'ORDER: gives up the attack, back to the route';
  if (what === 'persist') return 'ORDER: cannot shake her off, makes for the next point under full sails';
  if (what === 'round') return `ORDER: goes round ${whom ?? 'the danger'}`;
  return 'ORDER: all clear, back on the route';
}

/** "hull 40%, sails 80%, crew 55%, speed left 70%, cargo 60%, (x, y), land ..., port ..." */
export function conditionText(ship: ShipState): string {
  const params = SHIP_CLASSES[ship.shipClass];
  const full = params?.hullPoints ?? 1;
  const cond = params ? `, sails ${Math.round(sailShare(ship) * 100)}%, crew ${Math.round(crewShare(ship) * 100)}%, speed left ${Math.round(damageSpeedFactor(ship, params) * 100)}%` : '';
  const cargo = ship.cargo !== undefined ? `, cargo ${Math.round(ship.cargo * 100)}%` : '';
  return `hull ${Math.round((100 * ship.hull) / full)}%${cond}${cargo}, ${placeText(ship.x, ship.y)}`;
}

export function hullOf(world: World, shipId: number): number {
  const ship = world.ships.find((s) => s.id === shipId);
  return ship ? (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 0) : 0;
}

/** M4d-7: can the winner board the ship that struck? (your question 4 Dec: a trader sailed on from a struck pirate) */
export function captorNote(world: World, id: number): string {
  const ship = world.ships.find((x) => x.id === id);
  const params = ship ? SHIP_CLASSES[ship.shipClass] : undefined;
  if (!ship || !params) return '';
  const need = params.sailCrew + 4;
  const crew = wholeCrew(ship);
  return `; winner has ${crew} men, needs ${need} to board${crew < need ? ': TOO FEW' : ''}`;
}

/** E1-4: how the port saw her flag when she paid (own / friend / neutral / enemy). */
export function feeRelation(world: World, shipId: number, port: number): string {
  const ship = world.ships.find((s) => s.id === shipId);
  const p = PORTS[port];
  return ship && p ? relationOf(ship, p) : '?';
}
