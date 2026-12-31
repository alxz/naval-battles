// LS-6 (D110, D20): the quest board of a port. Three offers a port, new ones every 10 game minutes, drawn from the slot number (no state of
// their own: the same slot gives the same offers). A contract is a carry job from the port you lie in to another port of the same owner:
// valuables, a spy, or a VIP (14 minutes). Pay comes from the treasury of the port that gave the job, when you land the load; a poor port
// offers less. One contract a ship. Pure sim: no Phaser, seeded (the slot, the port), no Math.random.
import { STEPS_PER_MINUTE, STEPS_PER_SECOND, worldSeconds } from './time';
import { lightNow } from './daylight';
import { SHIP_CLASSES } from './data';
import { inKrakenWater, startCurse, summonKraken } from './legends';
import { MISSIONS, isMission, missionOffer, missionProgress, startMission, stepMissions } from './missions';
import { endGuard, payerPurse, startGuard, stepGuard, stepWarrant } from './governorJobs';
import type { GovernorJob } from './governorJobs';
import { isOutlaw } from './payouts';
import { giveMap } from './treasure';
import { isOffenderOf, safePortIndex } from './law';
import { VILLAGES } from './villages';
import { purseAt } from './economy';
import { isEasy } from './easy';
import { STANDING, addStanding, brokeWord, dropPrice, houseKey, jobBonus, keptWord, noWork, standingKey } from './standing';
import { addGold, goldOf } from './purse';
import { PORTS } from './port';
import type { Port } from './port';
import type { Contract, ContractKind, ContractOffer, PortMoney, ShipState, World } from './types';

// LAN-1 (your wish 23 Dec): several captains may take the same job (the same port, kind and goal). It is a race: the first one to do it is paid,
// for the others the job is over. The port holds back the pay once, however many are after it.
export const OFFERS_PER_PORT = 3;
export const SLOT_SECONDS = 720; // QB-1: new offers every game day (12 minutes, the length of a day, D42)
/** QB-1: a job that was done is off the board for this many slots, then it may come back with another pay. */
export const COOLDOWN_SLOTS = 3;
/** A VIP gives you the way at this mean speed (m/s, upwind legs included) plus a quarter, at least 10 minutes. */
export const VIP_MEAN_MPS = 5;
export function vipMinutes(from: Port, to: Port): number {
  return Math.max(10, Math.ceil((Math.hypot(from.x - to.x, from.y - to.y) / VIP_MEAN_MPS) * 1.25 / 60));
}
/** Gold a hundred metres of the way is worth, by kind. */
export const RATE_PER_100M: Record<ContractKind, number> = { valuables: 9, spy: 11, vip: 14, agent: 16, scout: 13, hunt: 0, epicMap: 0, epicBeak: 0, blockade: 0, alive: 0, relief: 0, warrant: 0, guard: 0 };
/** QB-3: a hunt pays this share of the hunted ship's value. QB-4: epics need this many jobs done; pay range; time to do them (minutes). */
export const HUNT_VALUE_SHARE = 0.15;
export const EPIC_AFTER_JOBS = 3; // JOB-1 (your answer 22 Dec): it was 5
export const EPIC_PAY: Record<'epicMap' | 'epicBeak', [number, number]> = { epicMap: [2200, 3000], epicBeak: [1800, 2600] };
export const EPIC_MINUTES: Record<'epicMap' | 'epicBeak', number> = { epicMap: 45, epicBeak: 60 };
/** QB-2: an agent counts only inside this circle round the centre of the foreign port (the anchorage), and a night job only below this light. */
export const AGENT_CENTRE_M = 70;
export const NIGHT_JOB_LIGHT = 0.45;
/** QB-2: a night job pays this much more. */
export const NIGHT_PAY_FACTOR = 1.25;
/** QB-2: a scout meets the pirates at a village pier, slower than this (m/s). */
export const SCOUT_MAX_SPEED_MPS = 3;
export const MIN_PAY = 80;
/** MIS-1: the number of the special job on the board (after the three common ones and the great one). */
export const MISSION_SLOT = OFFERS_PER_PORT + 1;
/** A port offers a job only if its treasury covers this many times the pay. */
export const TREASURY_COVER = 1.2;

