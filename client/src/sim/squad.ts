// CR-4a (docs/cr-4-plan-ru.md): the squadron of the free captain: ships he took and kept. A companion is a second hand, not a second player.
//   - ONE ACCOUNT: whatever a companion does, the captain did. Every rule that asks "whose deed is it?" asks `doerOf` and gets the captain's
//     number: his name, his fame, his jobs, his witnesses. Never write `byShipId === me.id` for a deed of a free captain;
//   - she is in his team, has his enemies, his letter and his lanterns, and no purse of her own;
//   - she keeps a place astern of him and comes back when she is too far. She starts no fight: she fires on who fires on them, on whom he
//     fires at, and on his enemies when they are near him;
//   - she never boards (a beaten ship is his), never runs for a port, takes no orders of a crown or a caravan;
//   - sunk or taken she is gone for good, with her men.
// CR-4b: his three orders (CLOSE, ATTACK, AWAY; none: she judges by herself) are here; the port, the men and the farewell in sim/squadCare.ts.
// The list is `world.career.squad`: it is saved with the career. Pure: no Phaser, no Math.random. Numbers: data/squad.json.
import squadJson from '../data/squad.json';
import { newBot } from './bot';
import { targetSpeed } from './step';
import { believedShip, contactOf } from './perception';
import { tellFriend } from './friends';
import { sailsForSpeed } from './bot/steering';
import { levelOf } from './captain';
import { atPeace, factionOf } from './career';
import { paramsOfCharacter } from './character';
import { wholeCrew } from './condition';
import { BOTS, DAMAGE, SHIP_CLASSES } from './data';
import { markOf, noteFire } from './marks';
import { setAgainst } from './missions';
import { retellFlag } from './nation';
import { inHarbour, inSafeWater, nearestPort, offHarbour } from './port';
import { addGold } from './purse';
import { seaWork } from './repair';
import { captainOfMate, isMate, mateEntry, matesOf, shipOf } from './squadList';
import { STEPS_PER_SECOND } from './time';
import type { BotState, CareerState, Mate, ShipParams, ShipState, SquadOrder, SquadTemper, World } from './types';

export type SquadParams = typeof squadJson;
export const SQUAD: SquadParams = squadJson;

const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

export { captainOfMate, doerOf, isMate, mateEntry, matesOf } from './squadList';

// --- keeping a prize ------------------------------------------------------------------------------------------------------

/** How many companions a captain with this fame may have. */
export function placesFor(xp: number, p: SquadParams = SQUAD): number {
  return p.levels.filter((need) => levelOf(xp) >= need).length;
}

export type KeepProblem = 'level' | 'full' | 'merchant' | 'men';
export interface KeepOffer {
  ok: boolean;
  why?: KeepProblem;
  level?: number; // the level that opens the next place
  men: number; // who go over to her
  left: number; // who stay
}

/** The fifth answer of the plunder window: may he keep her, and with how many men? Null: no free captain (Solo, LAN, a bot). */
export function keepOffer(world: World, captor: ShipState, prize: ShipState, p: SquadParams = SQUAD): KeepOffer | null {
  const c = world.career;
  if (!c || c.shipId !== captor.id) return null;
  const crew = wholeCrew(captor);
  const params = SHIP_CLASSES[prize.shipClass];
  const men = Math.min(params?.crew ?? 0, Math.max(params?.sailCrew ?? 1, Math.round(crew * p.crewShare)));
  const offer = { men, left: crew - men };
  const have = c.squad?.length ?? 0;
  if (!params || params.trader) return { ok: false, why: 'merchant', ...offer };
  if (have >= placesFor(c.xp ?? 0, p)) return have >= p.levels.length ? { ok: false, why: 'full', ...offer } : { ok: false, why: 'level', level: p.levels[have]!, ...offer };
  if (offer.left < (SHIP_CLASSES[captor.shipClass]?.sailCrew ?? 1)) return { ok: false, why: 'men', ...offer };
  return { ok: true, ...offer };
}

