import { STEP_SECONDS } from './time';
import { addGold, goldOf } from './purse';
import { nextRandom } from './random';
import { touchesLand } from './land';
import type { Island } from './types';
import { normalizeAngle } from './angles';
import { closePrizeWindows, isHuman, tidyPrizeWindows } from './captains';
import { christen } from './fleet';
import type { Captain } from './types';
/**
 * M4-3 (D94, docs/m4-plan 2.3): what happens to a ship after a capture.
 *
 *  - `prizeChoiceFor` (the bot rule; the player gets a window in M4-4): send it as a prize when the captor keeps its own
 *    sailing crew after the prize crew; else a nation's warship releases a trader; else it is scuttled.
 *  - `applyPrizeChoice`:
 *      prize    a prize crew (half the prize's sailing crew, at least 4) goes over; the prize takes the captor's flag and
 *               team and sails to a port (bot.ts); it can be boarded and retaken on the way;
 *      sink     scuttled (sunk by the captor);
 *      release  it sails on; its captor leaves it alone for a while; nothing gained (reputation: Stage 2);
 *      take     the player moves to the prize (M4-4, `takeShip`): his men go over; the old hull sails to port as his prize
 *               when men are left for it, else it is scuttled (M4e-5b).
 *  - `stepPrizes`: a prize that reaches any port's safe water is sold (the captor gets valueShare of its value);
 *    one that is still at sea after `seconds` is lost.
 *  CR-4a: `keep`: she stays with the free captain (sim/squad.ts).
 *
 * Pure rules: numbers in data/boarding.json "prize".
 */
import { crewCap, NET, PRIZE, SHIP_CLASSES } from './data';
import { wholeCrew } from './condition';
import { refitWorth } from './refit';
import { startReborn } from './truce';
import { ABANDONED } from './causes';
import { damageHull } from './damage';
import { safePortIndex } from './law';
import { nearestPort, PORTS } from './port';
import { isPirate, retellFlag, WAR_NATIONS } from './nation';
import { ECONOMY, crownOf } from './economy';
import { STANDING, standingKey } from './standing';
import careerJson from '../data/career.json';
import type { Port } from './port';
import { keepPrize } from './squad';
import type { KeepOffer } from './squad';
import type { PrizeChoice, PrizeParams, ShipState, World } from './types';

/** The prize crew a prize of this class needs. */
export function prizeCrewFor(shipClass: string, p: PrizeParams = PRIZE): number {
  return Math.max(p.crewMin, Math.round((SHIP_CLASSES[shipClass]?.sailCrew ?? 0) * p.crewShare));
}

/** What the captor gets when its prize reaches a port. */
export function prizeValue(shipClass: string, p: PrizeParams = PRIZE): number {
  return Math.round((SHIP_CLASSES[shipClass]?.valueGold ?? 0) * p.valueShare);
}

/** The bot rule (also used for a captor without a window yet). A player's ship that was taken is always scuttled. */
export function prizeChoiceFor(world: World, captor: ShipState, prize: ShipState, p: PrizeParams = PRIZE): PrizeChoice {
  if (!world.bots.some((b) => b.shipId === prize.id)) return 'sink'; // your own ship taken: it is lost
  const mine = SHIP_CLASSES[captor.shipClass];
  if (mine && wholeCrew(captor) - prizeCrewFor(prize.shipClass, p) >= mine.sailCrew + p.spareCrew) return 'prize';
  if (SHIP_CLASSES[prize.shipClass]?.trader && !isPirate(captor)) return 'release';
  return 'sink';
}

/** M4-4: the choices the plunder window offers (the same checks as `applyPrizeChoice`), in the order of keys 1..5. `keep`: CR-4a, the offer of sim/squad.ts (a career only: without it there are four). */
export function prizeOptions(captor: ShipState, prize: ShipState, p: PrizeParams = PRIZE, person = false, keep: KeepOffer | null = null): { choice: PrizeChoice; ok: boolean; crewAfter: number }[] {
  const crew = wholeCrew(captor);
  const prizeCrew = prizeCrewFor(prize.shipClass, p);
  return [
    { choice: 'take', ok: crew >= 1, crewAfter: oldShipPlan(captor, prize, p, person).menOver }, // your men go over (as many as the ship holds), less a crew for the old ship
    { choice: 'prize', ok: !person && crew - prizeCrew >= 1, crewAfter: crew - prizeCrew },
    { choice: 'sink', ok: true, crewAfter: crew },
    { choice: 'release', ok: true, crewAfter: crew },
    ...(keep ? [{ choice: 'keep' as const, ok: keep.ok, crewAfter: keep.left }] : []),
  ];
}

