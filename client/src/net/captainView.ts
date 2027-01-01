/**
 * NET-1: the world as ONE captain of a LAN game may know it. Before, every page got the truth about the whole sea and only did not draw what
 * the captain could not see: a changed page could show every ship, the real flag under a false one, the gold and the plans of the others.
 * Now the page gets his own ship, the ships his lookout sees (as much of each as the distance allows, sim/perception.ts), his friends among
 * the captains, and his own papers. A ship out of sight keeps her place in the list, but the entry is empty (`unseen`).
 *
 * `FIELDS` has a line for EVERY field of the world: a new one without a line does not compile, so nobody forgets to decide who may know it.
 * Pure: it reads a copy of the world that is ready for the wire (slimWorld, rounded) and makes a smaller one.
 */
import { SHIP_CLASSES } from '../sim/data';
import { fogBetween, fogVisibility } from '../sim/fog';
import { teamOf } from '../sim/fleet';
import { maxSightM, roughHull, SIGHT } from '../sim/perception';
import { commanderOf, sideKey, VILLAGES } from '../sim/villages';
import { STEP_SECONDS } from '../sim/time';
import type { BotState, Contact, Landing, ShipState, Told, Village, World } from '../sim/types';
import { BEAST_M } from './captainEars';
import { LINE } from './lineWatch';

/** Where a ship out of sight "is" on a page: far outside every map. */
export const NOWHERE = 100000;
/** The team of a ship whose flag cannot be read yet: nobody's friend. */
export const UNKNOWN_TEAM = 98;
/** The class of a ship nobody has made out yet (the page draws only a dot). */
const UNKNOWN_CLASS = 'sloop';

/** Seconds until a gun is loaded change in every step, for every gun: a third of the text. The wire says once WHEN it will be loaded. */
export interface Clocks {
  battery: Record<string, number>; // field of the ship -> the step at which it is 0
  guns?: Record<string, number[]>;
}
const BATTERIES = ['reloadPort', 'reloadStarboard', 'reloadBow', 'reloadStern'] as const;
type OnTheWire = ShipState & { readyAt?: Clocks };

interface Ctx {
  world: World;
  told: Told;
  me: ShipState;
  key: string; // his side among the villages
  ships: ShipState[];
  shown: Set<number>; // ships that stand in the list for real
  engaged: number; // the village where his boats lie, or -1
  commands: Set<number>; // villages he commands
}

const near = (c: Ctx, at: { x: number; y: number }, m: number = LINE.nearM): boolean => Math.hypot(at.x - c.me.x, at.y - c.me.y) <= m;
const noDice = <T extends { rngState: number }>(x: T | undefined): T | undefined => x && { ...x, rngState: 0 };
const round = (v: number, step: number): number => Math.round(v / step) / Math.round(1 / step);

// --- ships ---------------------------------------------------------------------------------------------------------------------------

export function toClocks(ship: ShipState, tick: number): ShipState {
  const at = (v: number): number => (v > 0 ? tick + Math.ceil(v / STEP_SECONDS - 1e-6) : 0);
  const out: OnTheWire = { ...ship };
  const battery: Record<string, number> = {};
  for (const k of BATTERIES) {
    if (ship[k] === undefined) continue;
    battery[k] = at(ship[k]);
    delete (out as Partial<ShipState>)[k];
  }
  out.readyAt = { battery };
  if (ship.gunReload) {
    out.readyAt.guns = Object.fromEntries(Object.entries(ship.gunReload).map(([side, list]) => [side, list.map(at)]));
    delete out.gunReload;
  }
  return out;
}

/** The other way, on the page: the seconds that are left at this step. */
export function fromClocks(ship: ShipState, tick: number): ShipState {
  const { readyAt, ...rest } = ship as OnTheWire;
  if (!readyAt) return ship;
  const left = (t: number): number => Math.max(0, t - tick) * STEP_SECONDS;
  const out: ShipState = { ...rest };
  for (const k of BATTERIES) if (readyAt.battery[k] !== undefined) out[k] = left(readyAt.battery[k]);
  if (readyAt.guns) out.gunReload = Object.fromEntries(Object.entries(readyAt.guns).map(([side, list]) => [side, list.map(left)]));
  return out;
}

const hullOf = (s: ShipState): number => SHIP_CLASSES[s.shipClass]?.hullPoints ?? s.hull;

