/**
 * M4-2 (D93, D94, docs/m4-plan): boarding and capture.
 *
 *  - `canBoard`: hulls within rangeM (15 m), relative speed at most relSpeedMps (5 m/s), neither aground, neither in a
 *    port's safe water, no boarding running for either, the attacker not struck and not waiting after a repelled try.
 *  - `startBoarding` (the `board` command): a struck target is captured at once; else the two ships are locked together.
 *  - `stepBoarding`: locked ships drift with sails down; M4e-2 (D102): the fight goes in WAVES (sim/boarding2.ts). A bot or AUTO
 *    side plans at once (sim/boardingBot.ts), a manual player's side waits for his plan; a wave is due every WAVE.waveSeconds.
 *    A defender strikes only when it is losing; it is captured when it strikes or has no men left; the attacker is repelled
 *    when its morale or crew is too low, or after maxWaves; all ropes cut: the ships part; a ransom may end it (parley).
 *  - `capture`: plunder (gold, cargo the hold takes), D64 (5% of the beaten crew joins the winner),
 *    then the captor's choice (sim/prize.ts, M4-3).
 *
 * Pure rules: numbers in data/boarding.json "boarding", seeded random numbers.
 */
import { onTheSecond } from './time';
import { inCare } from './governorJobs';
import { goldOf } from './purse';
import { touchesLand } from './land';
import { BOARD_CRIES, BOARDING, crewCap, ISLANDS, NET, SHIP_CLASSES, WAVE } from './data';
import { captainOf, inPlunderWindow } from './captains';
import { hullGap } from './collide';
import { crewOf, wholeCrew } from './condition';
import { applyPrizeChoice, prizeChoiceFor } from './prize';
import { protectedByPort } from './law';
import { nextRandom } from './random';
import { inTruce, startTruce } from './truce';
import { checkSurrender } from './surrender';
import { counterStyle, fitAttack, fitDefence, gainVeterancy, itemsUsed, nestPlaces, officerFactor, officersLeft, resolveWave } from './boarding2';
import { bosunAttackPost, bosunDefencePost, botAnswersOffer, botAnswersRansom, botParleyShare, makeCry, pickChoice, pickStyle, postAttack, postDefence, presetFor } from './boardingBot';
import { isPirate } from './nation';
import { addRound, closeReport } from './battleRecord';
import { DAYLIGHT, nightStormFactor } from './daylight';
import type { AttackPlan, BoardCry, Boarding, BoardingParams, Commander, CrewKind, DefencePlan, Island, MindWhy, ReportEnd, ReportOrder, ShipState, WaveStyle, World } from './types';

/** The fighting power of a crew (plan 4.7): men x skills x a roll; the defender's bonus; a beaten crew fights worse. */
export function boardingPower(crew: number, fullCrew: number, battleSkill: number, moraleSkill: number, roll: number, defender: boolean, p: BoardingParams = BOARDING): number {
  const beaten = fullCrew > 0 && crew / fullCrew < p.beatenShare ? p.beatenFactor : 1;
  return crew * (1 + p.battleBonus * battleSkill + p.moraleBonus * moraleSkill) * roll * (defender ? p.defenderBonus : 1) * beaten;
}

/** Men lost in one round to a side of this power (never more than the crew there is). */
export function roundLoss(otherPower: number, crew: number, p: BoardingParams = BOARDING): number {
  return Math.min(crew, Math.round(p.lossPerPower * otherPower));
}

/** D64: how many of the beaten crew join the winner (never above the winner's full crew). */
export function menWhoJoin(beatenCrew: number, winnerCrew: number, winnerFull: number, p: BoardingParams = BOARDING): number {
  // M4c-9 (D101): a winner short of men (below `pressBelow` of its full crew) also presses captives into service.
  const share = p.joinShare + (winnerFull > 0 && winnerCrew / winnerFull < p.pressBelow ? p.pressShare : 0);
  return Math.max(0, Math.min(Math.round(beatenCrew * share), winnerFull - winnerCrew));
}

/** Plunder: tons of cargo that move from the beaten hold to the winner's (what the winner's hold still takes). */
export function cargoMoved(fromShare: number, fromHoldT: number, toShare: number, toHoldT: number): number {
  return Math.max(0, Math.min(fromShare * fromHoldT, (1 - toShare) * toHoldT));
}

