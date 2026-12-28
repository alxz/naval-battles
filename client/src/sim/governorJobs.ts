// CR-3b: the two kinds of work a governor's house has for a free captain (docs/solo-career-plan):
//   warrant  the governor names a pirate captain: sink or take him. His spies send word where he was seen, every few minutes. The Crown pays;
//            a captain who holds that nation's letter of marque gets more;
//   guard    the agent of the Dutch guild gives a merchant into his care: she sails to a port of another nation at her own pace, he stays by
//            her. Raiders lie on her way. She waits a little when he falls behind; left alone for long, she sails on without him.
// Contracts like those of the board (sim/contracts.ts: one job a ship, the pay is held back), but given in the governor's window, and only
// in a career. The ships are real ones of the sea, sent there unseen (sim/missions.ts). Drawn from the slot of the day. No Phaser, no Math.random.
import { STEPS_PER_SECOND } from './time';
import careerJson from '../data/career.json';
import { portsFor } from './bot';
import type { Faction } from './career';
import { rollCargo } from './condition';
import { releaseEscortsOf, releaseFollower, inCaravan } from './convoy';
import { DAMAGE, ISLANDS, SHIP_CLASSES } from './data';
import { ECONOMY, GUILD, crownOf, purseAt } from './economy';
import { MISSIONS, inJob, resetAt, send, sendable } from './missions';
import { isOutlaw } from './payouts';
import { planRoute } from './path';
import type { Port } from './port';
import { hash } from './contracts';
import { nextRandom } from './random';
import { openWaterSpot } from './spawn';
import { windFactor } from './trade';
import type { BotState, Contract, ContractKind, PortMoney, ShipState, World } from './types';

export type GovernorJobParams = (typeof careerJson)['jobs'];
export const JOBS: GovernorJobParams = careerJson.jobs;
export const isOrder = (kind: ContractKind): boolean => kind === 'warrant' || kind === 'guard';

/** Who pays for a job of a governor's house: a Crown, or the Dutch guild. */
export function payerPurse(world: World, payer: string): PortMoney | undefined {
  return payer === 'netherlands' ? purseAt(world, GUILD) : crownOf(world, payer);
}

export interface GovernorJob {
  kind: 'warrant' | 'guard';
  host: Faction;
  toPort: number;
  toName: string;
  pay: number;
  targetId?: number;
  wardId?: number;
  raiders?: number;
  km?: number;
}

/** The name of a pirate captain, the same for the same ship and day. */
export const pirateName = (shipId: number, slot: number): string => JOBS.names[hash(shipId * 17 + 5, slot) % JOBS.names.length]!;

const shipWords = (s: ShipState): string => `${(SHIP_CLASSES[s.shipClass]?.name ?? s.shipClass).toString().toUpperCase()} ${s.name?.toUpperCase() ?? `NO. ${s.id}`}`;
const round10 = (gold: number): number => Math.round(gold / 10) * 10;

/** Dutch merchants that can be given into somebody's care: sound, free, unseen by a captain or lying in this port. */
export function wardsAt(world: World, port: Port, to: Port): ShipState[] {
  return world.ships
    .filter((s) => {
      const p = SHIP_CLASSES[s.shipClass];
      const bot = world.bots.find((b) => b.shipId === s.id);
      if (!p?.trader || !bot || bot.renegade || s.nation !== 'netherlands' || s.sunk || s.struck || s.abandoned || s.prizeOf || s.aground) return false;
      if (s.hull < p.hullPoints * MISSIONS.minHullShare || inJob(world, s.id) || portsFor([port, to], p).length < 2) return false;
      const here = Math.hypot(s.x - port.x, s.y - port.y) <= DAMAGE.port.safeRange;
      return here || !world.captains?.some((c) => world.ships.some((q) => q.id === c.shipId && !q.sunk && Math.hypot(q.x - s.x, q.y - s.y) < MISSIONS.clearOfCaptainM));
    })
    .sort((a, b) => Math.hypot(a.x - port.x, a.y - port.y) - Math.hypot(b.x - port.x, b.y - port.y) || a.id - b.id);
}

/** Pirates that can be sent to lie on her way, the small ones first (a sloop must have a chance). */
export function raidersFor(world: World): ShipState[] {
  return world.ships.filter((s) => s.nation === 'pirates' && sendable(world, s)).sort((a, b) => (SHIP_CLASSES[a.shipClass]?.hullPoints ?? 0) - (SHIP_CLASSES[b.shipClass]?.hullPoints ?? 0) || a.id - b.id);
}