/** What every entry must have, for a ship nobody knows anything of. */
function blank(id: number, shipClass: string): ShipState {
  return { id, shipClass, x: NOWHERE, y: NOWHERE, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 0, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]?.hullPoints ?? 1, sunk: false, battleSkill: 4, team: UNKNOWN_TEAM, repairing: false };
}

/** Out of sight. `named`: he has business with her (a goal, a job, a rumour, a price on her head), so he knows whom to look for. */
function stub(s: ShipState, contact: Contact | undefined, named: boolean): ShipState {
  const out = blank(s.id, named ? s.shipClass : (contact?.shipClass ?? UNKNOWN_CLASS));
  out.sunk = s.sunk;
  out.unseen = true;
  if (named || (contact?.level ?? 0) >= 3) {
    if (s.name) out.name = s.name;
    const flag = named ? s.nation : contact?.nation;
    if (flag) out.nation = flag;
  }
  return out;
}

/** The part of a ship that shows at this level of sight (4: close by). `friend`: everything that stands on a target card, at any distance. */
function seen(world: World, s: ShipState, me: ShipState, contact: Contact | undefined, level: number, wanted: boolean): ShipState {
  const out = blank(s.id, level >= 2 ? s.shipClass : (contact?.shipClass ?? UNKNOWN_CLASS));
  Object.assign(out, { x: round(s.x, 0.1), y: round(s.y, 0.1), headingRad: round(s.headingRad, 0.005), sunk: s.sunk });
  if (s.lanterns !== undefined) out.lanterns = s.lanterns;
  if (s.abandoned) out.abandoned = true;
  // Her side: a friend is known by her signals; the flag she shows says the rest (a false flag too).
  const flag = contact?.nation ?? (level >= 3 ? s.nation : undefined);
  const lies = s.falseFlag !== undefined && flag === s.falseFlag && flag !== s.nation;
  if (lies) out.team = teamOf({ ...world, bots: [] }, { ...s, nation: flag });
  else if (flag !== undefined || s.team === me.team) out.team = s.team;
  if (wanted) out.team = s.team; // (a ship he is sent after is no friend, whatever she shows)
  if (level < 2) return out;
  Object.assign(out, { speed: round(s.speed, 0.1), sailLevel: round(s.sailLevel, 0.05), aground: s.aground });
  if (s.struck) out.struck = { ...s.struck, seconds: 0, aloneSeconds: 0 };
  if (s.prizeOf) out.prizeOf = s.prizeOf;
  if (s.wounds) out.wounds = level >= 4 ? s.wounds : s.wounds.fire ? { fire: s.wounds.fire } : undefined;
  if (!out.wounds) delete out.wounds;
  if (s.gunsOut && level >= 4) out.gunsOut = s.gunsOut; // BT-1: seen close by, like the other wounds
  if (flag !== undefined) out.nation = flag;
  if (level >= 3) {
    if (s.name) out.name = s.name;
    if (s.cargo !== undefined) out.cargo = s.cargo;
    if (s.offender) out.offender = { port: s.offender.port, forgiveLeft: 0 };
  }
  if (level >= 4) {
    out.hull = s.hull;
    out.repairing = s.repairing;
    if (s.sails !== undefined) out.sails = s.sails;
    if (s.crew !== undefined) out.crew = s.crew;
  } else {
    const m = Math.hypot(s.x - me.x, s.y - me.y);
    if (m <= SIGHT.hullGlimpseM * fogVisibility(fogBetween(world.fog, world.wind, me.x, me.y, s.x, s.y))) out.hull = roughHull(s.hull / hullOf(s)) * hullOf(s);
  }
  return out;
}

/** The ships he is after: his goal, his job, his rumours. */
function targetsOf(world: World, me: number): Set<number> {
  const out = new Set<number>();
  const add = (id: number | undefined): void => void (id !== undefined && out.add(id));
  const name = world.captains?.find((c) => c.shipId === me)?.name;
  const goal = Object.values(world.goals ?? {}).find((g) => g.shipIds.includes(me) && name !== undefined)?.goal.goal;
  if (goal && 'targetId' in goal) add(goal.targetId);
  for (const c of world.contracts ?? []) if (c.shipId === me) [c.targetId, c.wardId, ...(c.guards ?? [])].forEach(add);
  for (const r of world.tavern?.rumours ?? []) if (r.shipId === me) add(r.targetId);
  return out;
}