/** He keeps her: his men, his flag, his side; her old life is forgotten. Returns the men who went over (0: it cannot be). */
export function keepPrize(world: World, captor: ShipState, prize: ShipState, p: SquadParams = SQUAD): number {
  const offer = keepOffer(world, captor, prize, p);
  if (!offer?.ok) return 0;
  captor.crew = offer.left;
  prize.crew = offer.men;
  prize.team = captor.team;
  prize.nation = captor.nation;
  prize.gold = 0;
  prize.sailLevel = 0;
  prize.rudder = 0;
  if (captor.veterancy !== undefined) prize.veterancy = captor.veterancy; // they are your men
  else delete prize.veterancy;
  for (const key of ['struck', 'prizeOf', 'boardCooldown', 'offender', 'offences', 'falseFlag', 'abandoned', 'consign', 'home', 'bounty', 'debt', 'debtSeen', 'repairOwed', 'repute', 'cargo'] as const) delete prize[key];
  retellFlag(world, prize);
  // the character of her master stays (a gunner, a boarder, a careful man); what he had in mind does not
  const old = world.bots.find((b) => b.shipId === prize.id);
  const bot = newBot(prize.id, -1, world);
  if (old) bot.personality = old.personality;
  bot.mode = 'trade';
  world.bots = [...world.bots.filter((b) => b.shipId !== prize.id), bot];
  for (const b of world.bots) if (b.enemyId === prize.id && b.shipId !== prize.id && b.hitBy?.id !== prize.id) b.enemyId = -1;
  const c = world.career!;
  c.squad = [...(c.squad ?? []), { shipId: prize.id, ...(c.temper ? { temper: c.temper } : {}) }];
  world.events.push({ type: 'squadNews', shipId: captor.id, otherId: prize.id, what: 'joined' });
  return offer.men;
}

// --- whom she fights ------------------------------------------------------------------------------------------------------

export const temperOf = (m: Pick<Mate, 'temper'> | undefined): SquadTemper => m?.temper ?? 'peaceful';

/** CR-4b3: why she fires at a ship: his order; who fired on them; whom he fires at; his enemy by a job, by his name. */
export type MateReason = 'order' | 'fired' | 'helps' | 'job' | 'name';

/**
 * Is `real` (as the companion sees her: `known`) somebody to fire at, and why? She starts nothing with a ship at peace with the captain.
 * CR-4b3: without an order her temper decides (absent = peaceful).
 *   peaceful  answers who hit him or a companion (`answerHits`: one stray ball is no attack), within `answerM`, not one who runs away;
 *   guard     that, and helps against whom he fires at, and against his enemies within `guardNearM` of him;
 *   hunter    his enemies within `guardM` of him, and chases them (the way of CR-4a).
 */
export function mateReason(world: World, ship: ShipState, bot: BotState, known: ShipState, real: ShipState, p: SquadParams = SQUAD): MateReason | null {
  const c = world.career!;
  if (real.id === c.shipId || isMate(world, real.id) || real.prizeOf?.captorId === c.shipId) return null;
  if (world.contracts?.some((j) => j.shipId === c.shipId && j.kind === 'alive' && j.targetId === real.id)) return null; // he must take her alive: her sinking would lose the job
  const mine = mateEntry(world, ship.id);
  if (mine?.order === 'attack') return real.id === mine.targetId ? 'order' : bot.hitBy?.id === real.id ? 'fired' : null; // CR-4b: her order, and who fires on her
  const q = c.quarrels?.find((x) => x.id === real.id && x.untilTick > world.tick);
  const me = captainOfMate(world, ship.id);
  const temper = temperOf(mine);
  if (temper === 'hunter') {
    if (bot.hitBy?.id === real.id) return 'fired';
    if (q && q.hits >= p.quarrelHits) return q.fired ? 'fired' : 'helps';
    if (!me || apart(known, me) > (mine?.order === 'close' ? p.closeGuardM : p.guardM)) return null;
    return enemyBy(world, me, known, real);
  }
  if (Math.min(apart(known, ship), me ? apart(known, me) : Infinity) > p.answerM) return null;
  if (temper === 'guard' && q && (q.his ?? 0) >= p.quarrelHits) return 'helps';
  if (runsAway(known, me ?? ship, p)) return null;
  if (q && (q.fired ?? 0) >= p.answerHits) return 'fired';
  return temper === 'guard' && me && apart(known, me) <= p.guardNearM ? enemyBy(world, me, known, real) : null;
}