/** Replace everything a ship is (but its id) with `body`. */
function setBody(ship: ShipState, body: Partial<ShipState>): void {
  const target = ship as unknown as Record<string, unknown>;
  for (const key of Object.keys(target)) if (key !== 'id') delete target[key];
  Object.assign(target, body);
}

/**
 * M4e-5b (your test 6 Dec: "why did my old sloop just sink?"): what becomes of your old ship when you take a prize as your
 * new one. If you keep at least the new ship's sailing crew after a prize crew for the old one, the old ship sails to the
 * nearest port as your prize and is sold there (like any prize); else it is scuttled where it lies.
 * LAN-2: `person`: the prize belongs to another person. Her number stays his (he gets a new sloop), so your old ship cannot sail under it.
 */
export function oldShipPlan(captor: ShipState, prize: ShipState, p: PrizeParams = PRIZE, person = false): { send: boolean; prizeCrew: number; menOver: number } {
  const crew = wholeCrew(captor);
  const holds = SHIP_CLASSES[prize.shipClass]?.crew ?? crew;
  const prizeCrew = prizeCrewFor(captor.shipClass, p);
  const send = !person && crew - prizeCrew >= (SHIP_CLASSES[prize.shipClass]?.sailCrew ?? 1);
  return { send, prizeCrew: send ? prizeCrew : 0, menOver: Math.min(send ? crew - prizeCrew : crew, holds) };
}

/** AUD-1b: what a captain takes with him to another ship, besides his gold, skills and flag. */
const CAPTAINS_OWN = ['debt', 'debtSeen', 'bounty', 'repairOwed', 'offences'] as const;

function setHome(ship: ShipState, home: Pick<ShipState, 'homeNation' | 'homeClass'>): void {
  delete ship.homeNation;
  delete ship.homeClass;
  Object.assign(ship, home);
}

/**
 * M4-4: the player moves to the prize. The ship keeps its id (everything that points at "the player" stays right); its body
 * becomes the prize's and the old body goes to the prize's id. The captain stays: team, flag, skills and gold are his. His
 * men go over (as many as the new ship holds); AUD-1b: so do his debt to the Crown and the price on his head (they stayed on the old hull, and
 * the beaten captain's came with the new one); the beaten crew are put ashore. M4e-5b: the old ship sails to port as a prize
 * with a prize crew when there are men enough (`oldShipPlan`), else it is scuttled (`abandoned`, sunk by nobody: ABANDONED).
 */