function shipsFor(world: World, me: ShipState): { ships: ShipState[]; shown: Set<number> } {
  const contacts = new Map((world.sight?.find((s) => s.shipId === me.id)?.contacts ?? []).map((c) => [c.id, c]));
  const targets = targetsOf(world, me.id);
  const listed = new Set(Object.entries(world.credit?.points ?? {}).filter(([, p]) => p > 0).map(([id]) => Number(id))); // the table of points names them
  const captains = new Set((world.captains ?? []).map((c) => c.shipId));
  const window = world.captains?.find((c) => c.shipId === me.id)?.prizeWindow?.prizeId;
  const fight = world.boardings?.find((b) => b.attackerId === me.id || b.defenderId === me.id);
  const shown = new Set<number>([me.id]);
  const ships = world.ships.map((s) => {
    if (s.id === me.id) return toClocks({ ...s, x: round(s.x, 0.01), y: round(s.y, 0.01), speed: round(s.speed, 0.01), rudder: round(s.rudder, 0.01) }, world.tick);
    const contact = contacts.get(s.id);
    const alongside = fight !== undefined && (fight.attackerId === s.id || fight.defenderId === s.id);
    const mine = s.prizeOf?.captorId === me.id || s.struck?.byShipId === me.id || window === s.id;
    const mate = captains.has(s.id) && s.team === me.team;
    let level: number = contact?.visible ? contact.levelNow : 0;
    if (mate || mine || alongside) level = 4;
    if (s.sunk && level < 2 && Math.hypot(s.x - me.x, s.y - me.y) <= maxSightM()) level = 2; // a wreck near by: the page asks if land is in the way
    if (level === 0) return stub(s, contact, targets.has(s.id) || listed.has(s.id) || captains.has(s.id));
    shown.add(s.id);
    const out = seen(world, s, me, contact, level, targets.has(s.id));
    if (mine || alongside) Object.assign(out, { nation: s.nation, team: s.team, ...(s.gold !== undefined ? { gold: s.gold } : {}), ...(s.veterancy !== undefined ? { veterancy: s.veterancy } : {}), ...(s.refit ? { refit: s.refit } : {}) });
    if (targets.has(s.id) || captains.has(s.id)) out.name ??= s.name;
    if (out.name === undefined) delete out.name;
    return out;
  });
  return { ships, shown };
}

/** Of a bot in sight: how her captain fights (read through the spyglass), her caravan, whether she comes for him. Her plans stay on the host. */
function botFor(b: BotState, c: Ctx): BotState {
  const ship = c.ships.find((s) => s.id === b.shipId);
  const out: BotState = { shipId: b.shipId, enemyId: b.enemyId === c.me.id ? c.me.id : -1, mode: 'idle', tack: 0, tackSeconds: 0, side: null, aimErrorDeg: 0, personality: { preferredRange: 0, patienceSeconds: 0, aimErrorSigmaDeg: 0 }, chaseSeconds: 0, chaseStartDistance: 0, breakOffLeft: 0 };
  const level = c.world.sight?.find((s) => s.shipId === c.me.id)?.contacts.find((x) => x.id === b.shipId)?.level ?? 0;
  if (level >= 3 && b.personality.character) out.personality.character = b.personality.character;
  if (b.renegade && ship?.nation === 'pirates') out.renegade = true;
  if (b.wait) out.wait = { seconds: 0 };
  if (b.caravanNo !== undefined) out.caravanNo = b.caravanNo;
  return out;
}

// --- villages ------------------------------------------------------------------------------------------------------------------------

function villageFor(v: Village, c: Ctx): Village {
  const { growSeconds: _g, battery: _b, ...open } = v;
  if (v.owner === c.key || c.commands.has(v.id)) return open;
  const { treasury: _t, watch: _w, arms: _a, room: _r, captain, gunHits: _h, men: _m, ...rest } = open;
  const landing = c.world.landings?.find((l) => l.shipId === c.me.id && l.villageId === v.id);
  // The guns stand in the open, and there are more of them with a big garrison: so much the eye tells.
  const bySight = !v.flagUp || v.men < VILLAGES.guns.minMen ? 0 : v.men >= VILLAGES.guns.bigMen ? VILLAGES.guns.bigMen : VILLAGES.guns.minMen;
  return { ...rest, owner: v.flagUp ? v.owner : 'locals', men: landing && !v.flagUp ? landing.estimate : bySight, room: 0, treasury: 0, ...(captain !== undefined && v.flagUp ? { captain } : {}) };
}