export const mateFights = (world: World, ship: ShipState, bot: BotState, known: ShipState, real: ShipState, p: SquadParams = SQUAD): boolean => mateReason(world, ship, bot, known, real, p) !== null;

/** She has had enough: she sails away from him and is clear of his side already. */
function runsAway(foe: ShipState, me: ShipState, p: SquadParams): boolean {
  return apart(foe, me) > p.runFromM && foe.speed >= p.runMps && Math.cos(foe.headingRad - Math.atan2(foe.y - me.y, foe.x - me.x)) >= p.runCos;
}

const enemyBy = (world: World, me: ShipState, known: ShipState, real: ShipState): MateReason | null => (!isEnemyOf(world, me, known, real) ? null : hasJobOn(world, me, real) ? 'job' : 'name');

/** A job of the captain is about this ship. */
function hasJobOn(world: World, me: ShipState, real: ShipState): boolean {
  return setAgainst(world, real.id, me.id) || !!world.contracts?.some((j) => j.shipId === me.id && (j.kind === 'hunt' || j.kind === 'warrant') && j.targetId === real.id);
}

/** CR-4b3: he chooses her temper (all his companions, or one); the next companion begins with it. */
export function setTemper(world: World, me: ShipState, temper: SquadTemper, mateId?: number): boolean {
  const c = world.career;
  if (c?.shipId !== me.id || me.sunk || !TEMPERS.includes(temper)) return false;
  const mates = (c.squad ?? []).filter((m) => mateId === undefined || m.shipId === mateId);
  if (mates.length === 0) return false;
  c.temper = temper;
  for (const m of mates) {
    m.temper = temper;
    world.events.push({ type: 'squadNews', shipId: me.id, otherId: m.shipId, what: 'temper', temper });
  }
  return true;
}

export const TEMPERS: readonly SquadTemper[] = ['peaceful', 'guard', 'hunter'];

/** Is she the captain's enemy, by his name, his jobs or her black sails? */
export function isEnemyOf(world: World, me: ShipState, known: Pick<ShipState, 'nation'>, real: ShipState): boolean {
  if (hasJobOn(world, me, real)) return true;
  if (world.bots.some((b) => b.shipId === real.id && b.renegade)) return true;
  return known.nation !== undefined && !atPeace(me, factionOf(world, { ...real, nation: known.nation }));
}

/** The captain points at her (the call for help): for a while she is the companions' business. */
export function pointAt(world: World, foeId: number, p: SquadParams = SQUAD): void {
  const c = world.career;
  if (c) quarrel(world, c, foeId, p.quarrelHits, p, 'his');
}

/** `whose`: she fired on them (one hit counts one), or he fires at her. */
function quarrel(world: World, c: CareerState, id: number, hits: number, p: SquadParams, whose: 'fired' | 'his'): void {
  let q = (c.quarrels ??= []).find((x) => x.id === id);
  if (q && q.untilTick <= world.tick) {
    c.quarrels = c.quarrels.filter((x) => x !== q);
    q = undefined;
  }
  if (!q) c.quarrels.push((q = { id, hits: 0, untilTick: 0 }));
  q.hits += hits;
  q[whose] = (q[whose] ?? 0) + (whose === 'fired' ? 1 : hits);
  q.untilTick = world.tick + p.quarrelSeconds * STEPS_PER_SECOND;
}

/**
 * The leash: farther than `leashM` from the captain she breaks off and comes back (until within `returnM`). Not while she runs from an enemy
 * who is after her, nor while the one that hit her is close.
 */
