// MIS-1: three jobs of the port boards where something else counts than "sail there":
//   blockade  run a cargo into a port that two foreign warships watch: night, fog and wind decide, not the guns;
//   alive     take a captain alive: his ship must be boarded and taken by you; if she sinks, the job is lost;
//   relief    a raider lies off a village and will storm it at a set hour: be there before, sink him, take him, drive him off, or go to
//             the walls and command the defence (LAN-4).
// The ships of a job are real ones of the sea: warships that nobody has near him are sent there (no ship appears before your eyes) and go
// back to their own life when the job is over. The jobs themselves live in sim/contracts.ts. Pure and seeded: no Phaser, no Math.random.
import { STEPS_PER_MINUTE } from './time';
import missionsJson from '../data/missions.json';
import { boardingOf } from './boarding';
import { humanIds, isHuman } from './captains';
import { applyCommand } from './commands';
import { ISLANDS, SHIP_CLASSES } from './data';
import { isOutlaw } from './payouts';
import { doerOf, isMate } from './squad';
import type { Port } from './port';
import { openWaterSpot } from './spawn';
import type { BotState, Contract, ContractKind, ShipState, Village, World } from './types';
import { landingOf, menToLand, sideKey } from './villages';

export const MISSIONS = missionsJson;
export const MISSION_KINDS: readonly ContractKind[] = ['blockade', 'alive', 'relief'];
export const isMission = (kind: ContractKind): boolean => MISSION_KINDS.includes(kind);

/** Mean speed on the way, upwind legs included (as for a VIP). */
const WAY_MPS = 5;
const minutes = (metres: number, factor: number): number => Math.max(8, Math.ceil(((metres / WAY_MPS) * factor) / 60));

const captainNear = (world: World, at: { x: number; y: number }, m: number): boolean =>
  humanIds(world).some((id) => world.ships.some((s) => s.id === id && !s.sunk && Math.hypot(s.x - at.x, s.y - at.y) < m));

export const inJob = (world: World, shipId: number): boolean => (world.contracts ?? []).some((c) => c.targetId === shipId || c.wardId === shipId || !!c.guards?.includes(shipId));

/** A warship that can be sent away unseen: sound, with nothing on her hands, no captain near her. */
export function sendable(world: World, ship: ShipState): boolean {
  const p = SHIP_CLASSES[ship.shipClass];
  const bot = world.bots.find((b) => b.shipId === ship.id);
  if (!p || p.trader || !bot || ship.sunk || ship.struck || ship.abandoned || ship.prizeOf || ship.offender || isHuman(world, ship.id) || isMate(world, ship.id)) return false;
  if (bot.renegade || bot.escortOf !== undefined || bot.villageId !== undefined || bot.beat || boardingOf(world, ship.id) || landingOf(world, ship.id)) return false;
  return ship.hull >= p.hullPoints * MISSIONS.minHullShare && !inJob(world, ship.id) && !captainNear(world, ship, MISSIONS.clearOfCaptainM);
}

/** The watch before a port: two warships of one flag that is not the port's (small ones first: a sloop must have a chance). */
export function watchFor(world: World, port: Pick<Port, 'owner'>): ShipState[] {
  const free = world.ships.filter((s) => sendable(world, s) && s.nation !== port.owner && s.team !== 0).sort((a, b) => (SHIP_CLASSES[a.shipClass]?.hullPoints ?? 0) - (SHIP_CLASSES[b.shipClass]?.hullPoints ?? 0) || a.id - b.id);
  for (const first of free) {
    const pair = free.filter((s) => s.nation === first.nation).slice(0, MISSIONS.blockade.ships);
    if (pair.length === MISSIONS.blockade.ships) return pair;
  }
  return [];
}

/** Captains worth taking alive: for a port of a nation the outlaws, for a haven the officers of the nations. No merchants. */
export function wantedAlive(world: World, port: Pick<Port, 'haven'>): ShipState[] {
  return world.ships
    .filter((s) => !s.sunk && !s.struck && !s.abandoned && !s.prizeOf && !isHuman(world, s.id) && !!SHIP_CLASSES[s.shipClass] && !SHIP_CLASSES[s.shipClass]!.trader && !inJob(world, s.id))
    .filter((s) => (port.haven ? !isOutlaw(world, s) && s.nation !== 'netherlands' : isOutlaw(world, s)))
    .sort((a, b) => a.id - b.id);
}

