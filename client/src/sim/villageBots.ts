// VIL-3 (11 Dec, your note: "bots must take villages for their flag and attack ships busy with a storm"):
//   - a warship bot sometimes picks a village of somebody else as its next stop (the pier), lies still inside the landing ring,
//     puts the boats ashore, waits a few seconds, guesses the odds like the village screen does (no flag: it takes the village
//     for locals' - a hidden pirate village fools a bot as it fools you) and storms, or calls the boats back and pays;
//   - the ALARM: while boats lie ashore at a village that has an owner, the owner's warships near enough turn on the ship at the
//     pier (the village's smoke and drums, as a friend is called to your fight, sim/friends.ts). Humans' villages are guarded too.
// Pure and deterministic (the world's seeded random numbers only).
import { MISSIONS } from './missions';
import { ASSAULT, attackersAshore, splitMen } from './assault';
import { boardingOf, boardStock, goldOf } from './boarding';
import { LAND, fitMen, landOf, trailParty, trailChance } from './villageLand';
import { holderOf, isNight, kindOf, stealthAt } from './villageAssault';
import { wholeCrew } from './condition';
import { SHIP_CLASSES } from './data';
import { contactOf, sightOf } from './perception';
import { sameFlag } from './nation';
import type { Assault, AssaultMeans, BotState, Command, LandKind, Mind, ShipState, Village, VillageParams, WaveStyle, World } from './types';
import { isHuman } from './captains';
import { normalizeAngle } from './angles';
import { counterStyle } from './boarding2';
import { nextRandom } from './random';
import { VILLAGES, gunDefence, gunsWorking, landProblem, landingOf, menToLand, minAboard, sideKey, stormChance } from './villages';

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

/**
 * What a raiding bot does at its village, or null when it has none / is still far (cruise then sails to the stop).
 * Near the pier: lies still, lands, waits botDecideSeconds, storms or withdraws; when the village is its own: leaves.
 */