export function recallMate(world: World, ship: ShipState, bot: BotState, enemy: ShipState | undefined, p: SquadParams = SQUAD): boolean {
  const me = captainOfMate(world, ship.id);
  if (!me) return false;
  const far = apart(ship, me);
  const mine = mateEntry(world, ship.id);
  const guards = mine?.order !== 'attack' && temperOf(mine) === 'guard'; // CR-4b3: a guard stays near him
  if (far > (mine?.order === 'attack' ? p.attackLeashM : guards ? p.guardLeashM : p.leashM)) bot.escortRecall = true;
  else if (far <= (guards ? p.guardReturnM : p.returnM)) delete bot.escortRecall;
  if (!bot.escortRecall) return false;
  if (!enemy || enemy.sunk) return true;
  if ((bot.mode === 'flee' || bot.mode === 'repair') && ship.hull < (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 0) * 0.5) return false;
  return !(bot.hitBy?.id === enemy.id && apart(enemy, ship) <= p.answerM && far <= p.leashM * 2);
}

// --- CR-4b: his orders ----------------------------------------------------------------------------------------------------

/** AWAY and MEND: she is not at his side by his own order, so nobody waits for her. */
const staysBehind = (m: Mate | undefined): boolean => m?.order === 'away' || m?.order === 'mend';

/**
 * CR-4b2: he lies to (or lies in port), so she lies to as well where she is, if that is near enough: `restM`; one who is hurt, whom
 * the port is to serve, or who lies to already (`atRest`): `restHurtM`. FIX-3: he lies in a harbour: bots keep out of it (`avoidHarbour`), so
 * she waits just off it, however near he told her to be (before, she circled there as long as he stayed). (Before, she went on beating to her place astern, never came to rest, never mended and got half her men in port.)
 */
export function mayRest(world: World, me: ShipState, ship: ShipState, atRest: boolean, p: SquadParams = SQUAD): boolean {
  if (Math.abs(me.speed) >= p.stopMps || me.sailLevel > 0.05) return false;
  const params = SHIP_CLASSES[ship.shipClass];
  const wants = seaWork(ship) || (inSafeWater(me.x, me.y) && !!params && (wholeCrew(ship) < params.crew || ship.hull < params.hullPoints * DAMAGE.port.maxShare));
  const port = nearestPort(me.x, me.y)?.port;
  if (port && inHarbour(me.x, me.y, [port]) && offHarbour(ship.x, ship.y, port, p.offHarbourM)) return true;
  const near = closeStationM(world, me, ship);
  return apart(ship, me) <= (wants || atRest ? Math.max(p.restHurtM, 2 * (near ?? 0)) : near === undefined ? p.restM : 2 * near); // (2x: within one distance of her place, as cruise takes it)
}

/** CR-4b2, CLOSE at 50, 100 or 300 m: how far from middle to middle she keeps astern (the metres are water between the hulls). Undefined: her usual place. */
export function closeStationM(world: World, me: ShipState, ship: ShipState): number | undefined {
  const d = mateEntry(world, ship.id)?.distM;
  if (d === undefined) return undefined;
  return d + ((SHIP_CLASSES[me.shipClass]?.length ?? 40) + (SHIP_CLASSES[ship.shipClass]?.length ?? 40)) / 2;
}

/**
 * Her place on his quarter (on the side where she is) and how she holds it: the heading leans towards the line of the place the more the farther
 * she is off it, the speed is his, and `gainMps` more or less for the metres she is behind or ahead.
 */
export function closePlace(me: ShipState, ship: ShipState, m: number, p: SquadParams = SQUAD): { x: number; y: number; headingRad: number; gainMps: number } {
  const [cos, sin] = [Math.cos(me.headingRad), Math.sin(me.headingRad)];
  const [dx, dy] = [ship.x - me.x, ship.y - me.y];
  const side = -sin * dx + cos * dy >= 0 ? 1 : -1; // she stays on her side: no crossing under his stern
  const [ahead, abeam] = [-m * Math.cos(p.quarterRad), side * m * Math.sin(p.quarterRad)];
  const [x, y] = [me.x + cos * ahead - sin * abeam, me.y + sin * ahead + cos * abeam];
  const behind = cos * (x - ship.x) + sin * (y - ship.y);
  const off = -sin * (x - ship.x) + cos * (y - ship.y);
  return { x, y, headingRad: me.headingRad + Math.atan2(off, p.leanM), gainMps: Math.max(-p.gainMps, Math.min(p.gainMps, behind * p.gainPerM)) };
}