export function takeShip(world: World, captor: ShipState, prize: ShipState, p: PrizeParams = PRIZE): boolean {
  if (captor.sunk || prize.sunk) return false;
  const plan = oldShipPlan(captor, prize, p, isHuman(world, prize.id));
  const men = plan.menOver;
  if (men < 1) return false;
  const left = wholeCrew(captor) - men; // the men who stay on the old ship (the prize crew, and any the new ship cannot hold)
  const mine = { team: captor.team, nation: captor.nation, battleSkill: captor.battleSkill, seamanship: captor.seamanship, gold: goldOf(world, captor), veterancy: captor.veterancy };
  const oldBody: ShipState = { ...captor };
  const newBody: ShipState = { ...prize };
  const homeOf = (s: ShipState): Pick<ShipState, 'homeNation' | 'homeClass'> => ({ ...(s.homeNation !== undefined ? { homeNation: s.homeNation } : {}), ...(s.homeClass !== undefined ? { homeClass: s.homeClass } : {}) });
  const homes = { captor: homeOf(captor), prize: homeOf(prize) };
  world.events.push({ type: 'prizeChoice', shipId: prize.id, byShipId: captor.id, choice: 'take', prizeCrew: plan.prizeCrew });
  setBody(captor, newBody);
  captor.id = oldBody.id;
  captor.team = mine.team;
  captor.battleSkill = mine.battleSkill;
  captor.gold = mine.gold;
  captor.crew = men;
  captor.sailLevel = 0;
  captor.rudder = 0;
  if (mine.nation !== undefined) captor.nation = mine.nation;
  else delete captor.nation;
  if (mine.seamanship !== undefined) captor.seamanship = mine.seamanship;
  if (mine.veterancy !== undefined) captor.veterancy = mine.veterancy; // M4e-5c: the veterans are your men, they go over with you
  else delete captor.veterancy;
  for (const key of ['struck', 'prizeOf', 'boardCooldown', 'offender', 'falseFlag', 'abandoned', 'consign', 'home'] as const) delete captor[key]; // AU2-1a: a merchant's papers and home port do not come over
  for (const key of CAPTAINS_OWN) {
    if (oldBody[key] === undefined) delete captor[key];
    else captor[key] = oldBody[key];
  }
  if (oldBody.repute) captor.repute = oldBody.repute; // REP-1: his name goes with him
  else delete captor.repute;
  setHome(captor, homes.captor);
  const prizeId = prize.id;
  setBody(prize, oldBody);
  prize.id = prizeId;
  if (isHuman(world, prizeId)) {
    // LAN-2: a person keeps his own side, flag and skill when his ship is taken (the hull that goes down at his number was yours)
    prize.team = newBody.team;
    prize.battleSkill = newBody.battleSkill;
    if (newBody.nation !== undefined) prize.nation = newBody.nation;
  }
  prize.sailLevel = 0;
  prize.rudder = 0;
  for (const key of ['struck', 'prizeOf', 'boardCooldown', 'offender', 'falseFlag', 'gold', 'consign', 'home', ...CAPTAINS_OWN] as const) delete prize[key];
  if (newBody.repute) prize.repute = newBody.repute;
  else delete prize.repute; // REP-1: a man's name stays with his number (a person of the LAN, also while he is away)
  setHome(prize, homes.prize); // the berth in the fleet belongs to the number: lost, she comes back under the flag she was launched with, not yours
  world.routes = (world.routes ?? []).filter((r) => r.shipId !== captor.id && r.shipId !== prizeId);
  retellFlag(world, captor);
  retellFlag(world, prize); // MP 19: your old ship now flies your flag, for all who watch it
  const bot = world.bots.find((b) => b.shipId === prizeId);
  if (plan.send && bot) {
    const worth = prizeValue(oldBody.shipClass, p) + refitWorth(oldBody, SHIP_CLASSES[oldBody.shipClass]?.valueGold ?? 0); // SH-1: the work of the shipyard is sold with her
    // Your old ship, under your flag, sails to the nearest port with its prize crew and is sold there (stepPrizes).
    prize.crew = Math.max(plan.prizeCrew, left);
    prize.prizeOf = { captorId: captor.id, seconds: 0, valueGold: worth, team: mine.team, nation: mine.nation, own: true };
    delete prize.offender;
    bot.enemyId = -1;
    bot.mode = 'port';
    delete bot.ignore;
    delete bot.fear;
    delete bot.renegade;
    world.events.push({ type: 'oldShipSent', shipId: prizeId, byShipId: captor.id, shipClass: oldBody.shipClass, men: prize.crew, gold: worth });
    return true;
  }
  // Too few men to sail her: no men, no captain, she goes down at the prize's old id.
  prize.crew = 0;
  prize.abandoned = true;
  prize.hull = 0;
  prize.sunk = true;
  world.events.push({ type: 'oldShipScuttled', shipId: prizeId, byShipId: captor.id, shipClass: oldBody.shipClass });
  world.events.push({ type: 'sunk', shipId: prize.id, byShipId: ABANDONED, x: prize.x, y: prize.y });
  world.bots = world.bots.filter((b) => b.shipId !== prizeId);
  return true;
}

/**
 * M4-7 (your idea 3 Dec): sinking a beaten ship still pays a little: `salvageGoldShare` of the ship's value (or of its cargo
 * gold, whichever is more) and `salvageCrewShare` of its crew (at least one man) joins the winner.
 */