export function relativeSpeed(a: ShipState, b: ShipState): number {
  return Math.hypot(a.speed * Math.cos(a.headingRad) - b.speed * Math.cos(b.headingRad), a.speed * Math.sin(a.headingRad) - b.speed * Math.sin(b.headingRad));
}

/** Is either ship in a boarding now? */
export function boardingOf(world: World, shipId: number): Boarding | undefined {
  return world.boardings?.find((b) => b.attackerId === shipId || b.defenderId === shipId);
}

/** May `a` board `b` now? */
export function canBoard(world: World, a: ShipState, b: ShipState, p: BoardingParams = BOARDING): boolean {
  if (a.id === b.id || a.sunk || b.sunk || a.struck || a.aground || b.aground) return false;
  if (inPlunderWindow(world, a.id) || inPlunderWindow(world, b.id)) return false; // MP-10: a prize waiting for her captor's choice is nobody else's
  if (a.team === b.team) return false; // M4-3: never your own side (a prize sails under its captor's team)
  if (inTruce(world, a.id, b.id)) return false; // M4g-2 (your log 8 Dec 19:18: repelled at 09:00, grappled again at 09:06): the pause after a boarding forbids a new one too
  if ((a.boardCooldown ?? 0) > 0 || crewOf(a) <= 0) return false;
  if (boardingOf(world, a.id) || boardingOf(world, b.id)) return false;
  if (protectedByPort(a) || protectedByPort(b)) return false;
  // CR-3b: with her guardian at hand nobody grapples a merchant in his care (your guns have the time to answer); he may shoot her down
  if (!b.struck && world.bots.some((q) => q.shipId === b.id && q.ward !== undefined && inCare(world, q, b))) return false;
  const pa = SHIP_CLASSES[a.shipClass];
  const pb = SHIP_CLASSES[b.shipClass];
  if (!pa || !pb) return false;
  return hullGap(a, pa, b, pb) <= p.rangeM && relativeSpeed(a, b) <= p.relSpeedMps;
}

/** The `board` command. Returns true when a boarding began (or a struck ship was taken at once). */
export function startBoarding(world: World, a: ShipState, b: ShipState, p: BoardingParams = BOARDING): boolean {
  if (!canBoard(world, a, b, p)) return false;
  const struck = !!b.struck;
  world.events.push({ type: 'boarding', shipId: a.id, targetId: b.id, attackers: Math.round(crewOf(a)), defenders: Math.round(crewOf(b)), struck });
  if (struck) {
    capture(world, a, b, 0, 0, 0, p);
    return true;
  }
  (world.boardings ??= []).push({
    attackerId: a.id,
    defenderId: b.id,
    round: 0,
    seconds: 0,
    startAttackers: crewOf(a),
    startDefenders: crewOf(b),
    offsetX: b.x - a.x,
    offsetY: b.y - a.y,
    clock: 0,
    ropes: 0,
    thrown: false,
    moraleA: WAVE.moraleStart,
    moraleD: WAVE.moraleStart,
    lostA: 0,
    lostD: 0,
    parleys: 0,
  });
  const now = world.boardings![world.boardings!.length - 1]!;
  now.rec = { kind: 'boarding', from: world.tick, to: world.tick, night: nightStormFactor(world) < (1 + DAYLIGHT.nightStormDefence) / 2, attId: a.id, attBy: byOf(world, a.id, false), attMen: Math.round(crewOf(a)), defId: b.id, defMen: Math.round(crewOf(b)), rounds: [], end: 'cut', lostA: 0, lostD: 0, gold: 0 }; // LOG-1
  callStyles(world, now, a, b);
  return true;
}

