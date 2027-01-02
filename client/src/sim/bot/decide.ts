// AU2-11: what a bot wants to do now: its mode, a ram, a finishing blow, or to leave.
import { ammoLeftOf } from '../ammo';
import { strikeIfHopeless } from '../surrender';
import { crewShare, sailShare } from '../condition';
import { courageOf, odds } from '../morale';
import { mayFight } from '../peace';
import { forgetContact } from '../perception';
import { protectedByPort } from '../law';
import { normalizeAngle } from '../angles';
import { inCare } from '../governorJobs';
import { isMate, mateEntry } from '../squadList';
import { DAMAGE, SHIP_CLASSES } from '../data';
import { nextRandom } from '../random';
import type { BotParams, BotState, Command, DamageParams } from '../types';
import { cruise } from './cruise';
import { huntedBy, contactWith } from './flee';
import { finishPlan } from './land';
import { traderMode } from './trade';
import { paysAt, enemyInSmallHarbour, inPortWaters } from './ports';
import type { Duel, Intent } from './situation';

/** What the bot wants now: its mode, a ram, a finishing blow, or to leave. Orders instead of an intent: it strikes its colours, or it sails on. */
export function decide(d: Duel): Intent | Command[] {
  const { world, bot, ship, params, islands, p, seen, distance, finishing } = d;
  const courage = courageOf(bot, params, world, p);
  const weighNow = feel(d);
  endRam(d);
  const intent: Intent = { ramming: bot.mode === 'ram', goIn: finishing, enemySafe: false, mine: p };
  setMode(d, intent.ramming, courage);
  if (bot.mode !== 'port') bot.waitingBerth = false;
  intent.mine = likedRange(d);
  const waiting = respectPort(d, intent);
  if (!waiting) mayRam(d, intent);
  const sent = mateEntry(world, ship.id)?.order === 'attack'; // CR-4b: sent by her captain she does not weigh her chances (badly hurt she leaves all the same: updateMode)
  if (weighNow && !sent && !finishing && !waiting && !intent.goIn && weighChances(d, intent, courage)) return [];
  // M4b step 2: an enemy out of view is sought at the last place it was seen: no broadside, no ram, no finishing blow.
  if (!seen && (bot.mode === 'engage' || bot.mode === 'ram' || bot.mode === 'finish')) {
    bot.mode = 'chase';
    delete bot.ramLeft;
    delete bot.finishLeft;
    intent.ramming = false;
  }
  // Review 22 Nov (D69): at the last known place and nobody there: the search is over, the bot sails on
  // (before, it circled the empty spot until the contact was forgotten, up to 60 s).
  if (!seen && world.sight && distance <= p.searchArriveM) {
    forgetContact(world, ship.id, bot.enemyId);
    return cruise(world, bot, ship, params, islands, p);
  }
  return intent;
}

/** M3 step 7b: crew spirit. Fear fades (faster out of the fight); now and then (every 3-6 s, at random moments) the bot weighs its chances: true = now. */
function feel(d: Duel): boolean {
  const { world, bot, p, thinkSeconds, distance } = d;
  if (bot.fear !== undefined) {
    const calm = distance > DAMAGE.repair.safeRange ? 4 : 1;
    bot.fear = Math.max(0, bot.fear - p.fearDecayPerSecond * calm * thinkSeconds);
    if (bot.fear === 0) delete bot.fear;
  }
  bot.weighLeft = (bot.weighLeft ?? 0) - thinkSeconds;
  if (bot.weighLeft <= 0) {
    bot.weighLeft = p.weighMinSeconds + (p.weighMaxSeconds - p.weighMinSeconds) * nextRandom(world);
    return true;
  }
  return false;
}

/** A deliberate ram (D45) runs until it hits, times out or the enemy gets away. */
function endRam(d: Duel): void {
  const { ship, world, bot, p, thinkSeconds, enemy, distance, ports } = d;
  const id = ship.id;
  if (bot.ramMemory !== undefined) {
    bot.ramMemory -= thinkSeconds;
    if (bot.ramMemory <= 0) delete bot.ramMemory;
  }
  if (bot.mode === 'ram') {
    bot.ramLeft = (bot.ramLeft ?? 0) - thinkSeconds;
    const struck = contactWith(world, id) === enemy.id;
    if (struck && !bot.rammer) {
      // M3 step 6c (your idea): a ram that struck home makes this bot a rammer for the rest of its life.
      bot.rammer = true;
      world.events.push({ type: 'rammerLearned', shipId: id, enemyId: enemy.id });
    }
    if (bot.ramLeft <= 0 || distance > 2 * p.ramRangeM || struck || protectedByPort(enemy, ports)) {
      delete bot.ramLeft;
      bot.ramMemory = bot.rammer ? p.rammerMemorySeconds : p.ramMemorySeconds;
      bot.mode = 'engage';
    }
  }
}