export function salvage(world: World, captor: ShipState, prize: ShipState, p: PrizeParams = PRIZE): { gold: number; men: number } {
  const gold = Math.round(Math.max(SHIP_CLASSES[prize.shipClass]?.valueGold ?? 0, prize.gold ?? 0) * p.salvageGoldShare);
  const men = Math.max(1, Math.round(wholeCrew(prize) * p.salvageCrewShare));
  const max = SHIP_CLASSES[captor.shipClass] ? crewCap(captor.shipClass) : wholeCrew(captor);
  const taken = Math.max(0, Math.min(men, max - wholeCrew(captor)));
  addGold(world, captor, gold);
  captor.crew = wholeCrew(captor) + taken;
  world.events.push({ type: 'salvage', shipId: prize.id, byShipId: captor.id, gold, men: taken });
  return { gold, men: taken };
}

/** Do it. Returns false when the choice is not possible (then nothing changed). */
export function applyPrizeChoice(world: World, captor: ShipState, prize: ShipState, choice: PrizeChoice, p: PrizeParams = PRIZE): boolean {
  if (captor.sunk || prize.sunk) return false;
  if (choice === 'take') {
    if (!takeShip(world, captor, prize, p)) return false;
    closePrizeWindows(world, prize.id);
    return true;
  }
  let prizeCrew = 0;
  if (choice === 'keep') {
    prizeCrew = keepPrize(world, captor, prize); // CR-4a
    if (prizeCrew === 0) return false;
  } else if (choice === 'prize') {
    if (isHuman(world, prize.id)) return false; // LAN-2: a person cannot be sold: his ship is taken, sunk or let go
    prizeCrew = prizeCrewFor(prize.shipClass, p);
    if (wholeCrew(captor) - prizeCrew < 1) return false;
    captor.crew = wholeCrew(captor) - prizeCrew;
    prize.crew = prizeCrew; // the beaten crew are prisoners below deck
    const old = prize.prizeOf; // a retaken prize remembers what it was at first
    prize.prizeOf = { captorId: captor.id, seconds: 0, valueGold: prizeValue(prize.shipClass, p), team: old?.team ?? prize.team, nation: old ? old.nation : prize.nation };
    delete prize.offender; // UI 5: a prize for the auction is no offender
    prize.team = captor.team;
    prize.nation = captor.nation;
    delete prize.falseFlag;
    retellFlag(world, prize); // MP 19: the winner's flag goes up where all can see it
    delete prize.struck;
    const bot = world.bots.find((b) => b.shipId === prize.id);
    if (bot) {
      bot.enemyId = -1;
      bot.mode = 'port';
      delete bot.ignore;
      delete bot.fear;
    }
  } else if (choice === 'release') {
    delete prize.struck;
    delete prize.prizeOf;
    // LAN-2: a person who is let go must be able to sail: the hurt get up again, at least a sailing crew.
    if (isHuman(world, prize.id)) prize.crew = Math.max(wholeCrew(prize), SHIP_CLASSES[prize.shipClass]?.sailCrew ?? 1);
    const mine = world.bots.find((b) => b.shipId === captor.id);
    if (mine) mine.ignore = { enemyId: prize.id, seconds: p.releaseIgnoreSeconds };
  }
  world.events.push({ type: 'prizeChoice', shipId: prize.id, byShipId: captor.id, choice, prizeCrew });
  closePrizeWindows(world, prize.id);
  if (choice === 'sink') {
    salvage(world, captor, prize, p);
    damageHull(world, prize, prize.hull + 1, captor.id, undefined, true);
  }
  return true;
}

/**
 * M4-4b: a sold prize starts a new life under its new owner: the flag of the port's nation, a refitted hull, a full crew, an empty
 * hold, a trader's life again (your test 3 Dec: the sold ship sailed on with your black flag and 31% crew).
 */
/**
 * The flag of a ship sold at a port. E1-3 (your decision 14 Dec): a merchant is bought by the Dutch guilds, now and then
 * by a house of the port's nation (never the black flag). A warship takes the port's colours.
 */
export function soldFlag(rng: { rngState: number }, owner: string | undefined, trader: boolean): string {
  const war = (): string => WAR_NATIONS[Math.floor(nextRandom(rng) * WAR_NATIONS.length) % WAR_NATIONS.length]!;
  if (!trader) return owner ?? war();
  if (nextRandom(rng) >= ECONOMY.merchantOtherFlagShare) return 'netherlands';
  return owner && owner !== 'pirates' ? owner : war();
}

