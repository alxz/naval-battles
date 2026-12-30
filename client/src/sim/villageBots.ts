// VIL-3 (11 Dec, your note: "bots must take villages for their flag and attack ships busy with a storm"):
//   - a warship bot sometimes picks a village of somebody else as its next stop (the pier), lies still inside the landing ring,
//     puts the boats ashore, waits a few seconds, fights the storm in its head with what it sees (AI-1, sim/assaultBrain.ts)
//     and storms, or calls the boats back and pays;
//   - the ALARM: while boats lie ashore at a village that has an owner, the owner's warships near enough turn on the ship at the
//     pier (the village's smoke and drums, as a friend is called to your fight, sim/friends.ts). Humans' villages are guarded too.
// Pure and deterministic (the world's seeded random numbers only).
import { STEPS_PER_SECOND } from './time';
import { MISSIONS } from './missions';
import { ASSAULT } from './assault';
import { mayRevolt, revoltChance } from './spies';
import { deedGain, orderRound, pickStyle, planStorm, type Belief, type Choice } from './assaultBrain';
import { boardingOf } from './boarding';
import { goldOf } from './purse';
import { hashUnit } from './renegade';
import { beliefOf } from './villageBelief';
import { holderOf, isNight, kindOf } from './villageAssault';
import { siegeProblem } from './siege';
import { wholeCrew } from './condition';
import { SHIP_CLASSES } from './data';
import { contactOf, sightOf } from './perception';
import { sameFlag } from './nation';
import type { Assault, BotState, Command, Mind, Nature, ShipState, Village, VillageParams, World } from './types';
import { isHuman } from './captains';
import { isMate } from './squadList';
import { normalizeAngle } from './angles';
import { nextRandom } from './random';
import { VILLAGES, landProblem, landingOf, menToLand, minAboard, sideKey } from './villages';

/** Is this village a fair target for the bot's side? Not its own, not an ally's (the same flag), and not a pirate's for a pirate. */
export function raidable(world: World, ship: ShipState, v: Village): boolean {
  const key = sideKey(world, ship);
  if (v.owner === key) return false;
  if (v.owner === 'pirates' && key === 'pirates') return false;
  if (ship.nation && v.owner === ship.nation) return false;
  return true;
}

/** The nearest village this bot may raid now (none: it has no mind to, or too few men, or none near). Draws one random number. */
export function raidTarget(world: World, bot: BotState, ship: ShipState, p = VILLAGES): Village | undefined {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!world.villages || !params || params.trader || ship.offender || ship.prizeOf || bot.escortOf !== undefined) return undefined;
  if (wholeCrew(ship) < minAboard(ship) + p.botExtraMen) return undefined;
  if (nextRandom(world) >= p.botRaidShare) return undefined;
  let best: Village | undefined;
  let bestD = p.botRaidRangeM;
  for (const v of world.villages) {
    if (!raidable(world, ship, v)) continue;
    const d = Math.hypot(v.pierX - ship.x, v.pierY - ship.y);
    if (d < bestD) {
      best = v;
      bestD = d;
    }
  }
  return best;
}

/** VIL-9: a warship passing its own side's village with a full chest calls for it (no random draw). */
export function chestTarget(world: World, bot: BotState, ship: ShipState, p = VILLAGES): Village | undefined {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!world.villages || !params || params.trader || ship.offender || ship.prizeOf || bot.escortOf !== undefined) return undefined;
  const key = sideKey(world, ship);
  let best: Village | undefined;
  let bestD = p.toll.collectRangeM;
  for (const v of world.villages) {
    if (v.owner !== key || v.treasury < p.toll.collectMinGold) continue;
    if (world.bots.some((o) => o !== bot && o.collectId === v.id && o.villageId === v.id)) continue; // another is on the way
    const d = Math.hypot(v.pierX - ship.x, v.pierY - ship.y);
    if (d < bestD) {
      best = v;
      bestD = d;
    }
  }
  return best;
}

/** How far from the pier a raiding bot stops sailing on and starts to lie still. */
const SLOW_M = 220;
/** A raid that has not reached the pier in this time (10 minutes) is given up. */
const RAID_GIVE_UP_TICKS = 18000;