const FIRST_STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];
/** A bot's first style: seeded by the world tick and the village, so two bots at the same hut may differ. */
function firstStyle(world: World, v: Village): WaveStyle {
  return FIRST_STYLES[(world.tick + v.id * 7 + 0) % 3] ?? 'rush';
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

const captainKeys = (world: World): Set<string> => new Set(world.ships.filter((s) => isHuman(world, s.id)).map((s) => sideKey(world, s)));

/** VB-2b: so big a part of the guard a bot expects at the forest. */
const BOT_SENTRIES = 0.2;

/** VB-2b: a party by the path, most of the rest by the gate, some by the other side. */
function pathSplit(land: readonly LandKind[], men: number, cap: number): number[] {
  const rest = men - cap;
  const side = [0, 2].find((i) => land[i] !== 'forest' && land[i] !== 'rock');
  const other = side === undefined ? 0 : Math.floor(rest * 0.4);
  return [0, 1, 2].map((i) => (land[i] === 'forest' ? cap : i === 1 ? rest - other : i === side ? other : 0));
}

/** VB-1a: the bot's plan of attack: how it splits the party and what each road gets. */
function attackOrder(world: World, ship: ShipState, v: Village, men: number, items: number, estimate: number, score?: number): Command {
  const splits = ASSAULT.bot.splits;
  const gate = ASSAULT.kinds[kindOf(v, captainKeys(world))].gate;
  // A small party does not split: under three times the feint it goes by the gate.
  const small = men < ASSAULT.bot.feintMen * 3;
  const mind: Mind = { by: 'bot', why: small ? 'small' : score === undefined ? 'sworn' : 'split', ...(score !== undefined ? { score: round2(score) } : {}) }; // LOG-1
  const shares = small ? [0, 1, 0] : (splits[(world.tick + v.id * 3) % splits.length] ?? [1, 1, 1]);
  const land = landOf(v).sides;
  // VB-2b: the path through the forest: only when the dark, a fog or an easy watch gives it a fair chance.
  const cap = trailParty(men);
  const dares = !small && cap > 0 && trailChance(cap, Math.round(estimate * BOT_SENTRIES), stealthAt(world, v, !!landingOf(world, ship.id)?.deeds?.alarmed)) >= LAND.botDares;
  const plain = shares.map((x, i) => (land[i] === 'forest' || land[i] === 'rock' ? 0 : land[i] === 'lake' ? x / 2 : x));
  const parts = fitMen(land, dares ? pathSplit(land, men, cap) : splitMen(men, plain.some((x) => x > 0) ? plain : [0, 1, 0]));
  if (dares && land.includes('forest')) mind.why = 'path';
  let left = items;
  const means: AssaultMeans[] = ['axes', 'axes', 'axes'];
  for (const i of [1, 0, 2]) {
    if (left <= 0 || parts[i]! <= 0 || land[i] === 'forest') continue;
    means[i] = i === 1 && gate ? 'powder' : 'fire';
    left--;
  }
  return { type: 'villageAttack', shipId: ship.id, men: parts, means, style: firstStyle(world, v), mind };
}

/**
 * VB-1a: the battle is on. The bot knows what a captain knows: the cry (maybe a lie), its own men and its guess of the garrison.
 * It goes on while it still has men enough, else calls the boats back.
 */
function nextRound(world: World, bot: BotState, ship: ShipState, s: Assault, estimate: number, p: VillageParams): Command[] {
  const ashore = attackersAshore(s);
  const enough = s.phase === 'citadel' ? s.square.a >= estimate * ASSAULT.bot.stormCitadelRatio : ashore >= estimate * p.botKeepOn * ASSAULT.bot.ratio;
  if (!enough) {
    delete bot.villageId;
    delete bot.raidTick;
    delete bot.stormed;
    return [{ type: 'villageWithdraw', shipId: ship.id, mind: { by: 'bot', why: 'few', score: round2((s.phase === 'citadel' ? s.square.a : ashore) / Math.max(1, estimate)) } }];
  }
  const trust = nextRandom(world) < ASSAULT.bot.trustCry;
  const mind: Mind = { by: 'bot', why: trust ? 'cry' : 'guess', score: round2(ashore / Math.max(1, estimate)) };
  const style = trust ? counterStyle(s.cry) : (FIRST_STYLES[Math.min(2, Math.floor(nextRandom(world) * 3))] ?? 'rush');
  if (s.phase === 'citadel') return [{ type: 'villageRound', shipId: ship.id, style, citadel: s.offered ? 'storm' : 'terms', mind }];
  return [{ type: 'villageRound', shipId: ship.id, style, help: s.roads.map((r) => r.repelled), mind }];
}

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
    const waited = world.tick - (landing.untilTick - Math.round(p.decideSeconds * 30));
    if (landing.assault?.asked || landing.assault?.waiting) return sails(ship, 0); // VB-1d: the holder thinks about the terms
    // VB-1d: a living captain's village: the bot takes longer, so that he can post his guard.
    const wait = !landing.assault && holderOf(world, v, ship.id) ? ASSAULT.alarmSeconds : p.botDecideSeconds;
    if (waited < Math.round(wait * 30)) return sails(ship, 0);
    const most = menToLand(ship);
    const items = Math.min(boardStock(ship).items, p.maxItems);
    const worth = (landing.shown === 'none' ? p.strength.locals : landing.shown === 'pirates' ? p.strength.pirates : p.strength.navy) * gunDefence(gunsWorking(v, world.tick, p), p); // VIL-7: live guns help them
    if (landing.assault) return nextRound(world, bot, ship, landing.assault, landing.estimate, p);
    if (most > 0 && bot.sworn) {
      bot.stormed = true; // MIS-1: he came for this village
      return [attackOrder(world, ship, v, Math.min(most, Math.max(8, Math.ceil(landing.estimate * MISSIONS.relief.stormFactor))), Math.min(items, 1), landing.estimate)];
    }
    if (most > 0 && stormChance(most, items, landing.estimate, worth, p) >= p.botStormMin) {
      // A dark night and gold to spare: a peasant may open the gate (VB-1a). No draw, no second try.
      if (!landing.deeds && isNight(world) && goldOf(world, ship) >= ASSAULT.deeds.gate.gold * 2 && ASSAULT.kinds[kindOf(v, captainKeys(world))].gate)
        return [{ type: 'villageDeed', shipId: ship.id, deed: 'gate' }];
      let men = most; // as few men as reach the wish (a sloop must not strip herself for a hut)
      const floor = bot.postId === v.id ? Math.min(most, p.toll.garrisonMen) : 1; // VIL-8: a post is to be held: leave a garrison
      for (let n = floor; n < most; n++)
        if (stormChance(n, items, landing.estimate, worth, p) >= p.botStormWish) {
          men = n;
          break;
        }
      bot.stormed = true;
      return [attackOrder(world, ship, v, men, items, landing.estimate, stormChance(men, items, landing.estimate, worth, p))];
    }
    delete bot.villageId; // whatever it decides, this raid ends
    delete bot.raidTick;
    return [{ type: 'villageWithdraw', shipId: ship.id, mind: { by: 'bot', why: 'odds', score: round2(most > 0 ? stormChance(most, items, landing.estimate, worth, p) : 0) } }];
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

/** VIL-8: is this bot under an order to take a passage village now? */
export function onPostOrder(bot: BotState): boolean {
  return bot.postId !== undefined && bot.villageId === bot.postId;
}

/** A warship that may be sent: sound, with men to land, not escorting, not running or fighting for its life. */
function freeForPost(world: World, ship: ShipState, bot: BotState, p: VillageParams): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || params.trader || ship.sunk || ship.struck || ship.prizeOf || ship.offender || ship.aground || isHuman(world, ship.id)) return false;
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
    if (busy.has(key) || (last && world.tick - last.tick < p.toll.orderEverySeconds * 30)) continue;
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
  if (!world.villages || !world.landings?.length || world.tick % Math.round(p.alarmEverySeconds * 30) !== 0 || !world.sight) return;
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