export type AttackProblem = 'noTarget' | 'ours' | 'alive' | 'struck' | 'unseen';

/** Why his companions cannot be sent against this ship; null: they can. */
export function attackProblem(world: World, me: ShipState, targetId: number | undefined): AttackProblem | null {
  if (targetId !== undefined && targetId < 0) return markOf(world, me, targetId) ? null : 'noTarget'; // CR-5a
  const foe = targetId === undefined ? undefined : shipOf(world, targetId);
  if (!foe || foe.sunk || foe.id === me.id) return 'noTarget';
  if (isMate(world, foe.id) || foe.prizeOf?.captorId === me.id) return 'ours';
  if (world.contracts?.some((j) => j.shipId === me.id && j.kind === 'alive' && j.targetId === foe.id)) return 'alive';
  if (foe.struck) return 'struck';
  if (world.sight && !contactOf(world, me.id, foe.id)?.visible) return 'unseen';
  return null;
}

/** The order goes to all his companions, or to one. False: it cannot be. */
export function orderSquad(world: World, me: ShipState, order: SquadOrder | 'own', targetId?: number, mateId?: number, distM?: number): boolean {
  if (world.career?.shipId !== me.id || me.sunk) return false;
  if (order === 'attack' && attackProblem(world, me, targetId) !== null) return false;
  const mates = (world.career.squad ?? []).filter((m) => mateId === undefined || m.shipId === mateId);
  for (const m of mates) {
    dropOrder(m);
    if (order !== 'own') m.order = order;
    if (order === 'close') {
      m.distM = SQUAD.closeSteps.includes(distM ?? -1) ? distM! : (world.career.closeM ?? SQUAD.closeUsualM);
      world.career.closeM = m.distM; // NAV-2: the next CLOSE is at the distance he chose last
    }
    world.events.push({ type: 'squadNews', shipId: me.id, otherId: m.shipId, what: 'ordered', order, ...(m.distM !== undefined ? { distM: m.distM } : {}), ...(order === 'attack' ? { targetId: targetId! } : {}) });
    const bot = world.bots.find((b) => b.shipId === m.shipId);
    if (!bot) continue;
    delete bot.finishLeft; // (what she was about is over)
    delete bot.ramLeft;
    if (bot.mode === 'finish' || bot.mode === 'ram') bot.mode = 'chase';
    if (order === 'attack' && targetId! < 0) {
      m.targetId = targetId!; // CR-5a: no ship: sim/bot/places.ts
      bot.enemyId = -1;
      delete bot.escortRecall;
    } else if (order === 'attack') {
      m.targetId = targetId!;
      if (shipOf(world, targetId!)?.prizeOf) m.wasPrize = true; // CR-4b3: to win her back; before, the order was over at once
      delete bot.escortRecall;
      delete bot.fear;
      const hull = shipOf(world, m.shipId);
      if (hull && hull.hull > 0.35 * (SHIP_CLASSES[hull.shipClass]?.hullPoints ?? 0)) bot.mode = 'chase'; // (a badly hurt one goes on running)
      if (bot.ignore?.enemyId === targetId) delete bot.ignore;
      tellFriend(world, bot, m.shipId, shipOf(world, targetId!)!);
    } else if (order !== 'own') bot.enemyId = -1;
  }
  return mates.length > 0;
}

function dropOrder(m: Mate): void {
  delete m.order;
  delete m.distM;
  delete m.targetId;
  delete m.wasPrize;
  delete m.calmTicks;
}