/** The beaten ship is taken: plunder, men join (D64), then (M4-2) it is scuttled. */
export function capture(world: World, winner: ShipState, beaten: ShipState, rounds: number, lostAttackers: number, lostDefenders: number, p: BoardingParams = BOARDING): void {
  const pw = SHIP_CLASSES[winner.shipClass];
  const pb = SHIP_CLASSES[beaten.shipClass];
  const gold = goldOf(world, beaten);
  winner.gold = goldOf(world, winner) + gold;
  beaten.gold = 0;
  const tons = cargoMoved(beaten.cargo ?? 0, pb?.holdT ?? 0, winner.cargo ?? 0, pw?.holdT ?? 0);
  if (tons > 0 && pw?.holdT && pb?.holdT) {
    winner.cargo = Math.min(1, (winner.cargo ?? 0) + tons / pw.holdT);
    beaten.cargo = Math.max(0, (beaten.cargo ?? 0) - tons / pb.holdT);
  }
  // M4c-3: men are counted whole from here on (what the plunder window shows is what goes and what stays)
  winner.crew = wholeCrew(winner);
  beaten.crew = wholeCrew(beaten);
  const joined = menWhoJoin(beaten.crew, winner.crew, pw ? crewCap(winner.shipClass) : winner.crew, p);
  winner.crew += joined;
  beaten.crew -= joined;
  delete beaten.struck;
  const beatenBot = world.bots.find((bt) => bt.shipId === beaten.id);
  if (beatenBot) delete beatenBot.renegade; // UI 5: a renegade that is taken stops being one (ordinary sails, the winner's flag)
  const retaken = beaten.prizeOf !== undefined;
  if (rounds > 0) gainVeterancy(winner); // M4e-5c: a fought boarding won (a struck ship taken without a fight teaches nothing)
  world.events.push({ type: 'captured', shipId: beaten.id, byShipId: winner.id, retaken, rounds, lostAttackers: Math.round(lostAttackers), lostDefenders: Math.round(lostDefenders), gold, cargoT: Math.round(tons), joined });
  const captain = captainOf(world, winner.id);
  if (captain) {
    // M4-4: the captain decides (window: take / prize / sink / release). Until then the prize lies still under a white flag.
    // MP-1: each living captain has his own window.
    beaten.struck = { byShipId: winner.id, seconds: 0, aloneSeconds: 0 };
    captain.prizeWindow = { prizeId: beaten.id, openedTick: world.tick };
    world.events.push({ type: 'prizeAsk', shipId: beaten.id, byShipId: winner.id });
    return;
  }
  // M4-3 (D94): a bot captor decides by the rule: prize, sink or release.
  applyPrizeChoice(world, winner, beaten, prizeChoiceFor(world, winner, beaten));
}

/** The ropes and items a ship carries for boarding (class stock until the M5 market; refilled free in port). */
export function boardStock(ship: ShipState): { ropes: number; items: number; pikes: number } {
  const full = WAVE.stock[ship.shipClass] ?? { ropes: 12, items: 4, pikes: 24 };
  return { ropes: ship.boardRopes ?? full.ropes, items: ship.boardItems ?? full.items, pikes: ship.boardPikes ?? full.pikes };
}

/** LOG-1: who commands this side: a bot, a person with his own plan, or his bosun (AUTO, or the plan came too late). */
function byOf(world: World, shipId: number, planned: boolean): Commander {
  if (!captainOf(world, shipId)) return 'bot';
  return planned || isManual(world, shipId, 'attack') ? 'human' : 'bosun';
}

export function endBoarding(world: World, b: Boarding, end: ReportEnd = 'cut', gold = 0): void {
  closeReport(world, b.rec, end, gold);
  const att = world.ships.find((s) => s.id === b.attackerId);
  if (att && b.ropes > 0) att.boardRopes = boardStock(att).ropes + b.ropes; // ropes still holding come back
  world.boardings = (world.boardings ?? []).filter((x) => x !== b);
  if (world.boardings.length === 0) delete world.boardings;
}

/** Is this ship's side of a boarding (attack or defence) waiting for its captain's own plan? MP-1: per captain. */
function isManual(world: World, shipId: number, _side: 'attack' | 'defence'): boolean {
  return captainOf(world, shipId)?.manualBoarding === true;
}

/** BS-1a: whose crew it is: pirates and renegades, merchants, or the navy of a nation (how often their captain lies). */
export function crewKind(world: World, ship: ShipState): CrewKind {
  if (isPirate(ship) || world.bots.some((bt) => bt.shipId === ship.id && bt.renegade)) return 'pirate';
  return SHIP_CLASSES[ship.shipClass]?.trader ? 'trader' : 'navy';
}

/**
 * BS-1a: before each wave every side without a person in command picks its style and its captain cries out. It happens before
 * the other side plans and knows nothing of that plan. A living captain (manual) cries nothing yet (step BS-1d).
 */