/** The work this host has today for this captain, or null. The same slot gives the same work while its ships are afloat. */
export function governorJob(world: World, me: ShipState, index: number, host: Faction, ports: readonly Port[], slot: number, p: GovernorJobParams = JOBS): GovernorJob | null {
  const from = ports[index];
  if (!from || !world.career || world.jobBook?.taken[`${host}:${index}`] === slot) return null; // one a day in every house
  const h = hash(index * 419 + (host === 'netherlands' ? 7 : 1), slot);
  const affordable = (pay: number): boolean => (payerPurse(world, host)?.treasury ?? Infinity) >= pay;
  if (host === 'england' || host === 'spain' || host === 'france') {
    const afloat = world.ships.filter((s) => !s.sunk && !s.struck && !s.abandoned && !s.prizeOf && s.id !== me.id && !!SHIP_CLASSES[s.shipClass] && !SHIP_CLASSES[s.shipClass]!.trader && isOutlaw(world, s) && !inJob(world, s.id)).sort((a, b) => a.id - b.id);
    // a man for his strength: not a frigate for a sloop, unless there is no other
    const hull = (s: ShipState): number => SHIP_CLASSES[s.shipClass]?.hullPoints ?? 0;
    const fair = afloat.filter((s) => hull(s) <= hull(me) * p.warrant.hullReach);
    const list = fair.length > 0 ? fair : afloat;
    const s = list[h % Math.max(1, list.length)];
    if (!s) return null;
    const plain = p.warrant.base + (SHIP_CLASSES[s.shipClass]?.valueGold ?? 1000) * p.warrant.valueShare;
    const pay = round10(plain * (world.career.letter?.from === host ? 1 + p.warrant.letterBonus : 1));
    return affordable(pay) ? { kind: 'warrant', host, toPort: -1, toName: `${pirateName(s.id, slot)} OF THE ${shipWords(s)}`, pay, targetId: s.id } : null;
  }
  if (host !== 'netherlands') return null;
  const g = p.guard;
  const all = ports.map((q, i) => ({ q, i, d: Math.hypot(q.x - from.x, q.y - from.y) })).filter(({ q, i, d }) => i !== index && !q.haven && !!q.owner && d >= g.minWayM && d <= g.maxWayM && !me.foes?.includes(q.owner));
  const free = all.filter(({ q }) => windFactor(world, from, q) >= 1); // the slow merchant is not sent dead against the wind when there is another way
  const goals = free.length > 0 ? free : all;
  const to = goals[h % Math.max(1, goals.length)];
  const ward = to && wardsAt(world, from, to.q)[0];
  if (!to || !ward) return null;
  const raiders = Math.min(raidersFor(world).length, (h >>> 9) % 100 < g.secondShare * 100 ? 2 : 1);
  if (raiders === 0) return null;
  const pay = round10(g.base + (to.d / 100) * g.per100M + (raiders - 1) * g.raiderGold);
  return affordable(pay) ? { kind: 'guard', host, toPort: to.i, toName: to.q.name, pay, wardId: ward.id, raiders, km: to.d / 1000 } : null;
}

/** The point at this share of a way by sea. */
export function pointOnWay(way: readonly { x: number; y: number }[], share: number): { x: number; y: number } {
  const legs = way.slice(1).map((q, i) => Math.hypot(q.x - way[i]!.x, q.y - way[i]!.y));
  let left = share * legs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i]!) {
      const t = legs[i]! > 0 ? left / legs[i]! : 0;
      return { x: way[i]!.x + (way[i + 1]!.x - way[i]!.x) * t, y: way[i]!.y + (way[i + 1]!.y - way[i]!.y) * t };
    }
    left -= legs[i]!;
  }
  return { ...way[way.length - 1]! };
}

/** The merchant puts to sea from the port, the raiders lie on her way. False: it cannot be done now. */
export function startGuard(world: World, c: Contract, raiders: number, ports: readonly Port[], p: GovernorJobParams = JOBS): boolean {
  const from = ports[c.fromPort];
  const to = ports[c.toPort];
  const ward = world.ships.find((s) => s.id === c.wardId);
  const bot = world.bots.find((b) => b.shipId === c.wardId);
  const params = ward && SHIP_CLASSES[ward.shipClass];
  if (!from || !to || !ward || !bot || !params) return false;
  if (Math.hypot(ward.x - from.x, ward.y - from.y) > DAMAGE.port.safeRange) {
    const others = world.ships.filter((s) => !s.sunk && s.id !== ward.id);
    const spot = openWaterSpot(world, ISLANDS, from, p.guard.quayMinM, p.guard.quayMaxM, params, others);
    if (!spot) return false;
    resetAt(world, ward, spot, Math.atan2(to.y - spot.y, to.x - spot.x));
  }
  if (inCaravan(world, bot, ward.id)) {
    releaseFollower(world, bot);
    releaseEscortsOf(world, ward.id);
  }
  for (const k of ['route', 'tradeTo', 'wait', 'hold', 'tells', 'collectId'] as const) delete bot[k];
  bot.ward = c.shipId;
  ward.home ??= c.fromPort; // (else sim/trade.ts would load her anew)
  ward.cargo ??= rollCargo(params, nextRandom(world));
  ward.consign = { from: c.fromPort, to: c.toPort, good: ward.consign?.good ?? ECONOMY.otherGoods[0]!, guild: true };
  const way = [from, ...(planRoute(ISLANDS, from, to) ?? []), to];
  c.guards = [];
  for (const [i, share] of p.guard.placeShares.slice(0, raiders).entries()) {
    const at = pointOnWay(way, share);
    const raider = raidersFor(world).find((s) => !c.guards!.includes(s.id));
    if (raider && send(world, raider, at, p.guard.ringMinM, p.guard.ringMaxM, i)) c.guards.push(raider.id);
  }
  return true;
}