function sails(ship: ShipState, value: number): Command[] {
  return Math.abs(ship.sailLevel - value) > 0.01 ? [{ type: 'setSails', shipId: ship.id, value }] : [];
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

const captainKeys = (world: World): Set<string> => new Set(world.ships.filter((s) => isHuman(world, s.id)).map((s) => sideKey(world, s)));

const NATURES: readonly Nature[] = ['brave', 'cunning', 'careful'];

/** AI-1: how this captain leads a storm: a boarder is brave, a careful one careful, a gunner cunning; the others by their ship. */
export function natureOf(bot: Pick<BotState, 'shipId' | 'personality'>): Nature {
  const c = bot.personality.character;
  if (c === 'boarder') return 'brave';
  if (c === 'careful') return 'careful';
  if (c === 'gunner') return 'cunning';
  return NATURES[Math.floor(hashUnit(bot.shipId, 7, 41) * 3)] ?? 'careful';
}

/** One random number of the world starts all the battles in its head. */
const dreamSeed = (world: World): number => Math.floor(nextRandom(world) * 0x7fffffff);

/** AI-1: a secret deed before the storm, when it is worth its gold: the gate by night, a spy where the land hides them. */
function deedFor(world: World, ship: ShipState, v: Village, b: Belief, plan: Choice, nature: Nature, seed: number): Command | null {
  const d = ASSAULT.deeds;
  const night = isNight(world);
  const purse = goldOf(world, ship);
  const l = landingOf(world, ship.id);
  if (!l || l.deeds) return null;
  // VB-2f: those who were taken by force are glad to see him, by day too.
  if (mayRevolt(l, v) && purse >= d.revolt.gold * 2 && deedGain(b, plan, revoltChance(world, l, v), nature, seed, ASSAULT, { revolt: true }) > 0) return { type: 'villageDeed', shipId: ship.id, deed: 'revolt' };
  if (!night) return null;
  const gate = ASSAULT.kinds[kindOf(v, captainKeys(world))].gate;
  if (gate && purse >= d.gate.gold * 2 && deedGain(b, plan, d.gate.night, nature, seed) > 0) return { type: 'villageDeed', shipId: ship.id, deed: 'gate' };
  const hidden = b.seen.filter((n) => n === null).length;
  if (nature === 'cunning' && hidden >= ASSAULT.brain.spyHidden && purse >= d.spy.gold * 4 && plan.win < ASSAULT.brain.natures[nature].wish) return { type: 'villageDeed', shipId: ship.id, deed: 'spy' };
  return null;
}

/** VB-2f: too strong for a storm as it is: would the villagers, or a man inside, make it worth the risk? */
function deedOfNeed(world: World, ship: ShipState, v: Village, b: Belief, nature: Nature, seed: number, floor: number): Command | null {
  const l = landingOf(world, ship.id);
  if (!l || l.deeds) return null;
  const d = ASSAULT.deeds;
  const purse = goldOf(world, ship);
  const dares = (does: Partial<Belief>): boolean => planStorm({ ...b, ...does }, nature, seed, { floor }).win >= ASSAULT.brain.natures[nature].dare;
  if (mayRevolt(l, v) && purse >= d.revolt.gold * 2 && dares({ revolt: true })) return { type: 'villageDeed', shipId: ship.id, deed: 'revolt' };
  if (nature !== 'brave' && purse >= d.spy.gold * 2 && dares({ insider: true })) return { type: 'villageDeed', shipId: ship.id, deed: 'spy' };
  return null;
}

/** VB-1a / AI-1: the battle is on: go on or call the boats back, by the battles in its head. */
function nextRound(world: World, bot: BotState, ship: ShipState, s: Assault): Command[] {
  const b = beliefOf(world, ship);
  if (!b) return [];
  const order = orderRound(b, natureOf(bot), dreamSeed(world));
  const mind: Mind = { by: 'bot', ...order.mind };
  if (order.do === 'back') {
    delete bot.villageId;
    delete bot.raidTick;
    delete bot.stormed;
    return [{ type: 'villageWithdraw', shipId: ship.id, mind }];
  }
  if (order.citadel) return [{ type: 'villageRound', shipId: ship.id, style: order.style, citadel: order.citadel, mind }];
  return [{ type: 'villageRound', shipId: ship.id, style: order.style, help: s.roads.map((r) => r.repelled), ...(order.block ? { block: true } : {}), mind }];
}

/**
 * What a raiding bot does at its village, or null when it has none / is still far (cruise then sails to the stop).
 * Near the pier: lies still, lands, waits botDecideSeconds, storms or withdraws; when the village is its own: leaves.
 */
export function raidStep(world: World, bot: BotState, ship: ShipState, p = VILLAGES): Command[] | null {
  if (bot.villageId === undefined) return null;
  const v = world.villages?.find((x) => x.id === bot.villageId);
  const key = sideKey(world, ship);
  const landing = landingOf(world, ship.id);
  if (bot.stormed && !landing) {
    // The storm is over (won, lost or called off): this raid is finished.
    delete bot.villageId;
    delete bot.raidTick;
    delete bot.stormed;
    return null;
  }
  if (!v || (!landing && ((!raidable(world, ship, v) && !(bot.collectId === v.id && v.owner === key)) || world.tick - (bot.raidTick ?? world.tick) > RAID_GIVE_UP_TICKS * (bot.postId === v.id ? 2 : 1))) || ship.offender || boardingOf(world, ship.id)) {
    delete bot.villageId;
    delete bot.raidTick;
    return null;
  }
  const d = Math.hypot(v.pierX - ship.x, v.pierY - ship.y);
  if (landing) {
    if (v.owner === key) {
      delete bot.villageId; // taken: the village is its own now
      delete bot.collectId;
      delete bot.raidTick;
      delete bot.stormed;
      return [{ type: 'villageLeave', shipId: ship.id }];
    }
    const waited = world.tick - (landing.untilTick - Math.round(p.decideSeconds * STEPS_PER_SECOND));
    if (landing.assault?.asked || landing.assault?.waiting) return sails(ship, 0); // VB-1d: the holder thinks about the terms
    // VB-1d: a living captain's village: the bot takes longer, so that he can post his guard.
    const wait = !landing.assault && holderOf(world, v, ship.id) ? ASSAULT.alarmSeconds : p.botDecideSeconds;
    if (!landing.siege?.on && waited < Math.round(wait * STEPS_PER_SECOND)) return sails(ship, 0);
    const most = menToLand(ship);
    if (landing.assault) return nextRound(world, bot, ship, landing.assault);
    if (landing.siege?.on && bot.siegeWatch === landing.siege.watches) return sails(ship, 0); // VB-2e: he thinks once a watch
    const nature = natureOf(bot);
    const belief = beliefOf(world, ship, p);
    if (most > 0 && belief) {
      const seed = dreamSeed(world);
      // VIL-8: a post is to be held: leave a garrison. MIS-1: he came for this village and does not count his men.
      const floor = bot.sworn ? Math.min(most, Math.max(8, Math.ceil(landing.estimate * MISSIONS.relief.stormFactor))) : bot.postId === v.id ? Math.min(most, p.toll.garrisonMen) : 1;
      const plan = planStorm(belief, nature, seed, { floor, ...(bot.sworn ? { items: 1 } : {}) });
      const n = ASSAULT.brain.natures[nature];
      const g = landing.siege;
      // VB-2e: the ring stands: he waits till hunger has done enough, storms when it has, and does not let himself be caught at the pier.
      if (g?.on) {
        bot.siegeWatch = g.watches;
        const caught = sailNear(world, ship, ASSAULT.brain.siege.fearM);
        const ripe = plan.win >= (caught || g.watches >= ASSAULT.siege.most - 1 ? n.dare : Math.max(n.dare + ASSAULT.brain.siege.surer, n.wish));
        if (!ripe && !caught && g.watches < ASSAULT.siege.most - 1) return [...(g.relief && !g.block && g.relief.rounds <= 1 ? [{ type: 'villageBlock' as const, shipId: ship.id, on: true }] : []), ...sails(ship, 0)];
      } else if (!bot.sworn && !g && plan.win < n.dare) {
        const need = deedOfNeed(world, ship, v, belief, nature, seed, floor); // VB-2f
        if (need) return [need];
      }
      if (!g && !bot.sworn && plan.win < n.dare && siegeProblem(world, ship) === null && !sailNear(world, ship, ASSAULT.brain.siege.fearM)) {
        // Too strong for a storm: would they be weak enough when they are hungry?
        const later: Belief = { ...belief, men: Math.round(belief.men * 0.85), surprise: false, dSpirit: Math.max(5, (belief.dSpirit ?? 80) - ASSAULT.brain.siege.hope) };
        if (planStorm(later, nature, seed, { floor }).win >= n.dare + ASSAULT.brain.siege.surer) {
          bot.siegeWatch = 0;
          return [{ type: 'villageSiege', shipId: ship.id, on: true }];
        }
      }
      if (bot.sworn || plan.win >= n.dare) {
        const deed = bot.sworn ? null : deedFor(world, ship, v, belief, plan, nature, seed);
        if (deed) return [deed];
        bot.stormed = true;
        const style = pickStyle(belief.kind, null, false, nature, () => nextRandom(world), ASSAULT, plan.men.some((n, i) => n > 0 && belief.sides[i] === 'bush')).style; // nobody has shouted yet
        return [{ type: 'villageAttack', shipId: ship.id, men: plan.men, means: plan.means, style, ...(plan.torches ? { torches: true } : {}), ...(plan.burn ? { burn: true } : {}), ...(plan.salvo ? { salvo: true } : {}), mind: { by: 'bot', why: bot.sworn ? 'sworn' : plan.why, score: plan.win, nature, plans: plan.plans } }];
      }
      delete bot.villageId;
      delete bot.raidTick;
      return [{ type: 'villageWithdraw', shipId: ship.id, mind: { by: 'bot', why: 'odds', score: round2(plan.win), nature } }];
    }
    delete bot.villageId; // nobody to send: this raid ends
    delete bot.raidTick;
    return [{ type: 'villageWithdraw', shipId: ship.id, mind: { by: 'bot', why: 'odds', score: 0, nature } }];
  }
  if (d > SLOW_M) return null;
  // Close: lie still inside the ring, then land.
  if (landProblem(world, ship, v, p) === null) return [{ type: 'villageLand', shipId: ship.id, villageId: v.id }];
  if (d > p.landRadiusM * 0.9) {
    // VIL-8: still outside the ring: keep steering for the pier under little sail (before, she stopped steering 200 m off).
    const off = normalizeAngle(Math.atan2(v.pierY - ship.y, v.pierX - ship.x) - ship.headingRad);
    const rudder = Math.max(-1, Math.min(1, off * 2));
    const slow = Math.abs(ship.speed) > p.maxLandSpeedMps * 2 ? 0 : 0.2;
    return [...sails(ship, slow), ...(Math.abs(ship.rudder - rudder) > 0.05 ? [{ type: 'setRudder' as const, shipId: ship.id, value: rudder }] : [])];
  }
  const wantSails = Math.abs(ship.speed) > p.maxLandSpeedMps * 0.6 ? 0 : d > p.landRadiusM * 0.8 ? 0.15 : 0;
  return sails(ship, wantSails);
}

/** VB-2e: a ship that would fight us, in sight and this near. */
function sailNear(world: World, ship: ShipState, m: number): boolean {
  const c = sightOf(world, ship.id)?.contacts ?? [];
  return c.some((x) => {
    if (!x.visible || Math.hypot(x.x - ship.x, x.y - ship.y) > m) return false;
    const o = world.ships.find((s) => s.id === x.id);
    return !!o && !o.sunk && !o.struck && !o.prizeOf && o.team !== ship.team && !sameFlag(o, ship) && !SHIP_CLASSES[o.shipClass]?.trader;
  });
}

/** VIL-8: is this bot under an order to take a passage village now? */
export function onPostOrder(bot: BotState): boolean {
  return bot.postId !== undefined && bot.villageId === bot.postId;
}

/** A warship that may be sent: sound, with men to land, not escorting, not running or fighting for its life. */
function freeForPost(world: World, ship: ShipState, bot: BotState, p: VillageParams): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || params.trader || ship.sunk || ship.struck || ship.prizeOf || ship.offender || ship.aground || isHuman(world, ship.id) || isMate(world, ship.id)) return false;
  if (bot.renegade || bot.escortOf !== undefined || (bot.villageId !== undefined && bot.villageId !== bot.collectId) || boardingOf(world, ship.id)) return false;
  if (['engage', 'ram', 'finish', 'board', 'flee', 'repair', 'port', 'outlaw', 'breakOff'].includes(bot.mode)) return false;
  return ship.hull >= params.hullPoints * 0.6 && menToLand(ship, p) >= p.toll.minLandMen;
}