export function renewSold(world: World, ship: ShipState, port: number, captorId = -1): void {
  const params = SHIP_CLASSES[ship.shipClass];
  const owner = PORTS[port]?.owner;
  ship.team = 1;
  ship.nation = soldFlag(world, owner, !!params?.trader);
  for (const key of ['struck', 'prizeOf', 'boardCooldown', 'offender', 'falseFlag', 'gold', 'cargo', 'consign', 'home', 'offences', 'refit', 'sails', 'wounds', 'gunsOut', 'mendFirst', 'woundedBy', 'bounty', 'debt', 'debtSeen', 'repairOwed'] as const) delete ship[key]; // AU2-1a: her wounds and the price on her head stay behind
  if (world.fleet) christen(world, ship); // LIFE-1: a new owner, a new name
  if (params) {
    ship.hull = params.hullPoints;
    ship.crew = params.crew;
  }
  ship.reloadPort = 0;
  ship.reloadStarboard = 0;
  delete ship.gunReload; // GN-1
  if (captorId >= 0) startReborn(world, ship.id, captorId, port); // UI 4: she and her old captor leave each other alone for a while
  const bot = world.bots.find((b) => b.shipId === ship.id);
  if (bot) {
    bot.mode = 'trade';
    delete bot.renegade; // a new life: no black sails from the old one (your note 3 Dec: the sold ship kept the winner's look)
  }
  retellFlag(world, ship); // everybody who knew the old flag learns the new one
}

/**
 * M4-7 (your idea 3 Dec): shelling your own prize on its way to port cuts the price. The captor's side may hit it
 * `ownHitsFree` times within `ownHitsSeconds`; every further hit takes `ownHitPenalty` off the sale price.
 * Call it after the guns have fired in this step (the hits are in `world.events`).
 */
export function notePrizeHits(world: World, p: PrizeParams = PRIZE): void {
  for (const e of world.events) {
    if (e.type !== 'hit') continue;
    const ship = world.ships.find((s) => s.id === e.shipId);
    const prize = ship?.prizeOf;
    if (!ship || !prize) continue;
    const shooter = world.ships.find((s) => s.id === e.byShipId);
    if (!shooter || shooter.team !== ship.team) continue; // only the captor's own side is punished
    const times = (prize.hitSeconds ?? []).filter((t) => prize.seconds - t < p.ownHitsSeconds);
    if (times.length >= p.ownHitsFree) prize.shelled = (prize.shelled ?? 0) + 1;
    times.push(prize.seconds);
    prize.hitSeconds = times;
  }
}

/** REP-1: what the fences of a pirate haven pay this captain: a hero of the Brotherhood gets more. */
export const fenceShareFor = (captor: Pick<ShipState, 'repute'>): number => (standingKey(captor, 'pirates') === 'hero' ? STANDING.heroFenceShare : (ECONOMY.fenceShare ?? 1));

const PRIZE_SHARES: Readonly<Record<string, number>> = careerJson.governor.prizeShare;
/** REP-1: the part of a prize's price that the Crown takes from a captain with a letter of marque when she is sold in a port of this nation (a haven tells nobody). */
export const crownShareAt = (owner: string | undefined): number => (owner === undefined ? 0 : (PRIZE_SHARES[owner] ?? 0));

export function crownShare(captor: Pick<ShipState, 'patron'>, port: Pick<Port, 'owner' | 'haven'> | undefined, gold: number): number {
  return captor.patron === undefined || !port || port.haven ? 0 : Math.round(gold * crownShareAt(port.owner));
}

/** The gold a prize brings now: its value less the cuts for shelling it on the way (never below nothing). */
/**
 * M4c-9 (D101): the price on the head of a black-flag ship. A prize that was a pirate (its first nation is `pirates`) brings
 * `bountyShare` of its value more when it is sold in a port of a nation (a haven or a port with no owner pays none).
 */
export function prizeBounty(prize: { valueGold: number; nation?: string }, portOwner: string | null | undefined, p: PrizeParams = PRIZE): number {
  if (prize.nation !== 'pirates' || !portOwner || portOwner === 'pirates') return 0;
  return Math.round(prize.valueGold * p.bountyShare);
}

