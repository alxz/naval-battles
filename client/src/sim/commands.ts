import { watchSpies } from './spies';
import { startManoeuvre } from './manoeuvre';
import { besiege, blockRoad, sortieBy } from './siege';
import { learnSkill } from './captain';
import { governorDeal } from './governor';
import { newLife } from './career';
import { callForHelp } from './friends';
import { callBoats } from './towFree';
import { giveMap, startDig } from './treasure';
import { landAt, landingOf, leaveVillage, moveCrew, stormVillage, withdrawFrom } from './villages';
import { answerTerms, attackVillage, bringMen, defendRound, doDeed, fightRound, giveArms, noteWithdraw, postMen, prepareTrick, postWatch, takeCommand } from './villageAssault';
import { noteMind } from './battleRecord';
import { onBroadsideFired } from './law';
import { normalizeAngle } from './angles';
import { boardingOf, canPayRansom, counterOffer, leaveBoarding, payRansom, startBoarding, yieldBoarding } from './boarding';
import { WAVE } from './data';
import { applyPrizeChoice } from './prize';
import { addCaptain, isHuman, prizeWindowOf, removeCaptain } from './captains';
import { refitShip, rollCargo } from './condition';
import { nextRandom } from './random';
import { AMMO, AUTOPILOT, GUNS, ISLANDS, SHIP_CLASSES, WORLD, BOTS } from './data';
import { newBot } from './bot';
import { rollSkills } from './skills';
import { woundSize } from './wounds';
import { orderBroadside } from './guns';
import { orderAimedFire } from './aim';
import { abandonContract, acceptContract } from './contracts';
import { buyRefit } from './shipyard';
import { mendName } from './goodName';
import { answerIncident } from './aboard';
import { captainSays, leaveDice, nextRound, startDice } from './dice';
import { buyRumour, dropRumour } from './tavern';
import { clamp } from './math';
import { cleanOrders } from './orders';
import { nearestOpenWater } from './spawn';
import { STEP_SECONDS } from './step';
import type { Command, World } from './types';