/** Villages a port cares for: its own flag, and the locals round it (a haven: the pirates' villages); none that a living captain holds. */
export function villagesInNeed(world: World, port: Port): Village[] {
  const r = MISSIONS.relief;
  return (world.villages ?? []).filter((v) => {
    if (v.captain !== undefined || v.men < r.minMen || (world.landings ?? []).some((l) => l.villageId === v.id)) return false;
    if (port.haven ? v.owner !== 'pirates' : v.owner !== port.owner && v.owner !== 'locals') return false;
    const d = Math.hypot(v.pierX - port.x, v.pierY - port.y);
    return d >= r.minWayM && d <= r.maxWayM;
  });
}

/** Who raids it: the smallest warship with men enough for it (a sloop must have a chance against her), else the one with the most men; pirates raid the villages of nations and locals, warships those of pirates. */
export function raiderFor(world: World, v: Village): ShipState | undefined {
  const hull = (s: ShipState): number => SHIP_CLASSES[s.shipClass]?.hullPoints ?? 0;
  const list = world.ships.filter((s) => sendable(world, s) && s.team !== 0 && (v.owner === 'pirates' ? s.nation !== 'pirates' : s.nation === 'pirates'));
  const enough = list.filter((s) => menToLand(s) >= v.men * MISSIONS.relief.menFactor).sort((a, b) => hull(a) - hull(b) || a.id - b.id);
  return enough[0] ?? list.sort((a, b) => menToLand(b) - menToLand(a) || a.id - b.id)[0];
}

export interface MissionOffer {
  kind: ContractKind;
  toPort: number;
  toName: string;
  pay: number;
  limitMin?: number;
  toVillage?: number;
  targetId?: number;
}

/** The special job a port can offer now, from this draw (0..): the drawn kind, else the next one there is work for. */
export function missionOffer(world: World, index: number, ports: readonly Port[], draw: number, nameOf: (s: ShipState) => string): MissionOffer | null {
  const from = ports[index];
  if (!from?.owner) return null;
  const at = Math.floor(draw / 7);
  for (let k = 0; k < MISSION_KINDS.length; k++) {
    const kind = MISSION_KINDS[(draw + k) % MISSION_KINDS.length]!;
    if (kind === 'blockade') {
      const b = MISSIONS.blockade;
      const goals = ports.map((p, i) => ({ p, i, d: Math.hypot(p.x - from.x, p.y - from.y) })).filter(({ p, i, d }) => i !== index && !p.path && !!p.haven === !!from.haven && d >= b.minWayM && watchFor(world, p).length > 0);
      const to = goals[at % Math.max(1, goals.length)];
      if (to) return { kind, toPort: to.i, toName: to.p.name, pay: b.base + (to.d / 100) * b.per100M, limitMin: minutes(to.d, b.minutesFactor) };
    } else if (kind === 'alive') {
      const list = wantedAlive(world, from);
      const s = list[at % Math.max(1, list.length)];
      if (s) return { kind, toPort: -1, toName: nameOf(s), pay: MISSIONS.alive.base + (SHIP_CLASSES[s.shipClass]?.valueGold ?? 1000) * MISSIONS.alive.valueShare, targetId: s.id };
    } else {
      const r = MISSIONS.relief;
      const list = villagesInNeed(world, from).filter((v) => raiderFor(world, v) !== undefined);
      const v = list[at % Math.max(1, list.length)];
      const d = v ? Math.hypot(v.pierX - from.x, v.pierY - from.y) : 0;
      if (v) return { kind, toPort: -1, toName: v.name, pay: r.base + (d / 100) * r.per100M, toVillage: v.id, limitMin: minutes(d, 1.25) + r.prepareMinutes };
    }
  }
  return null;
}