export function prizeSaleGold(prize: { valueGold: number; shelled?: number }, p: PrizeParams = PRIZE): number {
  return Math.round(prize.valueGold * Math.max(0, 1 - (prize.shelled ?? 0) * p.ownHitPenalty));
}

/**
 * M4-12 (D100, your idea 4 Dec): the heading of the ship on the block `t` seconds into the bidding: at rest `auctionSettleSeconds`,
 * then `auctionTurns` full turns clockwise, then the same number back, then at rest again.
 */
export function auctionHeading(baseRad: number, t: number, p: PrizeParams = PRIZE): number {
  const k = Math.max(0, t - p.auctionSettleSeconds);
  const out = Math.min(k, p.auctionTurnSeconds) / p.auctionTurnSeconds; // 0..1 clockwise
  const back = Math.min(Math.max(0, k - p.auctionTurnSeconds), p.auctionTurnSeconds) / p.auctionTurnSeconds; // 0..1 back
  return baseRad + 2 * Math.PI * p.auctionTurns * (out - back);
}

/** Every step: prize voyages. */
export function stepPrizes(world: World, dt: number, p: PrizeParams = PRIZE, islands: readonly Island[] = []): void {
  tidyPrizeWindows(world); // M4-4: a window closes by itself when the prize or the captor is gone (a stray ball sank it)
  if (world.net) prizeTimeouts(world, p);
  for (const ship of world.ships) {
    const prize = ship.prizeOf;
    if (!prize || ship.sunk) continue;
    const port = safePortIndex(ship.x, ship.y);
    // M4d-8 (A4): the clock of the voyage stops in port water: no prize is lost while it waits for the bidding.
    // M4g-2 (your log 8 Dec 19:49: a hurt fluyt made 1.8 m/s and was lost 600 m from Port Royal): the clock also stops while
    // the prize comes nearer to a port than it has ever been (a slow prize on its way is not lost; a stuck one still is).
    const near = nearestPort(ship.x, ship.y);
    const progress = !!near && prize.bestPortM !== undefined && near.distance < prize.bestPortM;
    if (near && (progress || prize.bestPortM === undefined)) prize.bestPortM = near.distance;
    if (port < 0 && !progress) prize.seconds += dt;
    if (port >= 0 && prize.auction === undefined) prize.portSeconds = (prize.portSeconds ?? 0) + dt;
    const centre = port >= 0 ? PORTS[port] : undefined;
    const atCentre = !!centre && Math.hypot(ship.x - centre.x, ship.y - centre.y) <= p.auctionCentreM;
    if (port >= 0 && prize.auction === undefined && (atCentre || (prize.portSeconds ?? 0) >= p.auctionArriveSeconds)) {
      // M4-12 (D100; b: your test 4 Dec: first sail to the centre circle): the prize is in port water: the bidding starts; the ship stops and waits (sim/bot.ts leaves it alone).
      prize.auction = 0;
      prize.auctionPort = port;
      prize.auctionHeadingRad = ship.headingRad;
      ship.speed = 0; // M4d-8 (B2): it stops dead, so it turns in place instead of drifting through the anchorage
      world.events.push({ type: 'auction', shipId: ship.id, byShipId: prize.captorId, x: ship.x, y: ship.y, port });
    }
    if (prize.auction !== undefined) {
      prize.auction += dt;
      ship.sailLevel = 0;
      ship.rudder = 0;
      ship.speed = 0;
      const turned = normalizeAngle(auctionHeading(prize.auctionHeadingRad ?? ship.headingRad, prize.auction, p)); // B3: kept in -pi..pi like every heading
      const params = SHIP_CLASSES[ship.shipClass];
      // MP 19: a prize lying close to a shore does not swing her hull onto it (your arena 14 Dec, seed 777: ON LAND at Cutlass Cove).
      if (!params || !touchesLand({ ...ship, headingRad: turned }, params, islands)) ship.headingRad = turned;
      if (prize.auction < p.auctionSeconds) continue;
      const soldIn = prize.auctionPort ?? port;
      const captor = world.ships.find((s) => s.id === prize.captorId);
      const bounty = prizeBounty(prize, PORTS[soldIn]?.owner, p);
      const full = prizeSaleGold(prize, p) + bounty;
      // E1-3: the port where she is sold takes its duty
      const money = world.economy?.ports[soldIn];
      const duty = money ? Math.round(full * ECONOMY.saleDutyShare) : 0;
      // E2-1 (your yes 16 Dec): the port BUYS the prize out of its treasury (at most `prizePayShare` of it): no gold from the air.
      // The ship goes on sale again (the port keeps the duty); a poor port pays little.
      let gold = full - duty;
      let dutyTaken = duty;
      if (money && PORTS[soldIn]?.haven) {
        // E2-3 (arena 16 Dec: the pirates went broke buying their own prizes): at a haven the fences buy the prize and sell it on
        // abroad: gold comes in from outside, at the black-market price `fenceShare`; the haven keeps its duty.
        gold = Math.round(gold * (captor ? fenceShareFor(captor) : (ECONOMY.fenceShare ?? 1)));
        money.treasury += duty;
        money.duties = (money.duties ?? 0) + duty;
      } else if (money) {
        // AUD-1b (your yes 23 Dec): the duty is a share of what is really paid. It was taken on the full price: a port with 100 gold bought a
        // prize of 6000 and had 650 afterwards.
        const paid = Math.min(full, Math.floor(money.treasury * (ECONOMY.prizePayShare ?? 1)));
        dutyTaken = Math.round(paid * ECONOMY.saleDutyShare);
        gold = paid - dutyTaken;
        money.treasury -= gold;
        money.duties = (money.duties ?? 0) + dutyTaken;
        money.prizesBought = (money.prizesBought ?? 0) + gold;
      }
      // REP-1: a privateer's Crown takes its share of the sale, by the custom of the port where the ship is sold
      const crown = captor && !captor.sunk && !prize.own ? crownShare(captor, PORTS[soldIn], gold) : 0;
      if (crown > 0) {
        gold -= crown;
        const theirs = crownOf(world, captor!.patron);
        if (theirs) theirs.treasury += crown;
      }
      if (captor && !captor.sunk) addGold(world, captor, gold);
      world.events.push({ type: 'prizeSold', shipId: ship.id, byShipId: prize.captorId, gold, port: soldIn, ...(bounty > 0 ? { bounty } : {}), ...(dutyTaken > 0 ? { duty: dutyTaken } : {}), ...(crown > 0 ? { crown, crownTo: captor!.patron! } : {}), ...(prize.own ? { own: true } : {}) });
      delete ship.prizeOf;
      if (!world.arena) renewSold(world, ship, soldIn, prize.captorId); // M4-4b: in Solo the sold ship starts a new life (the arena respawns it itself)
    } else if (prize.seconds >= p.seconds) {
      world.events.push({ type: 'prizeLost', shipId: ship.id, byShipId: prize.captorId, reason: 'time' });
      delete ship.prizeOf;
    }
  }
}