/** Change the world according to one command. Unknown ships are ignored. */
export function applyCommand(world: World, command: Command): void {
  // The wind belongs to the whole sea, not to one ship.
  if (command.type === 'setWind') {
    world.wind.fromRad = normalizeAngle(command.fromRad);
    world.wind.baseFromRad = world.wind.fromRad; // the drift now wanders around the new direction
    world.wind.strength = clamp(command.strength, 0, 1);
    return;
  }

  // MP-1 (D107): a living captain joins (his captures open his own plunder window) or leaves.
  if (command.type === 'addCaptain') {
    addCaptain(world, command.shipId, command.name, command.manualBoarding);
    return;
  }
  if (command.type === 'setNet') {
    if (command.on) world.net = true;
    else delete world.net;
    return;
  }
  if (command.type === 'removeCaptain') {
    removeCaptain(world, command.shipId);
    return;
  }

  // Test setup: hand a ship to the computer (a new bot with fresh memory), or take it back.
  if (command.type === 'setBot') {
    world.bots = world.bots.filter((b) => b.shipId !== command.shipId);
    if (command.enemyId !== null) {
      const bot = newBot(command.shipId, command.enemyId, world);
      const ship = world.ships.find((s) => s.id === command.shipId);
      if (command.skilled && ship) {
        rollSkills(ship, bot, world); // M3 step 7c: a battle's bots get their skills
        world.events.push({ type: 'skills', shipId: ship.id });
      }
      world.bots.push(bot);
    }
    return;
  }

  const ship = world.ships.find((s) => s.id === command.shipId);
  if (!ship) return;
  // A sunk ship takes no orders (M3 step 4b): no rudder, sails, guns or ammunition until it is placed again.
  if (ship.sunk && command.type !== 'placeShip' && command.type !== 'newLife') return;

  switch (command.type) {
    case 'setRudder':
      ship.rudder = clamp(command.value, -1, 1);
      if (!command.auto && world.routes) world.routes = world.routes.filter((r) => r.shipId !== ship.id); // D73: your hand on the helm ends the autopilot
      break;
    case 'setRoute': {
      const points = command.points.slice(-AUTOPILOT.maxPoints).map((pt) => ({ x: pt.x, y: pt.y }));
      // M4g: the helmsman keeps what he knows (your chart, and what his lookout saw on the old route).
      const old = world.routes?.find((r) => r.shipId === ship.id);
      const known = [...new Set([...(old?.known ?? []), ...(command.known ?? [])])];
      world.routes = (world.routes ?? []).filter((r) => r.shipId !== ship.id);
      if (points.length > 0) world.routes.push({ shipId: ship.id, points, tack: 0, tackSeconds: 0, known });
      break;
    }
    case 'setOrders':
      world.orders = [...(world.orders ?? []).filter((o) => o.shipId !== ship.id), { shipId: ship.id, ...cleanOrders(command.orders) }]; // SO-1
      break;
    case 'setCourse': {
      // HC-1 (your idea 20 Dec): a click on the sea sets a course; it replaces a route, keeps what the helmsman knew, leaves the sails to you
      if (!Number.isFinite(command.headingRad)) break;
      const old = world.routes?.find((r) => r.shipId === ship.id);
      world.routes = (world.routes ?? []).filter((r) => r.shipId !== ship.id);
      world.routes.push({ shipId: ship.id, points: [], tack: 0, tackSeconds: 0, handSails: true, course: normalizeAngle(command.headingRad), known: old?.known ?? [] });
      break;
    }
    case 'manoeuvre':
      startManoeuvre(world, ship, command.order, command.targetId);
      break;
    case 'clearRoute':
      if (world.routes) world.routes = world.routes.filter((r) => r.shipId !== ship.id);
      break;
    case 'setLanterns':
      if ((ship.lanterns !== false) !== command.on) {
        ship.lanterns = command.on;
        world.events.push({ type: 'lanterns', shipId: ship.id, on: command.on });
      }
      break;
    case 'setSails':
      ship.sailLevel = clamp(command.value, 0, 1);
      if (!command.auto) for (const r of world.routes ?? []) if (r.shipId === ship.id) r.handSails = true;
      break;
    case 'placeShip': {
      // Never on land: if the asked place is land (or the reef), the nearest open water is used;
      // if there is none within 800 m the command is ignored and the ship stays where it is.
      const kind = command.shipClass !== undefined && SHIP_CLASSES[command.shipClass] ? command.shipClass : ship.shipClass;
      const params = SHIP_CLASSES[kind];
      const spot = params ? nearestOpenWater(command.x, command.y, params, ISLANDS, WORLD) : { x: command.x, y: command.y };
      if (!spot) return;
      ship.x = spot.x;
      ship.y = spot.y;
      ship.headingRad = command.headingRad;
      ship.speed = 0;
      ship.aground = false;
      if (command.shipClass !== undefined && SHIP_CLASSES[command.shipClass]) {
        ship.shipClass = command.shipClass;
      }
      // A placed ship starts fresh: full hull, afloat (the test target comes back this way).
      ship.hull = SHIP_CLASSES[ship.shipClass]?.hullPoints ?? ship.hull;
      ship.sunk = false;
      refitShip(ship);
      // A trader (M3 step 7b) comes with a load in its hold.
      const load = SHIP_CLASSES[ship.shipClass]?.cargoMax !== undefined ? rollCargo(SHIP_CLASSES[ship.shipClass]!, nextRandom(world)) : undefined;
      if (load !== undefined) ship.cargo = load;
      break;
    }
    case 'setElevation':
      ship.elevationDeg = clamp(command.valueDeg, 0, GUNS.maxElevationDeg);
      break;
    case 'mendFirst': // ST-2
      if (command.wound === 'auto') delete ship.mendFirst;
      else if (woundSize(ship, command.wound) > 0) ship.mendFirst = command.wound;
      break;
    case 'setAmmo':
      if (AMMO.types[command.ammo]) ship.ammo = command.ammo;
      break;
    case 'prizeDecision': {
      // M4-3: the captor decides about a ship it has taken (sim/prize.ts). Used by the player's window from M4-4.
      const prize = world.ships.find((s) => s.id === command.prizeId);
      // A captain's choice counts only while his own window is open for that prize (MP-1: each captain has his own).
      if (prize && (!isHuman(world, ship.id) || prizeWindowOf(world, ship.id)?.prizeId === prize.id)) applyPrizeChoice(world, ship, prize, command.choice);
      break;
    }
    case 'board': {
      // M4-2 (D93): grapple and board when the rules allow (sim/boarding.ts); otherwise nothing happens.
      const target = world.ships.find((s) => s.id === command.targetId);
      if (target) startBoarding(world, ship, target);
      break;
    }
    case 'boardPlan': {
      // M4e-2 (D102): the plan of the next wave, for the attacker's or the defender's side of this ship's boarding.
      const b = boardingOf(world, ship.id);
      if (!b) break;
      if (b.attackerId === ship.id && 'boarders' in command.plan) b.attPlan = command.plan;
      else if (b.defenderId === ship.id && 'line1' in command.plan) b.defPlan = command.plan;
      break;
    }
    case 'boardParley': {
      // The attacker asks for a share of the defender's gold, at most maxParleys times, never less than before.
      // M4e-4: the defender may offer one too (the attacker answers); both count toward the same maxParleys.
      const b = boardingOf(world, ship.id);
      if (!b || b.parley || b.parleys >= WAVE.maxParleys) break;
      const payer = world.ships.find((x) => x.id === b.defenderId);
      if (!payer || !canPayRansom(world, payer, clamp(command.share, 0, 1))) break; // UI 3: an empty purse: no ransom to ask or offer
      if (b.attackerId === ship.id) b.parley = { share: clamp(command.share, 0, 1), from: 'attacker' };
      else if (b.defenderId === ship.id) b.parley = { share: clamp(command.share, 0, 1), from: 'defender' };
      else break;
      b.parleys++;
      break;
    }
    case 'boardLeave': {
      // M4e-3: only the attacker may leave; the ropes still out come back to his stock (endBoarding).
      const b = boardingOf(world, ship.id);
      if (b && b.attackerId === ship.id) leaveBoarding(world, b, ship);
      break;
    }
    case 'boardAnswer': {
      // The side that did not make the offer answers it (M4e-4: an offer can come from either side).
      const b = boardingOf(world, ship.id);
      const att = b && world.ships.find((s) => s.id === b.attackerId);
      const def = b && world.ships.find((s) => s.id === b.defenderId);
      if (!b || !att || !def || !b.parley) break;
      const answering = b.parley.from === 'attacker' ? b.defenderId : b.attackerId;
      if (answering !== ship.id) break;
      const { share, from } = b.parley;
      if (command.answer === 'counter') {
        // BS-1a: only the attacker answers an offer with his own sum, and only with a larger one the payer can pay.
        const more = clamp(command.share ?? 0, 0, 1);
        if (from !== 'defender' || more <= share || !canPayRansom(world, def, more)) break;
        delete b.waiting;
        counterOffer(world, b, att, def, more);
        break;
      }
      delete b.parley;
      delete b.waiting;
      if (command.answer === 'accept' && canPayRansom(world, def, share)) payRansom(world, b, att, def, share); // UI 3: not with an empty purse
      else world.events.push({ type: 'parleyRefused', shipId: ship.id, targetId: from === 'attacker' ? att.id : def.id, share, from });
      break;
    }
    case 'boardYield': {
      // M4e-4: only the defender may strike in a boarding.
      const b = boardingOf(world, ship.id);
      const att = b && world.ships.find((s) => s.id === b.attackerId);
      if (b && att && b.defenderId === ship.id) yieldBoarding(world, b, att, ship);
      break;
    }
    case 'fire':
      if (ship.struck || boardingOf(world, ship.id)) break; // M4-1: a struck ship fires no more; M4-2: nor a ship locked in a boarding
      // Port law (D40): firing in a port's safe water is allowed, but it has its price (sim/law.ts).
      if (orderBroadside(world, ship, command.side, STEP_SECONDS, undefined, command.trainDeg ?? 0)) onBroadsideFired(world, ship);
      break;
    case 'fireAt':
      if (ship.struck || boardingOf(world, ship.id)) break; // as for `fire`
      if (!Number.isFinite(command.x) || !Number.isFinite(command.y)) break; // a LAN client may send anything
      if (orderAimedFire(world, ship, command.x, command.y, { targetId: command.targetId, volley: command.volley, settle: command.settle, single: command.single === true }, STEP_SECONDS).guns.length > 0) onBroadsideFired(world, ship); // port law (D40), as for a broadside
      break;
    case 'callHelp': // 13c: friends you see come to your fight
      world.events.push(callForHelp(world, ship));
      break;
    case 'callBoats': // AG-1
      callBoats(world, ship);
      break;
    case 'dig': // LS-4: the party goes ashore to dig the map at hand, or the divers go down
      startDig(world, ship);
      break;
    case 'grantMap': // LS-4: the goal "find the treasure" starts with a map in your hands
      giveMap(world, ship.id, 'goal');
      break;
    case 'villageLand': // VIL-1: the boats go ashore at a village (sim/villages.ts)
      landAt(world, ship, command.villageId);
      break;
    case 'villageAttack':
      attackVillage(world, ship, command.men, command.means, command.style, undefined, undefined, command.mind, { torches: !!command.torches, burn: !!command.burn, salvo: !!command.salvo });
      break;
    case 'villageRound':
      noteMind(landingOf(world, ship.id)?.assault?.rec, command.mind);
      fightRound(world, ship, { style: command.style, help: command.help, block: command.block, citadel: command.citadel });
      break;
    case 'villageSiege':
      besiege(world, ship, command.on);
      break;
    case 'villageBlock':
      blockRoad(world, ship, command.on);
      break;
    case 'villageCounter':
      watchSpies(world, ship, command.villageId);
      break;
    case 'villageSortie':
      sortieBy(world, ship, command.villageId);
      break;
    case 'villageDeed':
      doDeed(world, ship, command.deed, command.road);
      break;
    case 'villageWatch':
      postWatch(world, ship, command.villageId, command.watch);
      break;
    case 'villageArms':
      giveArms(world, ship, command.villageId, command.arms);
      break;
    case 'learnSkill':
      learnSkill(world, ship, command.skill);
      break;
    case 'governor':
      governorDeal(world, ship, command.deal, command.faction);
      break;
    case 'newLife':
      newLife(world, ship, command.headingRad);
      break;
    case 'villageCommand':
      takeCommand(world, ship, command.villageId, command.on);
      break;
    case 'villagePosts':
      postMen(world, ship, command.villageId, command.men);
      break;
    case 'villageTrick':
      prepareTrick(world, ship, command.villageId, command.trick);
      break;
    case 'villageHelp':
      bringMen(world, ship, command.villageId, command.men);
      break;
    case 'villageDefend':
      defendRound(world, ship, command.villageId, command.style);
      break;
    case 'villageAnswer':
      answerTerms(world, ship, command.villageId, command.accept);
      break;
    case 'villageAssault':
      stormVillage(world, ship, command.men, command.items, command.style);
      break;
    case 'villageWithdraw':
      noteWithdraw(world, ship, command.mind);
      withdrawFrom(world, ship);
      break;
    case 'villageCrew':
      moveCrew(world, ship, command.ashore);
      break;
    case 'villageLeave':
      leaveVillage(world, ship);
      break;
    case 'acceptContract':
      acceptContract(world, ship, command.offer);
      break;
    case 'abandonContract':
      abandonContract(world, ship.id);
      break;
    case 'dropRumour':
      dropRumour(world, ship.id, command.rumourId);
      break;
    case 'buyRefit':
      buyRefit(world, ship, command.place);
      break;
    case 'mendName':
      mendName(world, ship, command.side);
      break;
    case 'incident':
      answerIncident(world, ship, command.answer);
      break;
    case 'diceStart':
      startDice(world, ship);
      break;
    case 'diceBid':
      captainSays(world, ship, { count: command.count, face: command.face });
      break;
    case 'diceCall':
      captainSays(world, ship, null);
      break;
    case 'diceNext':
      nextRound(world, ship);
      break;
    case 'diceLeave':
      leaveDice(world, ship);
      break;
    case 'buyRumour':
      buyRumour(world, ship, command.seller, undefined, command.turn);
      break;
    case 'jettison':
      // M3 step 7b: a trader throws its cargo over the side to run faster (the hold is empty afterwards).
      if ((ship.cargo ?? 0) > 0) {
        // M4-3: a part of what is left goes over the side each time (all of it when little is left), in barrels and crates you can see.
        const now = ship.cargo ?? 0;
        const thrown = now <= BOTS.jettisonMinCargo * 2 ? now : now * BOTS.jettisonShare;
        ship.cargo = Math.max(0, now - thrown);
        world.events.push({ type: 'jettison', shipId: ship.id, cargo: thrown, left: ship.cargo, x: ship.x, y: ship.y });
      }
      break;
  }
}