/** The nearest ship a companion under AWAY (or MEND) runs from: an enemy of theirs she sees within `within` metres. */
export function dangerFor(world: World, ship: ShipState, bot: BotState, p: SquadParams = SQUAD, within = p.awayM): ShipState | undefined {
  const me = captainOfMate(world, ship.id);
  let best: ShipState | undefined;
  for (const real of world.ships) {
    if (real.id === ship.id || real.sunk || real.struck || real.id === me?.id || isMate(world, real.id) || real.prizeOf) continue;
    if (world.sight && !contactOf(world, ship.id, real.id)?.visible) continue;
    const known = believedShip(world, ship.id, real.id, ship.shipClass);
    if (!known || apart(known, ship) > within || (best && apart(best, ship) <= apart(known, ship))) continue;
    if (bot.hitBy?.id === real.id || world.career?.quarrels?.some((q) => q.id === real.id && q.hits >= p.quarrelHits) || (me && isEnemyOf(world, me, known, real))) best = known;
  }
  return best;
}

/** An order comes to its end: the ship she was sent against is beaten or gone; the sea is quiet again. Then she judges by herself. */
function stepOrder(world: World, m: Mate, me: ShipState, ship: ShipState, p: SquadParams): void {
  const over = (what: 'beaten' | 'gone' | 'calm' | 'mended' | 'silenced' | 'hurt'): void => {
    dropOrder(m);
    world.events.push({ type: 'squadNews', shipId: me.id, otherId: ship.id, what });
  };
  if (m.order === 'mend') {
    if (!seaWork(ship)) over('mended');
  } else if (m.order === 'attack' && (m.targetId ?? 0) < 0) {
    // CR-5a: the guns are silent, the legend is beaten or gone, or she has had enough
    const mark = markOf(world, ship, m.targetId!);
    const params = SHIP_CLASSES[ship.shipClass];
    if (!mark) over(m.targetId! <= -1000 ? 'silenced' : world.events.some((e) => e.type === 'dutchmanSunk' || e.type === 'ghostDestroyed' || e.type === 'krakenSlain' || e.type === 'hydraSlain') ? 'beaten' : 'gone');
    else if (apart(mark, me) > p.attackLeashM) over('gone');
    else if (params && ship.hull < params.hullPoints * paramsOfCharacter(BOTS, world.bots.find((b) => b.shipId === ship.id)?.personality.character).fleeHullShare) over('hurt'); // (a careful captain leaves sooner)
  } else if (m.order === 'attack') {
    const foe = shipOf(world, m.targetId ?? -1);
    if (!foe || foe.sunk || foe.struck || (foe.prizeOf && !m.wasPrize) || isMate(world, foe.id)) over('beaten');
    else if (world.sight && !contactOf(world, ship.id, foe.id) && !contactOf(world, me.id, foe.id)) over('gone');
  } else if (m.order === 'away') {
    const bot = world.bots.find((b) => b.shipId === ship.id);
    const quiet = !!bot && !dangerFor(world, ship, bot, p) && !(world.career?.quarrels ?? []).some((q) => q.hits >= p.quarrelHits && apart(shipOf(world, q.id) ?? ship, me) <= p.awayM);
    m.calmTicks = quiet ? (m.calmTicks ?? 0) + 1 : 0;
    if (m.calmTicks >= p.calmSeconds * STEPS_PER_SECOND) over('calm');
  }
}

// --- keeping together -----------------------------------------------------------------------------------------------------

/** The sails of the captain's helmsman on a route: he eases them to the pace of the slowest companion (as the leader of a caravan does). `wanted`: what he would set alone. */
export function sailsTogether(world: World, me: ShipState, params: ShipParams, headingRad: number, wanted: number, p: SquadParams = SQUAD): number {
  if (world.career?.shipId !== me.id) return wanted;
  const near = matesOf(world).filter((m) => !m.struck && !staysBehind(mateEntry(world, m.id)) && apart(m, me) <= p.waitM); // (one who is lost is not waited for)
  if (near.length === 0) return wanted;
  const pace = Math.min(...near.map((m) => targetSpeed({ ...m, headingRad, sailLevel: 1 }, SHIP_CLASSES[m.shipClass]!, world.wind, { speedScale: world.speedScale ?? 1, windDrift: true })));
  const gap = Math.max(...near.map((m) => apart(m, me)));
  return Math.min(wanted, sailsForSpeed(me, params, world, pace * (gap > p.behindM ? p.farPaceShare : gap > p.slackM ? p.slackPaceShare : p.paceShare), p.minSails));
}