function callStyles(world: World, b: Boarding, att: ShipState, def: ShipState): void {
  if (b.calledRound === b.round) return;
  b.calledRound = b.round;
  delete b.nextA;
  delete b.nextD;
  delete b.cryA;
  delete b.cryD;
  const one = (me: ShipState, foe: ShipState, side: 'attack' | 'defence', morale: number, foeLast: WaveStyle | undefined, down: number): void => {
    if (isManual(world, me.id, side)) return;
    const { style, why } = pickChoice(world, foeLast, presetFor(crewOf(me) / Math.max(1, crewOf(foe)), morale));
    const cry = makeCry(world, style, crewKind(world, me), officersLeft(me.shipClass, down) <= 0);
    if (side === 'attack') {
      b.nextA = style;
      if (b.rec) b.rec.whyA = why;
      b.cryA = cry;
    } else {
      b.nextD = style;
      if (b.rec) b.rec.whyD = why;
      b.cryD = cry;
    }
    if (captainOf(world, foe.id)) world.events.push({ type: 'boardCry', shipId: me.id, targetId: foe.id, wave: b.round + 1, style: cry.style, text: BOARD_CRIES[cry.style][cry.line] ?? '' });
  };
  one(att, def, 'attack', b.moraleA, b.styleD, b.downA ?? 0);
  one(def, att, 'defence', b.moraleD, b.styleA, b.downD ?? 0);
}

/** M4e-4: the defender strikes in the boarding (your capitulation): the attacker takes the ship as after a won wave. */
export function yieldBoarding(world: World, b: Boarding, att: ShipState, def: ShipState, p: BoardingParams = BOARDING): void {
  world.events.push({ type: 'yielded', shipId: def.id, byShipId: att.id, waves: b.round });
  endBoarding(world, b, 'yielded');
  capture(world, att, def, b.round, b.lostA, b.lostD, p);
}

/** M4e-3: the attacker leaves by his own choice: he casts off the ropes he still holds, and waits as after a repulse. */
export function leaveBoarding(world: World, b: Boarding, att: ShipState, p: BoardingParams = BOARDING): void {
  world.events.push({ type: 'withdrew', shipId: b.attackerId, targetId: b.defenderId, waves: b.round });
  endBoarding(world, b, 'withdrew');
  att.boardCooldown = p.cooldownSeconds;
  startTruce(world, att.id, b.defenderId);
}

/** BS-1a: the share of the ropes cut in the last wave (null: no wave yet). */
function lastCut(b: Boarding): number | null {
  return b.report ? b.report.ropesCut / Math.max(1, b.report.ropesCut + b.report.ropesLeft) : null;
}

/** The plan a bot (or AUTO) makes for the attacker now. */
export function autoAttackPlan(world: World, b: Boarding, att: ShipState): AttackPlan {
  const stock = boardStock(att);
  const post = bosunAttackPost(world, lastCut(b) ?? 0);
  const aim = post === 'masts' && nextRandom(world) < WAVE.botOfficerAim ? 'officer' : 'cutters';
  return postAttack(post, crewOf(att), stock.ropes, stock.items, b.ropes, b.thrown, nestPlaces(att.shipClass), b.nextA ?? heardStyle(b.cryD) ?? pickStyle(world, b.styleD, 'balanced'), aim);
}

/** The plan a bot (or AUTO) makes for the defender now. */
export function autoDefencePlan(world: World, b: Boarding, att: ShipState, def: ShipState): DefencePlan {
  const stock = boardStock(def);
  const post = bosunDefencePost(world, crewOf(def) / Math.max(1, crewOf(att)), b.moraleD, lastCut(b));
  const aim = post === 'masts' && nextRandom(world) < WAVE.botOfficerAim ? 'officer' : 'boarders';
  return postDefence(post, crewOf(def), b.ropes, b.thrown, stock.items, nestPlaces(def.shipClass), b.nextD ?? heardStyle(b.cryA) ?? pickStyle(world, b.styleA, 'balanced'), aim);
}

/** BS-1a: a late captain's side (LAN) answers the cry it heard. */
function heardStyle(cry: BoardCry | undefined): WaveStyle | undefined {
  return cry && counterStyle(cry.style);
}

/** The ships part (all ropes cut) or the defender pays: both are free of each other. */
function partShips(world: World, b: Boarding, att: ShipState, def: ShipState, cooldown: number, end: ReportEnd, gold = 0): void {
  endBoarding(world, b, end, gold);
  att.boardCooldown = cooldown;
  startTruce(world, att.id, def.id);
  def.boardCooldown = Math.max(def.boardCooldown ?? 0, cooldown / 2);
}

