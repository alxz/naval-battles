import ammoJson from '../data/ammo.json';
import boardingJson from '../data/boarding.json';
import friendsJson from '../data/friends.json';
import netJson from '../data/net.json';
import botsJson from '../data/bots.json';
import friendFireJson from '../data/friendFire.json';
import damageJson from '../data/damage.json';
import woundsJson from '../data/wounds.json';
import gunsJson from '../data/guns.json';
import autopilotJson from '../data/autopilot.json';
import ordersJson from '../data/orders.json';
import islandsJson from '../data/islands.json';
import generatedJson from '../data/islandsGenerated.json';
import mapJson from '../data/map.json';
import mapPictureJson from '../data/mapPicture.json';
import { mooredShips, quayLayout, quayOnWater, quayPolygon } from './quay';
import mooringsJson from '../data/moorings.json';
import type { QuayShip } from './quay';
import polarsJson from '../data/polars.json';
import shoreJson from '../data/shore.json';
import skillsJson from '../data/skills.json';
import upwindJson from '../data/upwind.json';
import shipsJson from '../data/ships.json';
import windJson from '../data/wind.json';
import worldJson from '../data/world.json';
import type { NetParams, AmmoParams, AmmoType, AutopilotParams, OrderParams, BotParams, FriendFireParams, DamageParams, WoundParams, GunParams, Island, Polar, ShipParams, ShoreParams, SkillParams, UpwindParams, SurrenderParams, BoardingParams, WaveParams, WaveStyle, PrizeParams, LifeboatParams, WorldBounds } from './types';

/** The three kinds of ammunition (plan 4.5), in the order of the keys 1 / 2 / 3. */
export const AMMO: { order: AmmoType[]; types: Record<AmmoType, AmmoParams>; startBroadsides: { chain: number; grape: number } } = {
  order: ammoJson.order as AmmoType[],
  types: ammoJson.types,
  startBroadsides: ammoJson.startBroadsides,
};

/** M4-1 (D92): surrender (and, from M4-2, boarding) numbers. */
export const SURRENDER: SurrenderParams = boardingJson.surrender;
/** M4-2 (D93): boarding numbers. */
export const BOARDING: BoardingParams = boardingJson.boarding;
/** M4e-2 (D102): boarding wave numbers. */
export const WAVE: WaveParams = boardingJson.wave;
export const BOARD_CRIES: Record<WaveStyle, readonly string[]> = boardingJson.cries; // BS-1a: what a captain cries before a wave
/** M4-3 (D94): prize numbers. */
export const PRIZE: PrizeParams = boardingJson.prize;

/** M4-5 (D84): lifeboat numbers. */
export const LIFEBOAT: LifeboatParams = boardingJson.lifeboat;

/** All ship classes, by id. Balance numbers live in JSON, not in code. */
export const SHIP_CLASSES: Record<string, ShipParams> = shipsJson;

/** M4c-4 (your rule 7 Dec): men a ship may take aboard above its full crew (survivors of a lifeboat, men who join after a boarding). */
export const CREW_SURPLUS: Record<string, number> = boardingJson.surplus;

/** M4c-4: the most men a ship of this class may carry in an emergency: the full crew plus the class's surplus. */
export function crewCap(shipClass: string): number {
  return (SHIP_CLASSES[shipClass]?.crew ?? 0) + (CREW_SURPLUS[shipClass] ?? 0);
}

/** The three polar tables, by rig name. */
export const POLARS: Record<string, Polar> = polarsJson;

/** The polar a class sails by: its own (M3 step 7a, the fluyt's tall masts) or its rig's. */
export function polarOf(params: { rig: string; polar?: string }): Polar | undefined {
  return POLARS[params.polar ?? params.rig];
}

/** M4c-2 (your wish 7 Dec): the slow way a ship makes headway close to the wind (sim/upwind.ts). */
export const UPWIND: UpwindParams = upwindJson;

/** M3 step 7c: the bot skills (sim/skills.ts). */
export const SKILLS: SkillParams = skillsJson;

/** The wind at the start of a new game, and how it drifts. */
export const WIND = windJson;

/** SO-1: the standing orders (data/orders.json). */
export const ORDERS: OrderParams = ordersJson;
/** D73: the autopilot (data/autopilot.json). */
export const AUTOPILOT: AutopilotParams = autopilotJson;

/** Vitest only (vite.config.ts): the old test sea, so the tests of the old rules keep their islands. */
const TEST_SEA = import.meta.env.VITE_SEA === 'test';

/**
 * The edges of the sea: the open area of the map (tools/build_map.py writes data/map.json, D83) and the
 * rest of data/world.json. The wall is a thin reef along the edge; the storm band lies in front of it.
 */
export const WORLD: WorldBounds = TEST_SEA ? worldJson : { ...worldJson, ...mapJson.bounds, reefWidth: 20, stormBandM: mapJson.stormBandM, startX: mapJson.start.x, startY: mapJson.start.y };