export type OrderProgress = 'going' | 'done' | 'gone' | 'held';

/** Every step of a guard: is she in port, is she lost, does he keep by her, do the raiders come out? */
export function stepGuard(world: World, c: Contract, me: ShipState, ports: readonly Port[], p: GovernorJobParams = JOBS): OrderProgress {
  const g = p.guard;
  const ward = world.ships.find((s) => s.id === c.wardId);
  const bot = world.bots.find((b) => b.shipId === c.wardId);
  if (!ward || !bot || ward.sunk || ward.struck || ward.abandoned || ward.prizeOf || world.events.some((e) => (e.type === 'sunk' || e.type === 'captured') && e.shipId === c.wardId)) return 'gone';
  const news = (what: 'raider' | 'far' | 'port', otherId?: number): void => {
    world.events.push({ type: 'jobNews', shipId: c.shipId, kind: c.kind, what, toName: c.toName ?? '', ...(otherId !== undefined ? { otherId } : {}) });
  };
  if (ward.consign && ward.consign.to !== c.toPort && ward.consign.from === c.fromPort) {
    // the port shut her out: she makes for another, and the job with her
    c.toPort = ward.consign.to;
    c.toName = ports[c.toPort]?.name ?? '?';
    news('port');
  }
  // her load goes where the job says, whatever else she was told
  if (!ward.consign || ward.consign.from !== c.fromPort) {
    ward.consign = { from: c.fromPort, to: c.toPort, good: ward.consign?.good ?? ECONOMY.otherGoods[0]!, guild: true };
    delete bot.tradeTo;
    delete bot.route;
  }
  const to = ports[c.toPort];
  const apart = Math.hypot(ward.x - me.x, ward.y - me.y);
  if (to && Math.hypot(ward.x - to.x, ward.y - to.y) <= DAMAGE.port.safeRange) return apart <= g.lostM ? 'done' : 'held';
  // she eases her sails for him, not when somebody is after her
  if (apart > g.waitM) bot.hold = { seconds: 0, on: true };
  else delete bot.hold;
  if (apart > g.lostM) {
    if (!c.farTicks) news('far');
    c.farTicks = (c.farTicks ?? 0) + 1;
    if (c.farTicks > g.lostSeconds * STEPS_PER_SECOND) return 'held';
  } else delete c.farTicks;
  const lost = new Set(world.events.flatMap((e) => (e.type === 'sunk' || e.type === 'captured' ? [e.shipId] : [])));
  if (c.guards?.some((id) => lost.has(id))) c.guards = c.guards.filter((id) => !lost.has(id));
  if (world.tick % STEPS_PER_SECOND !== 0) return 'going';
  for (const id of c.guards ?? []) {
    const raider = world.ships.find((s) => s.id === id);
    const rb = world.bots.find((b) => b.shipId === id);
    if (!raider || !rb || raider.struck) continue;
    const d = Math.hypot(raider.x - ward.x, raider.y - ward.y);
    if (rb.beat) {
      if (d > g.wakeM) continue;
      delete rb.beat;
      news('raider', id);
    }
    if (rb.enemyId === -1 && d < g.chaseM) {
      // he knows she must come this way and makes for her until his own lookout has her
      rb.tradeTo = { x: ward.x, y: ward.y };
      delete rb.route;
    }
  }
  return 'going';
}

/** Her guardian is at hand: she trusts him, holds her course for the port and leaves the enemy to him (sim/bot.ts). */
export function inCare(world: World, bot: Pick<BotState, 'ward'>, ship: ShipState, p: GovernorJobParams = JOBS): boolean {
  return bot.ward !== undefined && world.ships.some((s) => s.id === bot.ward && !s.sunk && !s.struck && Math.hypot(s.x - ship.x, s.y - ship.y) <= p.guard.waitM);
}

/** A warrant: from time to time word comes where he was seen. */
export function stepWarrant(world: World, c: Contract, p: GovernorJobParams = JOBS): void {
  const every = p.warrant.newsMinutes * 60 * STEPS_PER_SECOND;
  const since = world.tick - c.acceptedTick;
  const target = world.ships.find((s) => s.id === c.targetId);
  if (!target || target.sunk || since <= 0 || since % every !== 0) return;
  c.tipX = target.x;
  c.tipY = target.y;
  world.events.push({ type: 'jobNews', shipId: c.shipId, kind: c.kind, what: 'tip', toName: c.toName ?? '', otherId: target.id });
}

/** The job is over: the merchant goes her own way. */
export function endGuard(world: World, c: Contract): void {
  const bot = world.bots.find((b) => b.shipId === c.wardId);
  if (!bot) return;
  delete bot.ward;
  delete bot.hold;
}