/** His own landing: before the first shots the men who wait for him stay a secret (what he may guess stands in `told`). */
function landingFor(l: Landing, c: Ctx): Landing | null {
  if (c.commands.has(l.villageId) || l.defender === c.me.id) return l;
  if (l.shipId === c.me.id) {
    const s = l.assault;
    return s && s.round === 0 && s.phase === 'roads' && !l.deeds?.spied ? { ...l, assault: { ...s, away: 0, roads: s.roads.map((r) => ({ ...r, d: 0, dStart: 0 })), square: { ...s.square, d: 0 } } } : l;
  }
  const v = c.world.villages?.find((x) => x.id === l.villageId);
  if (!v || !(near(c, v) || c.engaged === v.id)) return null;
  return { shipId: l.shipId, villageId: l.villageId, untilTick: l.untilTick, estimate: 0, shown: 'none', ...(l.assault ? { assault: l.assault } : {}) }; // (a battle is on there: wait)
}

// --- the world -----------------------------------------------------------------------------------------------------------------------

/** Who may know this field: every captain; nobody but the host; or the part of it that this function leaves. */
type Rule = 'all' | 'host' | ((c: Ctx) => unknown);
const mineOf = <T extends { shipId: number }>(list: readonly T[] | undefined, c: Ctx): T[] | undefined => list?.filter((x) => x.shipId === c.me.id);

