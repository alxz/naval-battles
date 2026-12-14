// VIL-3 (11 Dec, your note: "bots must take villages for their flag and attack ships busy with a storm"):
//   - a warship bot sometimes picks a village of somebody else as its next stop (the pier), lies still inside the landing ring,
//     puts the boats ashore, waits a few seconds, guesses the odds like the village screen does (no flag: it takes the village
//     for locals' - a hidden pirate village fools a bot as it fools you) and storms, or calls the boats back and pays;
//   - the ALARM: while boats lie ashore at a village that has an owner, the owner's warships near enough turn on the ship at the
//     pier (the village's smoke and drums, as a friend is called to your fight, sim/friends.ts). Humans' villages are guarded too.
// Pure and deterministic (the world's seeded random numbers only).
import { boardingOf, boardStock } from './boarding';
import { wholeCrew } from './condition';
import { SHIP_CLASSES } from './data';
import { contactOf, sightOf } from './perception';
import { sameFlag } from './nation';
import type { BotState, Command, ShipState, Village, WaveStyle, World } from './types';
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
  if (!v || (!landing && (!raidable(world, ship, v) || world.tick - (bot.raidTick ?? world.tick) > RAID_GIVE_UP_TICKS)) || ship.offender || boardingOf(world, ship.id)) {
    delete bot.villageId;
    delete bot.raidTick;
    return null;
  }
  const d = Math.hypot(v.pierX - ship.x, v.pierY - ship.y);
  if (landing) {
    if (v.owner === key) {
      delete bot.villageId; // taken: the village is its own now
      delete bot.raidTick;
      delete bot.stormed;
      return [{ type: 'villageLeave', shipId: ship.id }];
    }
    const waited = world.tick - (landing.untilTick - Math.round(p.decideSeconds * 30));
    if (waited < Math.round(p.botDecideSeconds * 30)) return sails(ship, 0);
    const most = menToLand(ship);
    const items = Math.min(boardStock(ship).items, p.maxItems);
    const worth = (landing.shown === 'none' ? p.strength.locals : landing.shown === 'pirates' ? p.strength.pirates : p.strength.navy) * gunDefence(gunsWorking(v, world.tick, p), p); // VIL-7: live guns help them
    const st = landing.storm;
    if (st) {
      // A storm is on (VIL-4): go on while the men ashore outnumber the guess of the garrison, in the style that beats its last one.
      if (st.men >= landing.estimate * p.botKeepOn) {
        const style = st.lastD ? counterStyle(st.lastD) : 'rush';
        const add = st.men + most < landing.estimate * p.botStormWish ? most : 0;
        return [{ type: 'villageAssault', shipId: ship.id, men: add, items: Math.max(0, Math.min(items, p.maxItems - st.items)), style }];
      }
      delete bot.villageId;
      delete bot.raidTick;
      delete bot.stormed;
      return [{ type: 'villageWithdraw', shipId: ship.id }];
    }
    if (most > 0 && stormChance(most, items, landing.estimate, worth, p) >= p.botStormMin) {
      let men = most; // as few men as reach the wish (a sloop must not strip herself for a hut)
      for (let n = 1; n < most; n++)
        if (stormChance(n, items, landing.estimate, worth, p) >= p.botStormWish) {
          men = n;
          break;
        }
      bot.stormed = true;
      return [{ type: 'villageAssault', shipId: ship.id, men, items, style: firstStyle(world, v) }];
    }
    delete bot.villageId; // whatever it decides, this raid ends
    delete bot.raidTick;
    return [{ type: 'villageWithdraw', shipId: ship.id }];
  }
  if (d > SLOW_M) return null;
  // Close: lie still inside the ring, then land.
  if (landProblem(world, ship, v, p) === null) return [{ type: 'villageLand', shipId: ship.id, villageId: v.id }];
  const wantSails = Math.abs(ship.speed) > p.maxLandSpeedMps * 0.6 ? 0 : d > p.landRadiusM * 0.8 ? 0.15 : 0;
  return sails(ship, wantSails);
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