/** QB-1: the key of a job (the same port, kind and goal are "the same job"). */
export function jobKey(from: number, kind: ContractKind, to: number): string {
  return `${from}:${kind}:${to}`;
}

/** LAN-1: which job this is. */
function keyOf(c: Contract): string {
  return jobKey(c.fromPort, c.kind, goalKeyOf(c));
}

/** LAN-1: the gold a port holds back for a job: the highest pay it has promised to a captain who is after it. */
function potOf(world: World, key: string): number {
  return Math.max(0, ...(world.contracts ?? []).filter((c) => c.escrow && keyOf(c) === key).map((c) => c.pay));
}

/** LAN-1: the other captains who are after the same job (for the board: who races you). */
export function rivalsFor(world: World, fromPort: number, offer: Pick<Contract, 'kind' | 'toPort' | 'toVillage' | 'targetId'>, shipId: number): number[] {
  const key = jobKey(fromPort, offer.kind, goalKeyOf(offer));
  return (world.contracts ?? []).filter((c) => c.shipId !== shipId && keyOf(c) === key).map((c) => c.shipId);
}

/** QB-1: the jobs a ship has done so far. */
export function jobsDone(world: World, shipId: number): number {
  return world.jobBook?.done[shipId] ?? 0;
}

const KINDS: readonly ContractKind[] = ['valuables', 'spy', 'vip', 'agent', 'scout', 'hunt'];
const CARRY: readonly ContractKind[] = ['valuables', 'spy', 'vip'];
/** QB-2: village goals share the number space of ports in the job key. */
const VILLAGE_KEY = 1000;