/** UI 3: a ransom can be paid only when it comes to at least 1 gold of what the payer really has; with an empty purse there is nothing to talk about, they fight. */
export function canPayRansom(world: World, def: ShipState, share: number): boolean {
  const gold = Math.floor(goldOf(world, def));
  return gold >= 1 && Math.round(gold * share) >= 1;
}

/** The defender pays `share` of its gold and the ships part. */
export function payRansom(world: World, b: Boarding, att: ShipState, def: ShipState, share: number): void {
  // UI 3: never more than the payer has, never below nothing (a ransom of 0 gold is no deal at all).
  const gold = Math.max(0, Math.min(Math.floor(goldOf(world, def)), Math.round(goldOf(world, def) * share)));
  def.gold = goldOf(world, def) - gold;
  att.gold = goldOf(world, att) + gold;
  world.events.push({ type: 'ransom', shipId: att.id, targetId: def.id, gold, waves: b.round });
  partShips(world, b, att, def, WAVE.ransomCooldownSeconds, 'ransom', gold);
}

/** One wave: both plans are fitted to what is aboard, resolved, and the losses applied; then the boarding may end. */
function fightWave(world: World, b: Boarding, att: ShipState, def: ShipState, pa: ShipParamsLike, p: BoardingParams): void {
  const stockA = boardStock(att);
  const stockD = boardStock(def);
  const rawA = b.attPlan ?? autoAttackPlan(world, b, att);
  const rawD = b.defPlan ?? autoDefencePlan(world, b, att, def);
  const planA = fitAttack(rawA, crewOf(att), stockA.ropes, stockA.items, b.ropes, b.thrown, WAVE, nestPlaces(att.shipClass));
  const planD = fitDefence(rawD, crewOf(def), stockD.items, nestPlaces(def.shipClass));
  if (!b.thrown) {
    b.thrown = true;
    b.ropes = planA.ropes;
    att.boardRopes = stockA.ropes - planA.ropes;
  }
  att.boardItems = stockA.items - itemsUsed(planA);
  def.boardItems = stockD.items - itemsUsed(planD);
  const reserve = Math.max(0, Math.floor(crewOf(def)) - planD.line1 - planD.line2 - planD.snipers - planD.cutters);
  const r = resolveWave(
    { ropes: b.ropes, a: planA, d: planD, aSkill: att.battleSkill ?? 0, dSkill: def.battleSkill ?? 0, aVeteran: att.veterancy ?? 0, dVeteran: def.veterancy ?? 0, aMorale: b.moraleA, dMorale: b.moraleD, dReserve: reserve,
      aOfficers: officersLeft(att.shipClass, b.downA ?? 0), dOfficers: officersLeft(def.shipClass, b.downD ?? 0), aPower: officerFactor(att.shipClass, b.downA ?? 0), dPower: officerFactor(def.shipClass, b.downD ?? 0), dPikes: stockD.pikes },
    () => nextRandom(world),
    WAVE,
    p,
  );
  // LOG-1: a style without a plan of one's own comes from the call before the wave, else (a late captain) from the shout he heard.
  const order = (id: number, plan: AttackPlan | DefencePlan, own: boolean, called: WaveStyle | undefined, why: MindWhy | undefined, heard: BoardCry | undefined, cry: BoardCry | undefined): ReportOrder => ({
    by: own ? byOf(world, id, true) : captainOf(world, id) ? 'bosun' : 'bot',
    style: plan.style,
    ...(own ? {} : { why: called ? (why ?? 'guess') : heard ? 'cry' : 'guess' }),
    ...(cry ? { cry: cry.style } : {}),
    board: plan,
  });
  addRound(b.rec, {
    n: b.round + 1,
    phase: 'wave',
    a: order(att.id, planA, !!b.attPlan, b.nextA, b.rec?.whyA, b.cryD, b.cryA),
    d: order(def.id, planD, !!b.defPlan, b.nextD, b.rec?.whyD, b.cryA, b.cryD),
    menA: [Math.round(crewOf(att))],
    menD: [Math.round(crewOf(def))],
    lostA: r.lostA,
    lostD: r.lostD,
    spiritA: Math.round(b.moraleA * 100),
    spiritD: Math.round(b.moraleD * 100),
    ropes: r.ropesLeft,
  });
  att.crew = Math.max(0, crewOf(att) - r.lostA);
  def.crew = Math.max(0, crewOf(def) - r.lostD);
  if (r.pikesBroken > 0) def.boardPikes = Math.max(0, stockD.pikes - r.pikesBroken);
  if (r.officerA) b.downA = (b.downA ?? 0) + 1;
  if (r.officerD) b.downD = (b.downD ?? 0) + 1;
  const woundedA = Math.round(r.lostA * WAVE.woundedShare);
  const woundedD = Math.round(r.lostD * WAVE.woundedShare);
  b.woundedA = (b.woundedA ?? 0) + woundedA;
  b.woundedD = (b.woundedD ?? 0) + woundedD;
  b.round++;
  b.lostA += r.lostA;
  b.lostD += r.lostD;
  b.ropes = r.ropesLeft;
  b.moraleA = r.aMorale;
  b.moraleD = r.dMorale;
  b.styleA = planA.style;
  b.styleD = planD.style;
  b.clock = 0;
  delete b.attPlan;
  delete b.defPlan;
  delete b.waiting;
  b.report = { wave: b.round, lostA: r.lostA, lostD: r.lostD, ropesCut: r.ropesCut, ropesLeft: r.ropesLeft, crossed: r.crossed, broke: r.broke, decks: r.decks, officerA: r.officerA, officerD: r.officerD, styleA: planA.style, styleD: planD.style, styleWinner: r.styleWinner, woundedA, woundedD, pikesBroken: r.pikesBroken };
  world.events.push({ type: 'boardWave', shipId: att.id, targetId: def.id, wave: b.round, lostAttackers: r.lostA, lostDefenders: r.lostD, ropesCut: r.ropesCut, ropesLeft: r.ropesLeft, report: b.report });
  // How it ends.
  if (crewOf(def) <= 0) {
    endBoarding(world, b, 'won');
    capture(world, att, def, b.round, b.lostA, b.lostD, p);
    return;
  }
  // M4-10: a defender strikes only when it is losing (its men x boardStrikeRatio fewer than the boarders on its decks).
  const losing = crewOf(def) * p.boardStrikeRatio < Math.max(r.survivors, 1);
  // Calibration 5 Dec: the decks are taken and the men left below are few: the ship is taken without a surrender roll.
  const overrun = r.decks && crewOf(def) < Math.max(r.survivors, 1) * WAVE.decksCaptureRatio;
  if (overrun || ((r.decks || b.moraleD < WAVE.repelMorale) && losing && checkSurrender(world, def, att.id, 'boarded'))) {
    endBoarding(world, b, 'won');
    capture(world, att, def, b.round, b.lostA, b.lostD, p);
    return;
  }
  if (r.ropesLeft <= 0) {
    world.events.push({ type: 'parted', shipId: att.id, targetId: def.id, waves: b.round });
    partShips(world, b, att, def, p.cooldownSeconds, 'parted');
    return;
  }
  // Calibration 5 Dec: heavy losses throw the attacker back only while he is losing the exchange (a larger share of his men than theirs).
  const weak = thrownBack({ men: crewOf(att), theirs: crewOf(def), full: pa.crew, lost: b.lostA, start: b.startAttackers, theirLost: b.lostD, theirStart: b.startDefenders, morale: b.moraleA }, p.repelShare);
  // Calibration 5 Dec: after the last wave a defender heavily outnumbered on its own decks gives up.
  if (b.round >= WAVE.maxWaves && !weak && crewOf(att) >= crewOf(def) * WAVE.decksCaptureRatio) {
    endBoarding(world, b, 'won');
    capture(world, att, def, b.round, b.lostA, b.lostD, p);
    return;
  }
  if (weak || b.round >= WAVE.maxWaves) {
    endBoarding(world, b, 'lost');
    att.boardCooldown = p.cooldownSeconds;
    startTruce(world, att.id, def.id);
    gainVeterancy(def); // M4e-5c: the defenders threw the boarders back
    world.events.push({ type: 'repelled', shipId: att.id, targetId: def.id, rounds: b.round, lostAttackers: Math.round(b.lostA), lostDefenders: Math.round(b.lostD) });
    return;
  }
  callStyles(world, b, att, def);
}