/**
 * VIL-8 (your yes 14 Dec): every side (a nation, the pirates) now and then sends one free warship to take a passage village
 * that is not its own. One order at a time for a side; no random numbers (the nearest ship and village).
 */
export function stepPostOrders(world: World, p: VillageParams = VILLAGES): void {
  if (!world.villages || world.tick === 0 || world.tick % 300 !== 0) return;
  const crews = new Map<string, { ship: ShipState; bot: BotState }[]>();
  const busy = new Set<string>();
  for (const bot of world.bots) {
    const ship = world.ships.find((s) => s.id === bot.shipId);
    if (!ship || ship.sunk || SHIP_CLASSES[ship.shipClass]?.trader || bot.renegade) continue;
    const key = sideKey(world, ship);
    if (onPostOrder(bot)) busy.add(key);
    if (freeForPost(world, ship, bot, p)) crews.set(key, [...(crews.get(key) ?? []), { ship, bot }]);
  }
  const posts = world.villages.filter((v) => p.toll.posts.includes(v.name));
  for (const [key, free] of crews) {
    const last = world.postOrders?.[key];
    if (busy.has(key) || (last && world.tick - last.tick < p.toll.orderEverySeconds * STEPS_PER_SECOND)) continue;
    let best: { ship: ShipState; bot: BotState; v: Village } | undefined;
    let bestD = p.toll.orderRangeM;
    for (const { ship, bot } of free) {
      for (const v of posts) {
        if (v.id === last?.villageId || !raidable(world, ship, v)) continue; // not the same hut twice in a row
        const d = Math.hypot(v.pierX - ship.x, v.pierY - ship.y);
        if (d < bestD) {
          bestD = d;
          best = { ship, bot, v };
        }
      }
    }
    if (!best) continue;
    const { ship, bot, v } = best;
    bot.villageId = v.id;
    bot.postId = v.id;
    delete bot.collectId; // VIL-9: an order comes before fetching a chest
    bot.raidTick = world.tick;
    bot.tradeTo = { x: v.pierX, y: v.pierY };
    delete bot.route;
    (world.postOrders ??= {})[key] = { tick: world.tick, villageId: v.id };
    world.events.push({ type: 'postOrder', shipId: ship.id, villageId: v.id });
  }
}