export function hash(a: number, b: number): number {
  let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

export function slotOf(world: World): number {
  return Math.floor(worldSeconds(world) / SLOT_SECONDS);
}

/** The gold of a job between two ports. */
export function payFor(kind: ContractKind, from: Port, to: Port): number {
  const metres = Math.hypot(from.x - to.x, from.y - to.y);
  return Math.max(MIN_PAY, Math.round((metres / 100) * RATE_PER_100M[kind] / 10) * 10);
}

/** The offers of port `index` in the current slot. Ports with no work of a kind (no sister port, no foreign port, no pirate village) skip it; too poor, offer fewer. */
export function offersAt(world: World, index: number, ports: readonly Port[] = PORTS, viewerJobs = 0, hero = false): ContractOffer[] {
  const from = ports[index];
  if (!from) return [];
  const sisters = ports.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== index && p.owner === from.owner && !!p.haven === !!from.haven);
  // QB-2: abroad: the ports of another nation (not a haven); a pirate village for the ports that are no haven
  const foreign = from.haven || !from.owner ? [] : ports.map((p, i) => ({ p, i })).filter(({ p }) => !p.haven && !!p.owner && p.owner !== from.owner);
  const villages = from.haven || !from.owner ? [] : (world.villages ?? []).filter((v) => v.owner === 'pirates');
  // QB-3: a hunt: the outlaw ships afloat now (not prizes under a crew); the port names one of them
  const outlaws = from.haven || !from.owner ? [] : world.ships.filter((s) => !s.sunk && !s.abandoned && !s.prizeOf && isOutlaw(world, s) && !!SHIP_CLASSES[s.shipClass]).sort((a, b) => a.id - b.id);
  const slot = slotOf(world);
  const money = purseAt(world, index);
  const poorFor = (key: string, pay: number): boolean => !!money && money.treasury + potOf(world, key) < pay * TREASURY_COVER;
  const out: ContractOffer[] = [];
  const seen = new Set<string>();
  for (let k = 0; k < OFFERS_PER_PORT; k++) {
    const h = hash(index * 131 + k, slot);
    let kind = KINDS[h % KINDS.length]!;
    // a kind with nobody to go to (no foreign port, no pirate village, no outlaw afloat) is a carry job instead
    const open = (k: ContractKind): boolean => (k === 'agent' ? foreign.length > 0 : k === 'scout' ? villages.length > 0 : k === 'hunt' ? outlaws.length > 0 : sisters.length > 0);
    if (!open(kind)) kind = CARRY[(h >>> 3) % CARRY.length]!;
    if (!open(kind)) continue;
    let toPort = -1;
    let toVillage: number | undefined;
    let toName = '';
    let metres = 0;
    let nightOnly = false;
    let targetId: number | undefined;
    let huntPay = 0;
    if (kind === 'hunt') {
      const s = outlaws[Math.floor(h / 7) % Math.max(1, outlaws.length)];
      if (!s) continue;
      targetId = s.id;
      toName = huntName(s);
      huntPay = Math.round(((SHIP_CLASSES[s.shipClass]?.valueGold ?? 1000) * HUNT_VALUE_SHARE) / 10) * 10;
      metres = 0;
    } else if (kind === 'scout') {
      const v = villages[Math.floor(h / 7) % Math.max(1, villages.length)];
      if (!v) continue;
      toVillage = v.id;
      toName = v.name;
      metres = Math.hypot(from.x - v.pierX, from.y - v.pierY);
    } else {
      const list = kind === 'agent' ? foreign : sisters;
      const to = list[Math.floor(h / 7) % Math.max(1, list.length)];
      if (!to) continue;
      toPort = to.i;
      toName = to.p.name;
      metres = Math.hypot(from.x - to.p.x, from.y - to.p.y);
      nightOnly = kind === 'agent' && (h >>> 5) % 10 < 4;
    }
    const goalKey = targetId !== undefined ? 2 * VILLAGE_KEY + targetId : toVillage !== undefined ? VILLAGE_KEY + toVillage : toPort;
    if (seen.has(`${kind}:${goalKey}`)) continue; // no two the same
    seen.add(`${kind}:${goalKey}`);
    const taken = world.jobBook?.taken[jobKey(index, kind, goalKey)];
    if (taken !== undefined && slot - taken < COOLDOWN_SLOTS) continue; // QB-1: done lately: off the board for a while
    // QB-1: the conditions change from day to day: the pay is 85..125 % of the road's worth
    const base = kind === 'hunt' ? Math.max(MIN_PAY, huntPay) : Math.max(MIN_PAY, Math.round(((metres / 100) * RATE_PER_100M[kind]) / 10) * 10) * (nightOnly ? NIGHT_PAY_FACTOR : 1);
    const pay = Math.max(MIN_PAY, Math.round((base * (0.85 + ((h >>> 9) % 41) / 100)) / 10) * 10);
    if (poorFor(jobKey(index, kind, goalKey), pay)) continue; // a poor port offers less
    out.push({ index: k, kind, toPort, toName, pay, ...(toVillage !== undefined ? { toVillage } : {}), ...(targetId !== undefined ? { targetId } : {}), ...(nightOnly ? { nightOnly } : {}), ...(kind === 'vip' ? { limitMin: vipMinutes(from, ports[toPort]!) } : {}) });
  }
  // QB-4: after EPIC_AFTER_JOBS done jobs a port may call you for a great one (a fourth offer, drawn from the slot); REP-1: its hero every day
  if ((hero || (viewerJobs >= EPIC_AFTER_JOBS && hash(index * 977 + 5, slot) % 3 === 0)) && !from.haven) {
    const h = hash(index * 31 + 9, slot);
    const village = villages.length > 0 && h % 2 === 0 ? villages[Math.floor(h / 5) % villages.length]! : undefined;
    const kind: 'epicMap' | 'epicBeak' = village ? 'epicMap' : 'epicBeak';
    const [lo, hi] = EPIC_PAY[kind];
    const pay = Math.round((lo + ((h >>> 8) % (hi - lo + 1))) / 50) * 50;
    const key = jobKey(index, kind, village ? VILLAGE_KEY + village.id : -1);
    const taken = world.jobBook?.taken[key];
    if (!(taken !== undefined && slot - taken < COOLDOWN_SLOTS) && !poorFor(key, pay)) {
      out.push({ index: OFFERS_PER_PORT, kind, toPort: -1, toName: village ? village.name : 'THE KRAKEN', pay, limitMin: EPIC_MINUTES[kind], ...(village ? { toVillage: village.id } : {}) });
    }
  }
  // MIS-1: in some of the slots a port has a special job
  if (hash(index * 553 + 3, slot) % 100 < MISSIONS.offerShare * 100) {
    const o = missionOffer(world, index, ports, hash(index * 71 + 13, slot) % 100003, huntName);
    if (o) {
      const pay = Math.round(o.pay / 10) * 10;
      const key = jobKey(index, o.kind, goalKeyOf(o));
      const taken = world.jobBook?.taken[key];
      if (!(taken !== undefined && slot - taken < COOLDOWN_SLOTS) && !poorFor(key, pay)) out.push({ index: MISSION_SLOT, ...o, pay });
    }
  }
  return out;
}