/** A round of points in open water about a place: the beat a ship sails while she watches it. */
function beatRound(world: World, at: { x: number; y: number }, ship: ShipState, minM: number, maxM: number): { x: number; y: number }[] {
  const p = SHIP_CLASSES[ship.shipClass]!;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const q = openWaterSpot(world, ISLANDS, at, minM, maxM, p, []);
    if (q) out.push(q);
  }
  // To and fro along the open side: in the order of their bearings, begun after the widest gap (that is where the land is).
  const bearing = (q: { x: number; y: number }): number => Math.atan2(q.y - at.y, q.x - at.x);
  out.sort((a, b) => bearing(a) - bearing(b));
  let widest = 0;
  let from = 0;
  out.forEach((q, i) => {
    const next = i + 1 < out.length ? bearing(out[i + 1]!) : bearing(out[0]!) + 2 * Math.PI;
    if (next - bearing(q) > widest) {
      widest = next - bearing(q);
      from = i + 1;
    }
  });
  return [...out.slice(from), ...out.slice(0, from)];
}

/** The next point of a beat: to the end of it and back again. */
export function nextOnBeat(beat: NonNullable<BotState['beat']>): { x: number; y: number } {
  const n = beat.points.length;
  const round = Math.max(1, 2 * n - 2);
  beat.i = (beat.i + 1) % round;
  return beat.points[beat.i < n ? beat.i : round - beat.i]!;
}

/** Send her there: placed at a point of her beat, her old business forgotten. False when there is no open water. */
export function send(world: World, ship: ShipState, at: { x: number; y: number }, minM: number, maxM: number, turn: number): boolean {
  const bot = world.bots.find((b) => b.shipId === ship.id);
  const beat = beatRound(world, at, ship, minM, maxM);
  if (!bot || beat.length < 2) return false;
  const first = beat[Math.floor((turn * beat.length) / 2) % beat.length]!;
  resetAt(world, ship, first, Math.atan2(at.y - first.y, at.x - first.x) + Math.PI / 2);
  bot.beat = { points: beat, i: beat.indexOf(first) };
  return true;
}

/** A ship is put at a place, her old business forgotten; nobody has seen her there. */
export function resetAt(world: World, ship: ShipState, at: { x: number; y: number }, headingRad: number): void {
  const bot = world.bots.find((b) => b.shipId === ship.id)!;
  const gold = ship.gold;
  applyCommand(world, { type: 'placeShip', shipId: ship.id, x: at.x, y: at.y, headingRad });
  if (gold !== undefined) ship.gold = gold;
  delete ship.falseFlag; // she shows whose watch it is
  bot.enemyId = -1;
  bot.mode = 'trade';
  for (const k of ['route', 'tradeTo', 'plan', 'planIndex', 'collectId', 'postId', 'hitBy', 'foes'] as const) delete bot[k];
  for (const s of world.sight ?? []) s.contacts = s.contacts.filter((c) => c.id !== ship.id); // nobody has seen her there yet
}

/** The job is taken: its ships put to sea (or, when a rival has the same job, they are there already). False: it cannot be done now. */
export function startMission(world: World, c: Contract, ports: readonly Port[]): boolean {
  if (c.kind === 'alive') return true;
  const twin = (world.contracts ?? []).find((x) => x !== c && x.kind === c.kind && x.toPort === c.toPort && x.toVillage === c.toVillage && x.guards);
  if (twin?.guards) {
    c.guards = [...twin.guards];
    if (twin.raidTick !== undefined) c.raidTick = twin.raidTick;
    return true;
  }
  if (c.kind === 'blockade') {
    const port = ports[c.toPort];
    const watch = port ? watchFor(world, port) : [];
    if (!port || watch.length === 0 || captainNear(world, port, MISSIONS.clearOfCaptainM)) return false;
    c.guards = watch.filter((s, i) => send(world, s, port, MISSIONS.blockade.ringMinM, MISSIONS.blockade.ringMaxM, i)).map((s) => s.id);
    return c.guards.length > 0;
  }
  const v = world.villages?.find((x) => x.id === c.toVillage);
  const raider = v && raiderFor(world, v);
  const pier = v && { x: v.pierX, y: v.pierY };
  if (!v || !raider || !pier || captainNear(world, pier, MISSIONS.clearOfCaptainM)) return false;
  if (!send(world, raider, pier, MISSIONS.relief.ringMinM, MISSIONS.relief.ringMaxM, 0)) return false;
  c.guards = [raider.id];
  c.raidTick = c.deadlineTick ?? world.tick; // the hour of the storm; the job itself has no other clock
  delete c.deadlineTick;
  return true;
}

/** Is this ship one that the captain's job has set against him? Then she is an enemy, whatever the flags say. */
export function setAgainst(world: World, shipId: number, captainId: number): boolean {
  return (world.contracts ?? []).some((c) => c.shipId === captainId && !!c.guards?.includes(shipId));
}