/** The mode of the state machine for this moment. */
function setMode(d: Duel, ramming: boolean, courage: number): void {
  const { world, bot, ship, params, p, thinkSeconds, finishing, enemy, distance, hullShare, ports, port } = d;
  if (finishing) {
    bot.mode = 'finish';
  } else if (ramming) {
    // keep ramming
  } else if (bot.ward !== undefined && inCare(world, bot, ship)) {
    bot.mode = 'trade'; // CR-3b: her guardian is at hand: she holds her course for the port, hurt or not, and leaves the enemy to him
  } else if (bot.mode === 'port') {
    // In port (or on the way): stay until the port has done all it can, then hunt again.
    if (!port || hullShare >= DAMAGE.port.maxShare - 1e-6 || !paysAt(world, ship, port.port)) startChase(bot, distance); // E1-1: no gold, no repair: no use waiting
  } else if (params.trader) {
    // M3 step 7b: a trader sails its trade run; an enemy close by makes it decide: run (most do) or fight.
    // Running, it keeps running until the enemy is traderSafeM away; then it mends (at sea or in a
    // port, if hurt) or goes back to its run.
    traderMode(world, bot, ship, enemy, distance, hullShare, courage, ports, p);
    if ((bot.mode === 'flee' || bot.mode === 'repair') && port && port.distance <= p.portSeekRange && hullShare < DAMAGE.port.maxShare - 1e-6 && paysAt(world, ship, port.port)) bot.mode = 'port';
  } else {
    if (bot.mode === 'finish' || bot.mode === 'trade') startChase(bot, distance); // (a cruising ship that finds an enemy gives chase)
    updateMode(bot, distance, thinkSeconds, p, hullShare);
    // Badly hurt and a port is within reach: run for the port instead of the open sea.
    if ((bot.mode === 'flee' || bot.mode === 'repair') && port && port.distance <= p.portSeekRange && hullShare < DAMAGE.port.maxShare - 1e-6 && !isMate(world, ship.id) && paysAt(world, ship, port.port)) bot.mode = 'port'; // (CR-4a: a companion does not leave the captain for a port. FIX-3, F1: nor one whose hull a port cannot better, a crew shot to pieces on a sound ship: "port" sent her back to the chase at once, and she fled and chased by turns and did neither)
  }
}

/** A rammer (M3 step 6c) fights closer: chain shot to slow the enemy, grape to clear its deck, then the ram. ST-1: a gunner farther off, a boarder close; a gunner comes nearer only while he tears her sails with chain. */
function likedRange(d: Duel): BotParams {
  const { bot, ship, p, character, enemy } = d;
  const own = bot.personality.preferredRange + (character?.rangeShiftM ?? 0);
  const tearing = character?.chainRangeM !== undefined && sailShare(enemy) > p.chainMinEnemySails && ammoLeftOf(ship, 'chain') > 0;
  const likes = tearing ? Math.min(own, character.chainRangeM!) : own;
  return { ...p, preferredRange: bot.rammer ? Math.min(likes, p.rammerRangeM) : likes };
}