/** AU2-1a: is the ship this job is about on his own side? He may not be paid for his friends: they are in his team already. */
export function ownTarget(world: World, viewer: ShipState, offer: Pick<Contract, 'targetId'>): boolean {
  if (offer.targetId === undefined) return false;
  return world.ships.find((s) => s.id === offer.targetId)?.team === viewer.team;
}

/** AU2-1a: the board of port `index` as this captain reads it: how many jobs he has done, what his name is worth, and no ship of his own side to hunt or to take. */
export function offersFor(world: World, viewer: ShipState, index: number, ports: readonly Port[] = PORTS): ContractOffer[] {
  if (world.told) return world.told.ports[index]?.offers ?? []; // NET-1: a LAN page does not hold the ships the jobs are about
  const hero = standingKey(viewer, portSide(ports[index])) === 'hero';
  return offersAt(world, index, ports, jobsDone(world, viewer.id), hero).filter((o) => !ownTarget(world, viewer, o));
}

/** QB-3: the name of a hunted ship: her class and number, and what she is. */
export function huntName(s: ShipState): string {
  return `${(SHIP_CLASSES[s.shipClass]?.name ?? s.shipClass).toString().toUpperCase()} ${s.name?.toUpperCase() ?? `NO. ${s.id}`}`;
}

export function contractOf(world: World, shipId: number): Contract | undefined {
  return world.contracts?.find((c) => c.shipId === shipId);
}

/** Take offer `offerIndex` of the port you lie in. Returns the reason it was refused, or null. */
export function acceptContract(world: World, ship: ShipState, offerIndex: number, ports: readonly Port[] = PORTS): string | null {
  if (ship.sunk) return 'sunk';
  if (contractOf(world, ship.id)) return 'busy';
  const at = safePortIndex(ship.x, ship.y, ports);
  if (at < 0) return 'not in port';
  if (isOffenderOf(ship, at)) return 'offender';
  const side = portSide(ports[at]);
  const why = noWork(world, ship, side, houseKey(at));
  if (why) return why; // REP-1
  const offer = offersFor(world, ship, at, ports).find((o) => o.index === offerIndex);
  if (!offer) return 'gone';
  const purse = purseAt(world, at);
  const more = Math.max(0, offer.pay - potOf(world, jobKey(at, offer.kind, goalKeyOf(offer)))); // LAN-1: what is held back for a rival serves for both
  if (purse && purse.treasury < more) return 'poor'; // QB-1: the pay is held back, the port must have it
  const prey = offer.targetId !== undefined ? world.ships.find((s) => s.id === offer.targetId) : undefined;
  const c: Contract = { shipId: ship.id, kind: offer.kind, fromPort: at, toPort: offer.toPort, pay: offer.pay, acceptedTick: world.tick, toName: offer.toName, ...(offer.toVillage !== undefined ? { toVillage: offer.toVillage } : {}), ...(offer.targetId !== undefined ? { targetId: offer.targetId } : {}), ...(prey ? { tipX: Math.round(prey.x), tipY: Math.round(prey.y) } : {}), ...(offer.kind === 'epicMap' || offer.kind === 'epicBeak' ? { stage: 'fetch' as const } : {}), ...(offer.nightOnly ? { nightOnly: true } : {}), ...(purse ? { escrow: true } : {}), ...(offer.limitMin ? { deadlineTick: world.tick + offer.limitMin * STEPS_PER_MINUTE } : {}) };
  if (isMission(c.kind) && !startMission(world, c, ports)) return 'gone'; // MIS-1: its ships put to sea
  if (purse) purse.treasury -= more; // ... (escrow)
  (world.contracts ??= []).push(c);
  sealed(world, ship, c, side);
  world.events.push({ type: 'contractAccepted', shipId: ship.id, kind: c.kind, fromPort: c.fromPort, toPort: c.toPort, pay: c.pay, toName: c.toName, ...(c.nightOnly ? { nightOnly: true } : {}) });
  return null;
}