export type MissionProgress = 'going' | 'done' | 'gone' | 'fallen' | 'held';

const beaten = (s: ShipState | undefined): boolean => !s || s.sunk || !!s.struck || !!s.prizeOf || !!s.abandoned;

/** Where the job stands after this step. */
export function missionProgress(world: World, c: Contract, me: ShipState): MissionProgress {
  if (c.kind === 'alive') {
    if (world.events.some((e) => e.type === 'captured' && e.shipId === c.targetId && e.byShipId === me.id)) return 'done';
    const t = world.ships.find((s) => s.id === c.targetId);
    return !t || t.sunk || (t.prizeOf && t.prizeOf.captorId !== me.id) || world.events.some((e) => e.type === 'captured' && e.shipId === c.targetId) ? 'gone' : 'going';
  }
  const v = world.villages?.find((x) => x.id === c.toVillage);
  const raiderId = c.guards?.[0];
  const raider = world.ships.find((s) => s.id === raiderId);
  const bot = world.bots.find((b) => b.shipId === raiderId);
  if (!v || raiderId === undefined) return 'gone';
  if (Math.hypot(me.x - v.pierX, me.y - v.pierY) <= MISSIONS.relief.thereM) c.there = true;
  const won = (): MissionProgress => (c.there ? 'done' : 'held');
  for (const e of world.events) {
    if (e.type === 'villageStormed' && e.villageId === v.id) return e.won ? 'fallen' : won();
    if (e.type === 'sunk' && e.shipId === raiderId) return doerOf(world, e.byShipId) === me.id ? 'done' : won();
    if (e.type === 'captured' && e.shipId === raiderId) return doerOf(world, e.byShipId) === me.id ? 'done' : won();
  }
  if (raider && !beaten(raider) && v.owner === sideKey(world, raider)) return 'fallen';
  if (beaten(raider)) return won();
  if (world.tick < (c.raidTick ?? 0) || !bot || !raider) return 'going';
  if (bot.beat) {
    // the hour has come: he makes for the pier (and will not think better of it)
    delete bot.beat;
    delete bot.route;
    bot.villageId = v.id;
    bot.raidTick = world.tick;
    bot.sworn = true;
    bot.enemyId = -1;
    bot.mode = 'trade';
    bot.tradeTo = { x: v.pierX, y: v.pierY };
    if (!world.events.some((e) => e.type === 'reliefHour' && e.villageId === v.id)) world.events.push({ type: 'reliefHour', villageId: v.id, byShipId: raider.id });
    return 'going';
  }
  if (landingOf(world, raider.id)) return 'going';
  const late = world.tick > (c.raidTick ?? 0) + MISSIONS.relief.stormWithinMinutes * STEPS_PER_MINUTE;
  if (late) delete bot.villageId; // wind, land or your guns kept him off
  return bot.villageId === undefined ? won() : 'going';
}

/** Ships whose job is over go back to their own life; a watch ship that was lost counts no more. */
export function stepMissions(world: World): void {
  for (const c of world.contracts ?? []) {
    if (c.kind !== 'blockade' || !c.guards) continue;
    const lost = new Set(world.events.flatMap((e) => (e.type === 'sunk' || e.type === 'captured' ? [e.shipId] : [])));
    if (c.guards.some((id) => lost.has(id))) c.guards = c.guards.filter((id) => !lost.has(id));
  }
  const busy = new Set((world.contracts ?? []).flatMap((c) => c.guards ?? []));
  for (const bot of world.bots) release(bot, busy);
}

function release(bot: BotState, busy: ReadonlySet<number>): void {
  if (busy.has(bot.shipId)) return;
  if (bot.beat) {
    delete bot.beat;
    delete bot.tradeTo;
    delete bot.route;
  }
  if (bot.sworn && bot.villageId === undefined) delete bot.sworn;
}

/** LAN-4 and MIS-1: the captain who came to relieve this village: its elder gives him the command while the job lasts. */
export function relieverOf(world: World, v: Village): number | undefined {
  return world.contracts?.find((c) => c.kind === 'relief' && c.toVillage === v.id && world.ships.some((s) => s.id === c.shipId && !s.sunk))?.shipId;
}