/** The port law: an enemy in safe water is left alone, unless he decides to finish her there. True: he waits outside. */
function respectPort(d: Duel, intent: Intent): boolean {
  const { world, bot, ship, params, p, thinkSeconds, enemy, distance, ports } = d;
  const id = ship.id;
  // Port law: an enemy the port protects is left alone; the bot waits outside.
  // (An offender has lost that protection: the bot goes for him even in safe water.)
  intent.enemySafe = protectedByPort(enemy, ports);
  // M3 step 5: unless it decides to finish him there. It weighs it once (then again after a while):
  // can its next broadsides sink him (finishPlan)? Then most bots go in; a few go in even when
  // they cannot. Going in makes it an offender: the shore guns fire, and it leaves when done.
  const fighting = bot.mode === 'chase' || bot.mode === 'engage';
  if (!intent.goIn && intent.enemySafe && fighting && !ship.offender && !isMate(world, id) && !bot.finishMemory && distance <= p.engageRange) {
    const plan = finishPlan(ship, params, enemy, distance, p);
    intent.goIn = nextRandom(world) < (plan.canFinish ? p.finishChance : p.finishRecklessChance);
    world.events.push({ type: 'finishDecision', shipId: id, enemyId: enemy.id, go: intent.goIn, canFinish: plan.canFinish, expected: plan.expected, enemyHull: enemy.hull });
    if (intent.goIn) {
      bot.finishLeft = p.finishSeconds;
      bot.mode = 'finish';
    } else bot.finishMemory = { enemyId: enemy.id, seconds: p.finishMemorySeconds };
  }
  // M3 step 6d: a big ship does not follow its enemy into a harbour too small for it (it would
  // stick there, as the merchantman did at Isla Verde): it waits off the harbour like for a protected ship.
  const tooSmall = enemyInSmallHarbour(enemy, params, ports, p);
  const waiting = (intent.enemySafe || tooSmall) && !intent.goIn && (bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'breakOff' || bot.mode === 'ram');
  if (waiting) {
    bot.mode = 'idle';
    delete bot.ramLeft;
    // 3s (4 h log: traders hid 10-29 min in Santiago / Havana while a hunter waited outside): a siege that lasts too long is given up.
    if (!bot.siege || bot.siege.enemyId !== enemy.id) bot.siege = { enemyId: enemy.id, seconds: 0 };
    bot.siege.seconds += thinkSeconds;
    if (bot.siege.seconds >= p.siegeSeconds) {
      bot.ignore = { enemyId: enemy.id, seconds: p.siegeIgnoreSeconds };
      delete bot.siege;
      world.events.push({ type: 'siegeEnded', shipId: id, enemyId: enemy.id });
    }
  } else if (bot.siege) delete bot.siege;
  return waiting;
}

/** M3 step 6 (D45): ram on purpose when it pays: close, at least nearly as heavy (or the enemy is crippled), faster than the enemy (or it is nearly stopped), our own hull sound; then a roll. */
function mayRam(d: Duel, intent: Intent): void {
  const { world, bot, ship, params, p, enemy, distance, hullShare } = d;
  const id = ship.id;
  if (!intent.ramming && !intent.goIn && bot.ramMemory === undefined && mayFight(world, bot, ship, enemy.id) && (bot.mode === 'engage' || bot.mode === 'chase') && distance <= p.ramRangeM) {
    const ep = SHIP_CLASSES[enemy.shipClass];
    const crippled = !!ep && (enemy.hull < ep.hullPoints * p.weakHullShare || sailShare(enemy) < 0.4);
    const heavy = !!ep && params.mass >= ep.mass * p.ramMassShare;
    const faster = ship.speed >= enemy.speed + 1 || enemy.speed < 3;
    // Its side must face us (we would strike it amidships, not glance off its bow or stern).
    const aspect = Math.abs(normalizeAngle(Math.atan2(ship.y - enemy.y, ship.x - enemy.x) - enemy.headingRad));
    const sideOn = aspect > Math.PI / 4 && aspect < (3 * Math.PI) / 4;
    if ((heavy || crippled) && faster && sideOn && hullShare > 0.5) {
      const go = nextRandom(world) < (bot.rammer ? p.rammerRamChance : p.ramChance);
      world.events.push({ type: 'ramDecision', shipId: id, enemyId: enemy.id, go, distance });
      if (go) {
        bot.mode = 'ram';
        bot.ramLeft = p.ramSeconds;
      } else bot.ramMemory = bot.rammer ? p.rammerMemorySeconds : p.ramMemorySeconds;
    }
  }
}