/**
 * Are the boarders thrown back after a wave? Too few of a full crew left, heavy losses while they lose the exchange, or no courage left.
 * VB-2d (your yes 26 Dec; log 00:44: 9 men against 4 were thrown back): never while they have 1.6 times the men of the defender.
 */
export function thrownBack(x: { men: number; theirs: number; full: number; lost: number; start: number; theirLost: number; theirStart: number; morale: number }, repelShare: number): boolean {
  if (x.men <= 0) return true;
  if (x.men >= x.theirs * WAVE.decksCaptureRatio) return false;
  const losing = x.lost / Math.max(1, x.start) > x.theirLost / Math.max(1, x.theirStart);
  return x.men < x.full * repelShare || (losing && x.lost > x.start * WAVE.repelLossShare * (1 - WAVE.reserveShare)) || x.morale < WAVE.repelMorale;
}

interface ShipParamsLike {
  crew: number;
}

/** BS-1a: the attacker answers an offer with his own sum: the same talk goes on, now the defender pays or fights. */
export function counterOffer(world: World, b: Boarding, att: ShipState, def: ShipState, share: number): void {
  b.parley = { share, from: 'attacker', counter: true };
  world.events.push({ type: 'parleyCounter', shipId: att.id, targetId: def.id, share, gold: Math.round(goldOf(world, def) * share) });
}