/** CR-3b: a job from a governor's house. The pay is held back from the Crown or the guild; the day's work of that house is given. */
export function acceptGovernorJob(world: World, ship: ShipState, at: number, job: GovernorJob, ports: readonly Port[] = PORTS): boolean {
  const target = world.ships.find((s) => s.id === job.targetId);
  const purse = payerPurse(world, job.host);
  if (contractOf(world, ship.id) || (purse && purse.treasury < job.pay)) return false;
  const c: Contract = {
    shipId: ship.id, kind: job.kind, fromPort: at, toPort: job.toPort, pay: job.pay, acceptedTick: world.tick, toName: job.toName, payer: job.host, escrow: true,
    ...(job.targetId !== undefined ? { targetId: job.targetId } : {}), ...(target ? { tipX: target.x, tipY: target.y } : {}), ...(job.wardId !== undefined ? { wardId: job.wardId } : {}),
  };
  if (c.kind === 'guard' && !startGuard(world, c, job.raiders ?? 1, ports)) return false;
  if (purse) purse.treasury -= job.pay;
  (world.contracts ??= []).push(c);
  sealed(world, ship, c, job.host);
  (world.jobBook ??= { done: {}, taken: {} }).taken[`${job.host}:${at}`] = slotOf(world);
  world.events.push({ type: 'contractAccepted', shipId: ship.id, kind: c.kind, fromPort: at, toPort: c.toPort, pay: c.pay, toName: c.toName });
  return true;
}

/** Who holds back and pays the gold of this job. */
const purseOf = (world: World, c: Contract): PortMoney | undefined => (c.payer ? payerPurse(world, c.payer) : purseAt(world, c.fromPort));

/** REP-1: whose port this is, for a captain's name: a nation, or the Brotherhood in its haven. */
export const portSide = (port: Pick<Port, 'owner' | 'haven'> | undefined): string | undefined => (port?.haven ? 'pirates' : port?.owner);
const sideOf = (c: Contract, ports: readonly Port[]): string | undefined => c.payer ?? portSide(ports[c.fromPort]);
const houseOfJob = (c: Contract): string => houseKey(c.fromPort, c.payer);

/** REP-1: the job is taken: a hero is promised more; the Brotherhood does not like who hunts a brother. */
function sealed(world: World, ship: ShipState, c: Contract, side: string | undefined): void {
  const bonus = jobBonus(ship, side, c.pay);
  if (bonus > 0) c.bonus = bonus;
  const prey = c.targetId === undefined || side === 'pirates' ? undefined : world.ships.find((s) => s.id === c.targetId);
  if (prey?.nation !== 'pirates') return;
  c.huntCost = true;
  addStanding(world, ship, 'pirates', STANDING.deeds.hunt, 'hunt');
}

/** REP-1: jobs whose load is worth gold itself. */
const COSTLY: readonly ContractKind[] = ['valuables', 'blockade'];
export const isCostly = (kind: ContractKind): boolean => COSTLY.includes(kind);