/** MP-2 (LAN): how many whole seconds this captain's plunder window has left, or undefined (no window, or Solo). */
export function prizeSecondsLeft(world: World, captain: Captain | undefined): number | undefined {
  const w = captain?.prizeWindow;
  if (!world.net || !w) return undefined;
  const opened = w.openedTick ?? world.tick;
  return Math.max(0, Math.ceil(NET.prizeWindowSeconds - (world.tick - opened) * STEP_SECONDS));
}


/** MP-2 (LAN): a plunder window that was not answered in time: the bot rule decides for the captain. */
function prizeTimeouts(world: World, p: PrizeParams): void {
  for (const c of world.captains ?? []) {
    const w = c.prizeWindow;
    if (!w) continue;
    if (w.openedTick === undefined) w.openedTick = world.tick; // a window from a world saved before MP-2
    if ((world.tick - w.openedTick) * STEP_SECONDS < NET.prizeWindowSeconds) continue;
    const captor = world.ships.find((s) => s.id === c.shipId);
    const prize = world.ships.find((s) => s.id === w.prizeId);
    delete c.prizeWindow;
    if (!captor || !prize) continue;
    world.events.push({ type: 'netTimeout', shipId: captor.id, otherId: prize.id, what: 'prize' });
    let choice = prizeChoiceFor(world, captor, prize, p);
    if (!applyPrizeChoice(world, captor, prize, choice, p)) {
      choice = 'release'; // the rule's choice was not possible (too few men): let her go
      applyPrizeChoice(world, captor, prize, choice, p);
    }
  }
}