// --- every step -----------------------------------------------------------------------------------------------------------

/** After the world's step (from stepCareer): who fired on whom, who is lost, who falls behind; and she stays like him. */
export function stepSquad(world: World, c: CareerState, me: ShipState, p: SquadParams = SQUAD): void {
  if (!c.squad?.length) {
    delete c.squad;
    delete c.quarrels;
    return;
  }
  for (const e of world.events) {
    if (e.type !== 'hit' || e.byShipId < 0) continue;
    const ours = e.byShipId === me.id || isMate(world, e.byShipId);
    if (!ours && (e.shipId === me.id || isMate(world, e.shipId))) quarrel(world, c, e.byShipId, p.quarrelHits, p, 'fired'); // who fires on him is hers at once
    else if (e.byShipId === me.id && !isMate(world, e.shipId) && e.shipId !== me.id) quarrel(world, c, e.shipId, 1, p, 'his'); // a stray ball of his is no order
  }
  // CR-5a: a broadside without a point, too: what his balls struck. (A point he fired at: sim/commands/guns.ts)
  for (const e of world.events) {
    if (e.type === 'villageGunHit' && e.shipId === me.id) noteFire(world, me, e);
    else if (e.type === 'dutchmanHit' && e.shipId === me.id) noteFire(world, me, e);
  }
  if (c.mark && c.mark.untilTick <= world.tick) delete c.mark;
  if (c.quarrels) c.quarrels = c.quarrels.filter((q) => q.untilTick > world.tick && !shipOf(world, q.id)?.sunk);

  for (const m of [...c.squad]) {
    const ship = shipOf(world, m.shipId);
    const bot = world.bots.find((b) => b.shipId === m.shipId);
    const taken = world.events.some((e) => e.type === 'captured' && e.shipId === m.shipId);
    if (!ship || ship.sunk || taken || ship.prizeOf) {
      c.squad = c.squad.filter((x) => x !== m);
      if (ship) for (const key of ['foes', 'patron'] as const) delete ship[key];
      world.events.push({ type: 'squadNews', shipId: me.id, otherId: m.shipId, what: !ship || ship.sunk ? 'lost' : 'taken' });
      continue;
    }
    // his enemies, his letter, his purse
    if (me.foes) ship.foes = [...me.foes];
    else delete ship.foes;
    if (me.patron) ship.patron = me.patron;
    else delete ship.patron;
    if (ship.gold) {
      if (!me.sunk) addGold(world, me, ship.gold);
      ship.gold = 0;
    }
    if (bot) for (const key of ['tells', 'villageId', 'postId', 'escortOf', 'caravanOf', 'renegade'] as const) delete bot[key]; // nobody else gives her orders
    if (m.order) stepOrder(world, m, me, ship, p);
    // does she fall behind? Told once, until she is up again
    const d = me.sunk || m.order === 'attack' || staysBehind(m) ? 0 : apart(ship, me); // (sent off, she is not behind)
    if (d <= p.closeM) {
      delete m.farTicks;
      if (m.told) {
        delete m.told;
        world.events.push({ type: 'squadNews', shipId: me.id, otherId: ship.id, what: 'back' });
      }
    } else if (d > p.behindM && !m.told) {
      m.farTicks = (m.farTicks ?? 0) + 1;
      if (m.farTicks >= p.behindSeconds * STEPS_PER_SECOND) {
        delete m.farTicks;
        m.told = true;
        world.events.push({ type: 'squadNews', shipId: me.id, otherId: ship.id, what: 'behind' });
      }
    } else if (d <= p.behindM) delete m.farTicks;
  }
}