export interface DropCost {
  side: string | undefined;
  /** In the first minute nobody minds. */
  free: boolean;
  /** What his name loses with that side. */
  by: number;
  cheat: boolean;
  /** The load must be paid for (0: none, or it is handed back where it came from). */
  gold: number;
  /** ... and he has not the gold: it is theft. */
  theft: boolean;
}

/** REP-1: what it costs to give up his job now. The words of the screen and the rule both come from here. */
export function dropCost(world: World, ship: ShipState, c: Contract, ports: readonly Port[] = PORTS): DropCost {
  const side = sideOf(c, ports);
  if (isEasy(world, ship.id) || world.tick - c.acceptedTick <= STANDING.graceSeconds * STEPS_PER_SECOND) return { side, free: true, by: 0, cheat: false, gold: 0, theft: false };
  const worth = isCostly(c.kind) && safePortIndex(ship.x, ship.y, ports) !== c.fromPort ? Math.round(c.pay * STANDING.cargoShare) : 0;
  const theft = worth > 0 && goldOf(world, ship) < worth;
  return { side, free: false, ...dropPrice(ship, side, theft), gold: worth, theft };
}

export function abandonContract(world: World, shipId: number, ports: readonly Port[] = PORTS): void {
  const c = contractOf(world, shipId);
  if (!c) return;
  const ship = world.ships.find((s) => s.id === shipId);
  if (ship && !ship.sunk) {
    const cost = dropCost(world, ship, c, ports);
    if (cost.gold > 0 && !cost.theft) {
      ship.gold = goldOf(world, ship) - cost.gold;
      const purse = purseOf(world, c);
      if (purse) purse.treasury += cost.gold;
    }
    if (!cost.free) brokeWord(world, ship, cost.side, houseOfJob(c), cost.theft);
    else if (c.huntCost) addStanding(world, ship, 'pirates', -STANDING.deeds.hunt, 'huntOff');
  }
  drop(world, c);
  world.events.push({ type: 'contractFailed', shipId, kind: c.kind, reason: 'abandoned' });
}

/** Takes a job off the list. QB-1: the held-back pay goes back to the port, less what it still holds for a rival (LAN-1) and less `paid`. */
function drop(world: World, c: Contract, paid = 0): void {
  const key = keyOf(c);
  const before = potOf(world, key);
  world.contracts = (world.contracts ?? []).filter((x) => x !== c);
  if (c.kind === 'guard') endGuard(world, c);
  const purse = purseOf(world, c);
  if (purse && c.escrow) purse.treasury += before - potOf(world, key) - paid;
}

/**
 * LAN-1: whose deed was it that this ship is beaten: her captor (a prize taken, sent home or scuttled) or the one who sank her in this step.
 */
function beatenBy(world: World, target: ShipState): number | undefined {
  for (const e of world.events) if (e.type === 'prizeChoice' && e.shipId === target.id && e.choice !== 'release') return e.byShipId;
  if (!target.sunk) return target.prizeOf?.captorId;
  for (const e of world.events) if (e.type === 'sunk' && e.shipId === target.id) return e.byShipId;
  return undefined;
}