/**
 * The reef that closes the sea: four long strips of "land" along the edges.
 * Because a reef is just land, ships ground on it, bots steer clear of it and the chart
 * shows it, all with the rules that already exist for islands.
 */
export function reefs(w: WorldBounds): Island[] {
  const strip = (name: string, x0: number, y0: number, x1: number, y1: number): Island => ({
    name,
    kind: 'reef',
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
  });
  const r = w.reefWidth;
  return [
    strip('North reef', w.minX, w.minY, w.maxX, w.minY + r),
    strip('South reef', w.minX, w.maxY - r, w.maxX, w.maxY),
    strip('West reef', w.minX, w.minY + r, w.minX + r, w.maxY - r),
    strip('East reef', w.maxX - r, w.minY + r, w.maxX, w.maxY - r),
  ];
}

/**
 * The solid things on the water of these islands (the port's quay, piers and moored boats), as
 * small "islands" of kind 'structure'. Ships cannot sail through them, like through land; the
 * screen draws nothing for them (they are already in the island's picture).
 */
export function structures(islands: readonly Island[]): Island[] {
  return islands.flatMap((island) => (island.solids ?? []).map((s) => ({ name: `${island.name}: ${s.name}`, kind: 'structure', points: s.points })));
}

/** 13c: the ships at the quays of the map's ports, by port name (picture and solid hulls share this list); none in the old test sea. */
export const QUAY_SHIPS: Record<string, QuayShip[]> = {};

/** The land of the map (D48, D83): coast polygons from tools/build_map.py, the ports on them, and the quay ships as solids (13c). */
export function mapLand(): Island[] {
  const dims = Object.fromEntries(Object.entries(SHIP_CLASSES).map(([id, c]) => [id, { length: c.length, beam: c.beam }]));
  const base = mapJson.islands.map((island) => {
    const ports = mapJson.ports.filter((p) => p.island === island.name);
    return { name: island.name, kind: island.kind, points: island.points, ...(ports.length > 0 ? { ports } : {}) };
  });
  const coasts = base.map((i) => i.points);
  for (const k of Object.keys(QUAY_SHIPS)) delete QUAY_SHIPS[k];
  const solidsOf = new Map<string, { name: string; points: { x: number; y: number }[] }[]>();
  for (const t of mapPictureJson.towns as { port: string; size: string; village?: boolean; pier?: number[] }[]) {
    if (t.village || !t.pier) continue;
    const anchorage = mapJson.ports.find((p) => p.name === t.port);
    // MP 15: no quay hull within 100 m of the anchorage point (a respawned ship appears 60 m from it)
    const ships = quayOnWater(mooredShips(mooringsJson, t.port) ?? quayLayout(t.pier, t.size, dims), dims, coasts).filter((q) => !anchorage || Math.hypot(q.x - anchorage.x, q.y - anchorage.y) >= 100);
    QUAY_SHIPS[t.port] = ships;
    const island = mapJson.ports.find((p) => p.name === t.port)?.island;
    if (!island) continue;
    const list = solidsOf.get(island) ?? [];
    ships.forEach((q, k) => list.push({ name: `${t.port} quay ${k + 1} (${q.shipClass})`, points: quayPolygon(q, dims) }));
    solidsOf.set(island, list);
  }
  return base.map((i) => (solidsOf.has(i.name) ? { ...i, solids: solidsOf.get(i.name)! } : i));
}

const LAND: Island[] = TEST_SEA ? [...islandsJson.islands, ...generatedJson.islands] : mapLand();

/** All land: the map's coasts, rocks and islands (or the old test sea in Vitest), and the wall at the edge of the open area. */
export const ISLANDS: Island[] = [...LAND, ...structures(LAND), ...reefs(WORLD)];

/** Guns and balls (plan 4.4). */
export const GUNS: GunParams = gunsJson;

/** How bots behave (plan 4.9). */
export const BOTS: BotParams = botsJson;

/** MP-11: bots and a friend on their line of fire. */
export const FRIEND_FIRE: FriendFireParams = friendFireJson;

/** Collisions between ships and repair at sea. */
export const DAMAGE: DamageParams = damageJson;
export const WOUNDS: WoundParams = woundsJson;

/** The shore guns of a port (port law, D40). */
export const SHORE: ShoreParams = shoreJson;

/** M4c-6: how your friends come to your fight (sim/friends.ts). */
export interface FriendParams {
  everySeconds: number; // how often your fight is announced
  fightRangeM: number; // an enemy you see this close is your fight
  callRangeM: number; // friends within this range of you hear of it
  minHullShare: number; // a friend with less hull than this stays out
  helpRangeM: number; // 13c: the CALL FOR HELP reaches friends this close that you see (even those busy with a foe of their own)
  helpCooldownSeconds: number; // 13c: one call this often
}
export const FRIENDS: FriendParams = friendsJson;
/** MP-2 (D107): the timers of a LAN game. */
export const NET: NetParams = netJson;