/** After a ship was alarmed: it must not be chosen again for a while by the same landing (the call renews every few seconds). */
function canAnswer(world: World, f: ShipState, lander: ShipState): boolean {
  const params = SHIP_CLASSES[f.shipClass];
  if (!params || params.trader || f.id === lander.id || f.sunk || f.struck || f.prizeOf || f.team === lander.team || sameFlag(f, lander)) return false;
  if (boardingOf(world, f.id) || landingOf(world, f.id)) return false;
  return f.hull >= params.hullPoints * 0.4;
}

/**
 * The alarm: every few seconds, for every landing on a village that has an owner (not locals), the owner's warships within
 * alarmRangeM that are not fighting somebody in view are told where the landing ship lies, and take it for their target.
 */
export function stepVillageAlarm(world: World, p = VILLAGES): void {
  if (!world.villages || !world.landings?.length || world.tick % Math.round(p.alarmEverySeconds * STEPS_PER_SECOND) !== 0 || !world.sight) return;
  for (const l of world.landings) {
    const v = world.villages.find((x) => x.id === l.villageId);
    const lander = world.ships.find((s) => s.id === l.shipId);
    if (!v || !lander || lander.sunk || v.owner === 'locals' || v.owner === sideKey(world, lander)) continue;
    let called = 0;
    for (const f of world.ships) {
      if (sideKey(world, f) !== v.owner || !canAnswer(world, f, lander)) continue;
      if (Math.hypot(f.x - v.pierX, f.y - v.pierY) > p.alarmRangeM) continue;
      const bot = world.bots.find((b) => b.shipId === f.id);
      const sight = sightOf(world, f.id);
      if (!bot || !sight) continue;
      const own = contactOf(world, f.id, bot.enemyId);
      if (own?.visible && bot.enemyId !== lander.id) continue; // it fights somebody in view
      bot.enemyId = lander.id;
      delete bot.villageId; // its own raid waits
      const c = sight.contacts.find((q) => q.id === lander.id);
      if (c) {
        if (!c.visible) {
          c.x = lander.x;
          c.y = lander.y;
          c.seenTick = world.tick;
        }
      } else sight.contacts.push({ id: lander.id, level: 1, levelNow: 1, visible: false, x: lander.x, y: lander.y, seenTick: world.tick, firstTick: world.tick });
      called++;
    }
    if (!l.alarmed) {
      l.alarmed = true;
      world.events.push({ type: 'villageAlarm', villageId: v.id, byShipId: lander.id, called });
    }
  }
}