/** Every step: land the load (pay), lose it with the ship, lose a VIP who waited too long; QB-3 / QB-4: hunts and epics. */
export function stepContracts(world: World, ports: readonly Port[] = PORTS): void {
  const list = world.contracts;
  stepMissions(world);
  if (!list || list.length === 0) return;
  const fail = (c: Contract, reason: 'lost' | 'late' | 'gone' | 'taken' | 'fallen' | 'held', byShipId?: number): void => {
    drop(world, c);
    const left = c.kind === 'guard' && reason === 'held' ? world.ships.find((s) => s.id === c.shipId) : undefined;
    if (left) brokeWord(world, left, sideOf(c, ports), houseOfJob(c), false); // REP-1: he left the merchant alone
    world.events.push({ type: 'contractFailed', shipId: c.shipId, kind: c.kind, reason, ...(byShipId !== undefined ? { byShipId } : {}) });
  };
  const done: Contract[] = [];
  for (const c of [...list]) {
    const ship = world.ships.find((s) => s.id === c.shipId);
    if (!ship || ship.sunk) fail(c, 'lost');
    else if (c.deadlineTick !== undefined && world.tick > c.deadlineTick) fail(c, 'late');
    else {
      const state = progress(world, c, ship, ports);
      if (state === 'gone' || state === 'fallen' || state === 'held') fail(c, state);
      else if (state === 'done') done.push(c);
    }
  }
  while (done.length > 0) {
    // LAN-1: one winner for each job. In a hunt it is the captain who beat her himself; if a friend did it, or two land in the same step,
    // the one who took the job first.
    const key = keyOf(done[0]!);
    const same = done.filter((c) => keyOf(c) === key);
    const target = same[0]!.targetId !== undefined ? world.ships.find((s) => s.id === same[0]!.targetId) : undefined;
    const deed = target ? beatenBy(world, target) : undefined;
    const winner = same.find((c) => c.shipId === deed) ?? same[0]!;
    pay(world, winner, ports);
    for (const c of [...(world.contracts ?? [])]) if (keyOf(c) === key) fail(c, 'taken', winner.shipId);
    for (const c of same) done.splice(done.indexOf(c), 1);
  }
}

/** The job is done: the pay, the captain's book, and the job is off the board for a while. */
function pay(world: World, c: Contract, ports: readonly Port[]): void {
  const ship = world.ships.find((s) => s.id === c.shipId)!;
  // QB-1: the pay was held back when the job was taken: you get all of it (an old contract without the escrow is paid from what the port has)
  const purse = purseOf(world, c);
  const held = c.escrow ? c.pay : Math.max(0, Math.min(c.pay, purse ? purse.treasury : c.pay));
  if (purse && !c.escrow) purse.treasury -= held;
  drop(world, c, c.escrow ? held : 0);
  const more = Math.min(c.bonus ?? 0, purse ? Math.max(0, Math.floor(purse.treasury)) : (c.bonus ?? 0)); // REP-1: a hero's part, as far as the purse goes
  if (purse) purse.treasury -= more;
  const paid = held + more;
  const service = c.kind === 'relief' || c.kind === 'warrant' || c.kind === 'guard';
  keptWord(world, ship, sideOf(c, ports), service ? STANDING.deeds.service : STANDING.deeds.job, service ? 'service' : 'job');
  addGold(world, ship, paid);
  const book = (world.jobBook ??= { done: {}, taken: {} });
  book.done[c.shipId] = (book.done[c.shipId] ?? 0) + 1;
  book.taken[keyOf(c)] = slotOf(world);
  if (c.kind === 'epicMap') giveMap(world, c.shipId, 'village'); // QB-4: the pirates' own map is worth a treasure
  world.events.push({ type: 'contractDone', shipId: c.shipId, kind: c.kind, toPort: c.toPort, gold: paid, jobs: book.done[c.shipId], toName: c.toName, payPort: c.fromPort });
}

/** The goal of a job in the number space of the job key (a port, a village, a hunted ship, or -1 for the kraken). */
function goalKeyOf(c: Pick<Contract, 'targetId' | 'toVillage' | 'toPort'>): number {
  if (c.targetId !== undefined) return 2 * VILLAGE_KEY + c.targetId;
  if (c.toVillage !== undefined) return VILLAGE_KEY + c.toVillage;
  return c.toPort;
}

type Progress = 'going' | 'done' | 'gone' | 'fallen' | 'held';

/**
 * Where a job stands. A carry job (valuables, spy, VIP): in the safe water of the goal port, not as its offender. QB-2: an agent: only inside
 * the circle round the centre of the foreign port (a night job only in the dark: by day the contact waits and the ship is told once); a
 * scout: at the pier of the pirate village, slow. QB-3: a hunt: the named ship sinks (or is taken) by you or a friend; by anyone else
 * the job is gone. QB-4: an epic has two stages: fetch (the pirates' map at a village pier, which starts the hunt of the outlaws on you;
 * the kraken, called when you are far enough north, slain) and then deliver to the port that gave the job.
 */