/** M3 step 7b: he weighs his chances (every 3-6 s): leave, turn and ram, throw the cargo over the side. True: he strikes his colours. */
function weighChances(d: Duel, intent: Intent, courage: number): boolean {
  const { world, bot, ship, params, islands, p, commands, enemy, distance, hullShare } = d;
  const id = ship.id;
  // M4-1 (D92): the hopeless trader strikes its colours to the black flag (sim/surrender.ts).
  if (params.trader && strikeIfHopeless(world, ship, enemy, distance)) return true;
  const o = odds(ship, enemy);
  const fear = bot.fear ?? 0;
  const running = bot.mode === 'flee' || bot.mode === 'repair' || bot.mode === 'breakOff' || (bot.mode === 'port' && distance < p.engageRange);
  if ((bot.mode === 'engage' || bot.mode === 'chase') && distance < 1.5 * p.chaseAgainRange) {
    // Fear above courage: it leaves. Hurt and outmatched: it may leave too (a roll).
    const hurt = hullShare < 0.85 || crewShare(ship) < 0.85;
    const reason = fear > courage ? 'fear' : hurt && o < p.leaveOdds && nextRandom(world) < p.leaveChance ? 'odds' : null;
    if (reason) {
      bot.mode = 'flee';
      bot.side = null;
      world.events.push({ type: 'botLeaves', shipId: id, enemyId: enemy.id, reason, fear, odds: o });
    }
  } else if (
    running && !intent.enemySafe && mayFight(world, bot, ship, enemy.id) && distance < p.desperateRangeM && enemy.speed > ship.speed + 0.5 && huntedBy(ship, enemy, distance, bot.weighDistance) &&
    (hullShare < p.desperateHullShare || crewShare(ship) < p.desperateHullShare) && nextRandom(world) < p.desperateChance
  ) {
    // Caught: the enemy is faster and close, the ship is badly hurt. Running is hopeless: turn and ram.
    bot.mode = 'ram';
    bot.ramLeft = p.ramSeconds;
    intent.ramming = true;
    world.events.push({ type: 'ramDecision', shipId: id, enemyId: enemy.id, go: true, distance, desperate: true });
  }
  // A running trader the enemy gains on throws its cargo over the side (faster without it).
  // M4-3 (your test 3 Dec): only once the hunter is in gun range, and a part at a time (commands.ts): a quick hunter takes it laden.
  // E1-4b (your arena 15 Dec: cargo thrown over near the port of call with no enemy about): only when the enemy really comes at her
  // (bow toward her, closing: `huntedBy`), never inside the safe water of a port (the guns are there), so a ship that merely
  // sails past a lying warship keeps her cargo.
  if (params.trader && running && (ship.cargo ?? 0) > p.jettisonMinCargo && distance < p.jettisonRangeM && (bot.jettisonWait ?? 0) <= 0 && bot.weighDistance !== undefined && distance < bot.weighDistance - 5 && !inPortWaters(ship, islands) && huntedBy(ship, enemy, distance, bot.weighDistance) && nextRandom(world) < p.jettisonChance) {
    commands.push({ type: 'jettison', shipId: id });
    bot.jettisonWait = p.jettisonEverySeconds;
  }
  bot.weighDistance = distance;
  return false;
}

/** Start (or restart) a chase: a new patience window. */
function startChase(bot: BotState, distance: number): void {
  bot.mode = 'chase';
  bot.chaseSeconds = 0;
  bot.chaseStartDistance = distance;
}

/**
 * The mode for this moment (a state machine with gaps, so it does not flip):
 *   engage    when the enemy is within engageRange (from any mode)
 *   chase     when it gets farther than chaseAgainRange; after a break-off; after idle
 *   breakOff  when a chase gained less than giveUpGainM in the bot's patience time:
 *             it sails away for breakOffSeconds (so a faster or equal ship can escape)
 *   flee      when its hull is below fleeHullShare: it runs until the enemy is out of repair range
 *   repair    then it almost stops and mends the hull (sim/repair.ts); if the enemy comes near
 *             again it flees again; mended to the sea limit, it comes back to fight
 * `hullShare`: hull / full hull. `repairDone`: the hull has reached the limit for repair at sea.
 */
export function updateMode(bot: BotState, distance: number, seconds: number, p: BotParams, hullShare = 1, d: DamageParams = DAMAGE): void {
  const safe = d.repair.safeRange + 100; // a little more than the rule asks, so it does not hover at the limit
  if (bot.mode === 'flee') {
    if (distance > safe) bot.mode = 'repair';
    return;
  }
  if (bot.mode === 'repair') {
    if (distance <= d.repair.safeRange) bot.mode = 'flee';
    else if (hullShare >= d.repair.seaMaxShare - 1e-6) startChase(bot, distance);
    return;
  }
  if (hullShare < p.fleeHullShare) {
    bot.mode = 'flee';
    bot.side = null;
    return;
  }
  if (distance < p.engageRange) {
    bot.mode = 'engage';
    return;
  }
  switch (bot.mode) {
    case 'idle':
      startChase(bot, distance);
      break;
    case 'engage':
      if (distance > p.chaseAgainRange) startChase(bot, distance);
      break;
    case 'breakOff':
      bot.breakOffLeft -= seconds;
      if (bot.breakOffLeft <= 0) startChase(bot, distance);
      break;
    case 'chase':
      bot.chaseSeconds += seconds;
      if (bot.chaseSeconds >= bot.personality.patienceSeconds) {
        if (bot.chaseStartDistance - distance < p.giveUpGainM) {
          bot.mode = 'breakOff';
          bot.breakOffLeft = p.breakOffSeconds;
        } else {
          startChase(bot, distance); // it is gaining: a new window
        }
      }
      break;
  }
}