const FIELDS: Readonly<Record<keyof World, Rule>> = {
  told: (c) => c.told,
  tick: 'all',
  wind: 'all',
  daylight: 'all',
  weather: (c) => noDice(c.world.weather),
  fog: 'all',
  lamps: 'all',
  net: 'all',
  speedScale: 'all',
  captainSide: 'all',
  captains: (c) => c.world.captains?.map(({ prizeWindow, ...k }) => (k.shipId === c.me.id && prizeWindow ? { ...k, prizeWindow } : k)),
  fleet: (c) => c.world.fleet && { ...c.world.fleet, seed: 0, due: [] },
  economy: 'all', // (slimWorld has taken the money out)
  legends: (c) => {
    // The whirlpool and the kraken stand on everybody's chart; the others are there for those who are near.
    const l = c.world.legends;
    if (!l) return undefined;
    const { ghost, dutchman, hydra, ...rest } = l;
    return { ...rest, rngState: 0, ...(ghost && near(c, ghost, BEAST_M) ? { ghost } : {}), ...(dutchman && near(c, dutchman, BEAST_M) ? { dutchman } : {}), ...(hydra && near(c, hydra, BEAST_M) ? { hydra } : {}) };
  },
  sirens: (c) => {
    const s = c.world.sirens;
    if (!s) return undefined;
    const { now, ...rest } = s;
    return { ...rest, rngState: 0, ...(now && near(c, now, BEAST_M) ? { now: { ...now, findX: 0, findY: 0 } } : {}) };
  },
  ships: (c) => c.ships,
  bots: (c) => c.world.bots.filter((b) => c.shown.has(b.shipId)).map((b) => botFor(b, c)),
  balls: (c) => c.world.balls.filter((b) => (b.shipId < 0 ? near(c, b) : c.shown.has(b.shipId))).map((b) => ({ ...b, x: round(b.x, 0.1), y: round(b.y, 0.1), z: round(b.z, 0.1), vx: round(b.vx, 0.1), vy: round(b.vy, 0.1), vz: round(b.vz, 0.1) })),
  pendingShots: (c) => mineOf(c.world.pendingShots, c),
  sight: (c) => (mineOf(c.world.sight, c) ?? []).map((s) => ({ ...s, contacts: s.contacts.map((k) => ({ ...k, x: Math.round(k.x), y: Math.round(k.y), ...(k.speed !== undefined ? { speed: round(k.speed, 0.1) } : {}), ...(k.headingRad !== undefined ? { headingRad: round(k.headingRad, 0.05) } : {}) })) })),
  boardings: (c) => c.world.boardings?.filter((b) => c.shown.has(b.attackerId) || c.shown.has(b.defenderId)),
  lifeboats: (c) => c.world.lifeboats?.filter((b) => near(c, b)).map((b) => ({ ...b, x: round(b.x, 0.1), y: round(b.y, 0.1), seconds: Math.round(b.seconds) })),
  happenings: (c) => c.world.happenings?.filter((h) => h.seenBy.includes(c.me.id)).map((h) => ({ ...h, seenBy: [c.me.id] })),
  treasure: (c) => {
    const t = c.world.treasure;
    const pairs = (list: readonly [number, number][]): [number, number][] => list.filter(([id]) => id === c.me.id);
    return t && { ...t, maps: mineOf(t.maps, c), digs: t.digs.filter((d) => c.shown.has(d.shipId)), known: pairs(t.known), salvaged: pairs(t.salvaged), dug: [], coveReady: {}, coveBusy: t.coveBusy.filter((id) => id === c.me.id), diggers: [], rngState: 0 };
  },
  elmo: (c) => c.world.elmo && { rngState: 0, fires: c.world.elmo.fires, asked: {}, nextTick: {} },
  villages: (c) => c.world.villages?.map((v) => villageFor(v, c)),
  landings: (c) => c.world.landings?.map((l) => landingFor(l, c)).filter((l) => l !== null),
  villageIntel: (c) => (c.world.villageIntel?.[c.key] ? { [c.key]: c.world.villageIntel[c.key] } : {}),
  routes: (c) => mineOf(c.world.routes, c),
  orders: (c) => mineOf(c.world.orders, c),
  contracts: (c) => c.world.contracts?.map((k) => (k.shipId === c.me.id ? k : { shipId: k.shipId, kind: k.kind, fromPort: k.fromPort, toPort: k.toPort, pay: 0, acceptedTick: 0, ...(k.toVillage !== undefined ? { toVillage: k.toVillage } : {}), ...(k.targetId !== undefined ? { targetId: k.targetId } : {}) })), // the others: only that they race him
  jobBook: (c) => c.world.jobBook && { taken: {}, done: { [c.me.id]: c.world.jobBook.done[c.me.id] ?? 0 } },
  tavern: (c) => c.world.tavern && { rumours: mineOf(c.world.tavern.rumours, c), bought: c.world.tavern.bought.filter((q) => q.startsWith(`${c.me.id}:`)), seq: 0 },
  aboard: (c) => (c.world.aboard?.[c.me.id] ? { [c.me.id]: c.world.aboard[c.me.id] } : {}),
  dice: (c) => mineOf(c.world.dice, c),
  goals: 'all', // the goals of the captains are read out to all
  credit: (c) => c.world.credit && { damage: {}, points: c.world.credit.points, sinks: c.world.credit.sinks },
  truces: (c) => c.world.truces?.filter((t) => t.a === c.me.id || t.b === c.me.id),
  events: () => [],
  rngState: () => 0, // with it a page could tell the fall of the dice beforehand
  nextBallId: () => 0,
  career: 'host', // (Solo only)
  easy: 'host', // (Solo and career only)
  arena: 'host',
  convoyStats: 'host',
  convoyDue: 'host',
  caravanSeq: 'host',
  happeningSeq: 'host',
  happeningRng: 'host',
  shore: 'host',
  contacts: 'host',
  reborn: 'host',
  deeds: 'host',
  helpCalls: 'host',
  gunfire: 'host',
  postOrders: 'host',
  goalSeed: 'host',
};

/** The world for the page of the captain of this ship. `world` is ready for the wire (slimWorld, rounded) and is not changed. */
export function viewOf(world: World, shipId: number, told: Told): World {
  const me = world.ships.find((s) => s.id === shipId);
  if (!me) return world;
  const { ships, shown } = shipsFor(world, me);
  const c: Ctx = {
    world, told, me, ships, shown,
    key: sideKey(world, me),
    engaged: world.landings?.find((l) => l.shipId === shipId)?.villageId ?? -1,
    commands: new Set((world.villages ?? []).filter((v) => commanderOf(world, v)?.id === shipId).map((v) => v.id)),
  };
  const out: Record<string, unknown> = {};
  for (const field of Object.keys(FIELDS) as (keyof World)[]) {
    const rule = FIELDS[field];
    if (rule === 'host') continue;
    const value = rule === 'all' ? world[field] : rule(c);
    if (value !== undefined) out[field] = value;
  }
  return out as unknown as World;
}
