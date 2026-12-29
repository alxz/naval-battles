// CR-4a (docs/cr-4-plan-ru.md): the squadron of the free captain: ships he took and kept. A companion is a second hand, not a second player.
//   - ONE ACCOUNT: whatever a companion does, the captain did. Every rule that asks "whose deed is it?" asks `doerOf` and gets the captain's
//     number: his name, his fame, his jobs, his witnesses. Never write `byShipId === me.id` for a deed of a free captain;
//   - she is in his team, has his enemies, his letter and his lanterns, and no purse of her own;
//   - she keeps a place astern of him and comes back when she is too far. She starts no fight: she fires on who fires on them, on whom he
//     fires at, and on his enemies when they are near him;
//   - she never boards (a beaten ship is his), never runs for a port, takes no orders of a crown or a caravan;
//   - sunk or taken she is gone for good, with her men.
// The list is `world.career.squad`: it is saved with the career. Pure: no Phaser, no Math.random. Numbers: data/squad.json.
import squadJson from '../data/squad.json';
import { newBot } from './bot';
import { targetSpeed } from './step';
import { sailsForSpeed } from './bot/steering';
import { levelOf } from './captain';
import { atPeace, factionOf } from './career';
import { wholeCrew } from './condition';
import { SHIP_CLASSES } from './data';
import { setAgainst } from './missions';
import { retellFlag } from './nation';
import { addGold } from './purse';
import { STEPS_PER_SECOND } from './time';
import type { BotState, CareerState, ShipParams, ShipState, World } from './types';

export type SquadParams = typeof squadJson;
export const SQUAD: SquadParams = squadJson;

const shipOf = (world: World, id: number): ShipState | undefined => world.ships.find((s) => s.id === id);
const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Is this ship a companion of the free captain? */
export function isMate(world: World, shipId: number): boolean {
  return !!world.career?.squad?.some((m) => m.shipId === shipId);
}

/** Whose deed is it: the captain's for his companions, else her own. */
export function doerOf(world: World, shipId: number): number {
  return isMate(world, shipId) ? world.career!.shipId : shipId;
}

/** The captain a companion follows (undefined: she is no companion, or he is sunk). */
export function captainOfMate(world: World, shipId: number): ShipState | undefined {
  const me = isMate(world, shipId) ? shipOf(world, world.career!.shipId) : undefined;
  return me && !me.sunk ? me : undefined;
}

/** The companions afloat. */
export function matesOf(world: World): ShipState[] {
  return (world.career?.squad ?? []).map((m) => shipOf(world, m.shipId)).filter((s): s is ShipState => !!s && !s.sunk);
}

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
  c.squad = [...(c.squad ?? []), { shipId: prize.id }];
  world.events.push({ type: 'squadNews', shipId: captor.id, otherId: prize.id, what: 'joined' });
  return offer.men;
}

// --- whom she fights ------------------------------------------------------------------------------------------------------

/** Is `real` (as the companion sees her: `known`) somebody to fire at? She starts nothing with a ship at peace with the captain. */
export function mateFights(world: World, ship: ShipState, bot: BotState, known: ShipState, real: ShipState, p: SquadParams = SQUAD): boolean {
  const c = world.career!;
  if (real.id === c.shipId || isMate(world, real.id) || real.prizeOf?.captorId === c.shipId) return false;
  if (world.contracts?.some((j) => j.shipId === c.shipId && j.kind === 'alive' && j.targetId === real.id)) return false; // he must take her alive: her sinking would lose the job
  if (bot.hitBy?.id === real.id) return true;
  if (c.quarrels?.some((q) => q.id === real.id && q.hits >= p.quarrelHits && q.untilTick > world.tick)) return true;
  const me = captainOfMate(world, ship.id);
  if (!me || apart(known, me) > p.guardM) return false;
  if (setAgainst(world, real.id, me.id)) return true;
  if (world.contracts?.some((j) => j.shipId === me.id && (j.kind === 'hunt' || j.kind === 'warrant') && j.targetId === real.id)) return true;
  if (world.bots.some((b) => b.shipId === real.id && b.renegade)) return true;
  return known.nation !== undefined && !atPeace(me, factionOf(world, { ...real, nation: known.nation }));
}

/** The captain points at her (the call for help): for a while she is the companions' business. */
export function pointAt(world: World, foeId: number, p: SquadParams = SQUAD): void {
  const c = world.career;
  if (c) quarrel(world, c, foeId, p.quarrelHits, p);
}

function quarrel(world: World, c: CareerState, id: number, hits: number, p: SquadParams): void {
  const untilTick = world.tick + p.quarrelSeconds * STEPS_PER_SECOND;
  const q = (c.quarrels ??= []).find((x) => x.id === id);
  if (!q) c.quarrels.push({ id, hits, untilTick });
  else {
    q.hits = (q.untilTick > world.tick ? q.hits : 0) + hits;
    q.untilTick = untilTick;
  }
}

/**
 * The leash: farther than `leashM` from the captain she breaks off and comes back (until within `returnM`). Not while she runs from an enemy
 * who is after her, nor while the one that hit her is close.
 */
export function recallMate(world: World, ship: ShipState, bot: BotState, enemy: ShipState | undefined, p: SquadParams = SQUAD): boolean {
  const me = captainOfMate(world, ship.id);
  if (!me) return false;
  const far = apart(ship, me);
  if (far > p.leashM) bot.escortRecall = true;
  else if (far <= p.returnM) delete bot.escortRecall;
  if (!bot.escortRecall) return false;
  if (!enemy || enemy.sunk) return true;
  if ((bot.mode === 'flee' || bot.mode === 'repair') && ship.hull < (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 0) * 0.5) return false;
  return !(bot.hitBy?.id === enemy.id && apart(enemy, ship) <= p.answerM && far <= p.leashM * 2);
}

// --- keeping together -----------------------------------------------------------------------------------------------------

/** The sails of the captain's helmsman on a route: he eases them to the pace of the slowest companion (as the leader of a caravan does). `wanted`: what he would set alone. */
export function sailsTogether(world: World, me: ShipState, params: ShipParams, headingRad: number, wanted: number, p: SquadParams = SQUAD): number {
  if (world.career?.shipId !== me.id) return wanted;
  const near = matesOf(world).filter((m) => !m.struck && apart(m, me) <= p.waitM); // (one who is lost is not waited for)
  if (near.length === 0) return wanted;
  const pace = Math.min(...near.map((m) => targetSpeed({ ...m, headingRad, sailLevel: 1 }, SHIP_CLASSES[m.shipClass]!, world.wind, { speedScale: world.speedScale ?? 1, windDrift: true })));
  const slack = near.some((m) => apart(m, me) > p.slackM);
  return Math.min(wanted, sailsForSpeed(me, params, world, pace * (slack ? p.slackPaceShare : p.paceShare), p.minSails));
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
    if (e.shipId === me.id && !isMate(world, e.byShipId)) quarrel(world, c, e.byShipId, p.quarrelHits, p); // who fires on him is hers at once
    else if (e.byShipId === me.id && !isMate(world, e.shipId) && e.shipId !== me.id) quarrel(world, c, e.shipId, 1, p); // a stray ball of his is no order
  }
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
    // does she fall behind? Told once, until she is up again
    const d = me.sunk ? 0 : apart(ship, me);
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