/** A parley: the defender answers (a bot or AUTO at once; a manual player's screen waits). Returns true while it is open. */
function stepParley(world: World, b: Boarding, att: ShipState, def: ShipState, p: BoardingParams): boolean {
  if (!b.parley) return false;
  if (b.parley.from === 'defender') {
    // M4e-4: the defender offered; the attacker answers (a player attacker by boardAnswer, a bot by its rule).
    if (isManual(world, att.id, 'attack') && !answerLate(world, b, att.id, def.id)) {
      b.waiting = 'parley';
      return true;
    }
    const share = b.parley.share;
    const reply = canPayRansom(world, def, share) ? botAnswersOffer(crewOf(att), crewOf(def), b.moraleA, share, goldOf(world, def)) : ({ answer: 'refuse' } as const);
    delete b.parley;
    delete b.waiting;
    if (reply.answer === 'counter') {
      counterOffer(world, b, att, def, reply.share);
      return stepParley(world, b, att, def, p); // answered at once, or the screen is told to wait
    }
    if (reply.answer === 'accept') {
      payRansom(world, b, att, def, share);
      return true;
    }
    world.events.push({ type: 'parleyRefused', shipId: att.id, targetId: def.id, share, from: 'defender' });
    return false;
  }
  if (isManual(world, def.id, 'defence')) {
    if (answerLate(world, b, def.id, att.id)) {
      // MP-2: a LAN captain did not answer the demand in time: refused
      const share = b.parley.share;
      delete b.parley;
      delete b.waiting;
      world.events.push({ type: 'parleyRefused', shipId: def.id, targetId: att.id, share, from: 'attacker' });
      return false;
    }
    b.waiting = 'parley';
    return true;
  }
  const answer = canPayRansom(world, def, b.parley.share) ? botAnswersRansom(crewOf(def), crewOf(att), b.moraleD, b.parley.share) : 'refuse';
  const share = b.parley.share;
  delete b.parley;
  delete b.waiting;
  void p;
  if (answer === 'accept') {
    payRansom(world, b, att, def, share);
    return true; // audit 5 Dec: the boarding is over; no wave may follow in this step
  }
  world.events.push({ type: 'parleyRefused', shipId: def.id, targetId: att.id, share, from: 'attacker' });
  return false;
}