function progress(world: World, c: Contract, ship: ShipState, ports: readonly Port[]): Progress {
  if (c.kind === 'alive' || c.kind === 'relief') return missionProgress(world, c, ship);
  if (c.kind === 'guard') return stepGuard(world, c, ship, ports); // CR-3b
  if (c.kind === 'warrant') stepWarrant(world, c);
  if (c.kind === 'hunt' || c.kind === 'warrant') {
    const target = world.ships.find((s) => s.id === c.targetId);
    if (!target) return 'gone';
    if (target.sunk || target.team === ship.team) {
      const byId = beatenBy(world, target); // AU2-1a: only the deed counts: a ship that is on his side by a change of flag is no prey any more
      const by = byId === undefined ? undefined : world.ships.find((s) => s.id === byId);
      return by && by.team === ship.team ? 'done' : 'gone';
    }
    // CR-4b3 (your log 30 Dec: the French took the pirate he hunted, sold her, she sailed on as PETIT MOUSSE, and his job and his companion were still after her)
    const captor = target.prizeOf && world.ships.find((s) => s.id === target.prizeOf!.captorId);
    if (target.prizeOf && target.prizeOf.captorId !== ship.id && captor?.team !== ship.team) return 'gone';
    return 'going';
  }
  if (c.kind === 'epicMap' || c.kind === 'epicBeak') {
    if (c.stage === 'fetch') {
      if (c.kind === 'epicMap') {
        const v = world.villages?.find((x) => x.id === c.toVillage);
        if (v && Math.hypot(v.pierX - ship.x, v.pierY - ship.y) <= VILLAGES.landRadiusM && ship.speed <= SCOUT_MAX_SPEED_MPS) {
          c.stage = 'deliver';
          startCurse(world, ship.id, 'map');
          world.events.push({ type: 'contractStage', shipId: ship.id, kind: c.kind, toName: ports[c.fromPort]?.name ?? '?' });
        }
      } else {
        const lgK = world.legends?.kraken;
        if (!lgK && c.summoned) c.summoned = false; // she dived away unslain: call her again
        if (!c.summoned && !lgK && inKrakenWater(ship) && summonKraken(world, ship)) c.summoned = true;
        if (world.events.some((e) => e.type === 'krakenSlain' && e.shipId === ship.id)) {
          c.stage = 'deliver';
          world.events.push({ type: 'contractStage', shipId: ship.id, kind: c.kind, toName: ports[c.fromPort]?.name ?? '?' });
        }
      }
      return 'going';
    }
    const at = safePortIndex(ship.x, ship.y, ports);
    return at === c.fromPort && !isOffenderOf(ship, at) ? 'done' : 'going';
  }
  return delivered(world, c, ship, ports) ? 'done' : 'going';
}

/** Has the ship reached the goal of a carry, agent or scout job (see `progress`)? */
function delivered(world: World, c: Contract, ship: ShipState, ports: readonly Port[]): boolean {
  if (c.kind === 'scout') {
    const v = world.villages?.find((x) => x.id === c.toVillage);
    if (!v) return false;
    return Math.hypot(v.pierX - ship.x, v.pierY - ship.y) <= VILLAGES.landRadiusM && ship.speed <= SCOUT_MAX_SPEED_MPS;
  }
  if (c.kind === 'agent') {
    const port = ports[c.toPort];
    if (!port || Math.hypot(port.x - ship.x, port.y - ship.y) > AGENT_CENTRE_M) {
      c.waiting = false;
      return false;
    }
    if (c.nightOnly && lightNow(world) > NIGHT_JOB_LIGHT) {
      if (!c.waiting) world.events.push({ type: 'contractWait', shipId: c.shipId });
      c.waiting = true;
      return false;
    }
    return true;
  }
  const at = safePortIndex(ship.x, ship.y, ports);
  return at === c.toPort && !isOffenderOf(ship, at);
}