/** Every step (after the ships moved): cooldowns, locked pairs, waves. */
export function stepBoarding(world: World, dt: number, p: BoardingParams = BOARDING, islands: readonly Island[] = ISLANDS): void {
  for (const s of world.ships) {
    if (s.boardCooldown !== undefined) {
      s.boardCooldown -= dt;
      if (s.boardCooldown <= 0) delete s.boardCooldown;
    }
  }
  // Ropes and items are refilled free in port (until the M5 market).
  if (onTheSecond(world)) {
    for (const s of world.ships) {
      if (s.boardRopes !== undefined || s.boardItems !== undefined || s.boardPikes !== undefined) {
        const full = WAVE.stock[s.shipClass];
        if (full && protectedByPort(s)) {
          s.boardRopes = full.ropes;
          s.boardItems = full.items;
          s.boardPikes = full.pikes;
        }
      }
    }
  }
  for (const b of [...(world.boardings ?? [])]) {
    const att = world.ships.find((s) => s.id === b.attackerId);
    const def = world.ships.find((s) => s.id === b.defenderId);
    const pa = att ? SHIP_CLASSES[att.shipClass] : undefined;
    const pd = def ? SHIP_CLASSES[def.shipClass] : undefined;
    if (!att || !def || !pa || !pd || att.sunk || def.sunk) {
      endBoarding(world, b); // one of them went down (a third ship's shot): the fight is over
      continue;
    }
    // Locked: both drift together with sails down, the defender held at its place beside the attacker.
    for (const s of [att, def]) {
      s.sailLevel = 0;
      s.rudder = 0;
    }
    callStyles(world, b, att, def); // (a boarding from an old save has none yet)
    const v = Math.min(att.speed, def.speed);
    att.speed = v;
    def.speed = v;
    const x = att.x + b.offsetX;
    const y = att.y + b.offsetY;
    if (touchesLand({ ...def, x, y }, pd, islands)) {
      // AU2-1b: the shore: beside the attacker there is land. Both stop where they float, and that is their place from now on.
      att.speed = 0;
      def.speed = 0;
      b.offsetX = def.x - att.x;
      b.offsetY = def.y - att.y;
    } else {
      def.x = x;
      def.y = y;
    }
    b.seconds += dt;
    // MP-2: the time a person has been keeping the boarding waiting (LAN timers); any answer or wave ends the wait.
    if (b.waiting) b.waitSeconds = (b.waitSeconds ?? 0) + dt;
    else delete b.waitSeconds;
    if (stepParley(world, b, att, def, p)) continue;
    b.clock += dt;
    // MP-2: in a LAN game a side whose plan is late fights this wave AUTO.
    const late = planLate(world, b);
    const manualA = isManual(world, att.id, 'attack') && !(late && !b.attPlan);
    const manualD = isManual(world, def.id, 'defence') && !(late && !b.defPlan);
    if (late && b.waiting && b.waiting !== 'parley') {
      const who = b.waiting === 'attacker' ? att : def;
      world.events.push({ type: 'netTimeout', shipId: who.id, otherId: who === att ? def.id : att.id, what: 'plan' });
      delete b.waiting;
    }
    const due = (manualA || manualD || b.clock >= WAVE.waveSeconds) && (!manualA || !!b.attPlan) && (!manualD || !!b.defPlan);
    if (!due) {
      if (manualA && !b.attPlan) b.waiting = 'attacker';
      else if (manualD && !b.defPlan) b.waiting = 'defender';
      continue;
    }
    // A bot attacker may ask for a ransom at the start of a later wave (once per wave).
    if (!b.parley && !manualA && b.round >= WAVE.parleyMinWave - 1 && b.parleyAskedWave !== b.round && canPayRansom(world, def, 0.25)) {
      b.parleyAskedWave = b.round;
      const share = botParleyShare(world, b.round + 1, b.parleys, b.moraleD, crewOf(att) / Math.max(1, crewOf(def)));
      if (share > 0) {
        b.parley = { share, from: 'attacker' };
        b.parleys++;
        // M4g-5 (your log 9 Dec): answered (or the screen told to wait) in the same step, because the boarding screen runs one step per order.
        if (stepParley(world, b, att, def, p)) continue;
      }
    }
    fightWave(world, b, att, def, pa, p);
  }
}

/** MP-2: in a LAN game, has the waiting plan run out of time (data/net.json `boardPlanSeconds`)? */
export function planLate(world: World, b: Boarding): boolean {
  return !!world.net && b.waiting !== undefined && b.waiting !== 'parley' && (b.waitSeconds ?? 0) >= NET.boardPlanSeconds;
}

/** MP-2: in a LAN game, has the answer to a ransom run out of time? Then it counts as REFUSE (the event says so). */
function answerLate(world: World, b: Boarding, captainId: number, otherId: number): boolean {
  if (!world.net || b.waiting !== 'parley' || (b.waitSeconds ?? 0) < NET.parleyAnswerSeconds) return false;
  world.events.push({ type: 'netTimeout', shipId: captainId, otherId, what: 'answer' });
  return true;
}
