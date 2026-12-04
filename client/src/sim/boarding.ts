/**
 * M4-2 (D93, D94, docs/m4-plan): boarding and capture.
 *
 *  - `canBoard`: hulls within rangeM (15 m), relative speed at most relSpeedMps (5 m/s), neither aground, neither in a
 *    port's safe water, no boarding running for either, the attacker not struck and not waiting after a repelled try.
 *  - `startBoarding` (the `board` command): a struck target is captured at once; else the two ships are locked together.
 *  - `stepBoarding`: locked ships drift with sails down; every roundSeconds both crews lose men
 *    (k x the other side's power); the defender may strike (with the "boarded" factor); it is captured when it strikes
 *    or has no men left; the attacker is repelled when its crew is too weak, it lost half its boarders, or after maxRounds.
 *  - `capture`: plunder (gold, cargo the hold takes), D64 (5% of the beaten crew joins the winner),
 *    then the captor's choice (sim/prize.ts, M4-3).
 *
 * Pure rules: numbers in data/boarding.json "boarding", seeded random numbers.
 */
import { BOARDING, SHIP_CLASSES } from './data';
import { hullGap } from './collide';
import { crewOf } from './condition';
import { applyPrizeChoice, prizeChoiceFor } from './prize';
import { protectedByPort } from './law';
import { nextRandom } from './random';
import { checkSurrender } from './surrender';
import type { Boarding, BoardingParams, ShipParams, ShipState, World } from './types';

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
  return Math.max(0, Math.min(Math.round(beatenCrew * p.joinShare), winnerFull - winnerCrew));
}

/** Plunder: tons of cargo that move from the beaten hold to the winner's (what the winner's hold still takes). */
export function cargoMoved(fromShare: number, fromHoldT: number, toShare: number, toHoldT: number): number {
  return Math.max(0, Math.min(fromShare * fromHoldT, (1 - toShare) * toHoldT));
}

/** The gold aboard; rolled from the class range the first time it is asked (seeded). */
export function goldOf(world: World, ship: ShipState): number {
  if (ship.gold === undefined) {
    const params = SHIP_CLASSES[ship.shipClass];
    const lo = params?.goldMin ?? 0;
    const hi = params?.goldMax ?? lo;
    ship.gold = Math.round(lo + (hi - lo) * nextRandom(world));
  }
  return ship.gold;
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
  if (a.team === b.team) return false; // M4-3: never your own side (a prize sails under its captor's team)
  if ((a.boardCooldown ?? 0) > 0 || crewOf(a) <= 0) return false;
  if (boardingOf(world, a.id) || boardingOf(world, b.id)) return false;
  if (protectedByPort(a) || protectedByPort(b)) return false;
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
  });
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
  const joined = menWhoJoin(crewOf(beaten), crewOf(winner), pw?.crew ?? crewOf(winner), p);
  winner.crew = crewOf(winner) + joined;
  beaten.crew = crewOf(beaten) - joined;
  delete beaten.struck;
  const retaken = beaten.prizeOf !== undefined;
  world.events.push({ type: 'captured', shipId: beaten.id, byShipId: winner.id, retaken, rounds, lostAttackers: Math.round(lostAttackers), lostDefenders: Math.round(lostDefenders), gold, cargoT: Math.round(tons), joined });
  if (world.playerId !== undefined && winner.id === world.playerId) {
    // M4-4: the player decides (window: take / prize / sink / release). Until then the prize lies still under a white flag.
    beaten.struck = { byShipId: winner.id, seconds: 0, aloneSeconds: 0 };
    world.prizeWindow = { captorId: winner.id, prizeId: beaten.id };
    world.events.push({ type: 'prizeAsk', shipId: beaten.id, byShipId: winner.id });
    return;
  }
  // M4-3 (D94): a bot captor decides by the rule: prize, sink or release.
  applyPrizeChoice(world, winner, beaten, prizeChoiceFor(world, winner, beaten));
}

function endBoarding(world: World, b: Boarding): void {
  world.boardings = (world.boardings ?? []).filter((x) => x !== b);
  if (world.boardings.length === 0) delete world.boardings;
}

/** One round of the fight. */
function fightRound(world: World, b: Boarding, att: ShipState, def: ShipState, pa: ShipParams, pd: ShipParams, p: BoardingParams): void {
  b.round++;
  const roll = (): number => p.rollMin + (p.rollMax - p.rollMin) * nextRandom(world);
  const powA = boardingPower(crewOf(att), pa.crew, att.battleSkill ?? 0, 0, roll(), false, p);
  const powD = boardingPower(crewOf(def), pd.crew, def.battleSkill ?? 0, 0, roll(), true, p);
  att.crew = crewOf(att) - roundLoss(powD, crewOf(att), p);
  def.crew = crewOf(def) - roundLoss(powA, crewOf(def), p);
  const lostA = b.startAttackers - crewOf(att);
  const lostD = b.startDefenders - crewOf(def);
  // M4-10 (arena 4 Dec: 101 boardings, 0 repelled: a defender struck in the first rounds even while it had more men):
  // a defender strikes in a round only when it has fewer men than the boarders (times boardStrikeRatio).
  const losing = crewOf(def) * p.boardStrikeRatio < crewOf(att);
  if (crewOf(def) <= 0 || (losing && checkSurrender(world, def, att.id, 'boarded'))) {
    endBoarding(world, b);
    capture(world, att, def, b.round, lostA, lostD, p);
    return;
  }
  const weak = crewOf(att) < pa.crew * p.repelShare || lostA > b.startAttackers * p.repelLossShare || crewOf(att) <= 0;
  if (weak || b.round >= p.maxRounds) {
    endBoarding(world, b);
    att.boardCooldown = p.cooldownSeconds;
    world.events.push({ type: 'repelled', shipId: att.id, targetId: def.id, rounds: b.round, lostAttackers: Math.round(lostA), lostDefenders: Math.round(lostD) });
  }
}

/** Every step (after the ships moved): cooldowns, locked pairs, rounds. */
export function stepBoarding(world: World, dt: number, p: BoardingParams = BOARDING): void {
  for (const s of world.ships) {
    if (s.boardCooldown !== undefined) {
      s.boardCooldown -= dt;
      if (s.boardCooldown <= 0) delete s.boardCooldown;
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
    const v = Math.min(att.speed, def.speed);
    att.speed = v;
    def.speed = v;
    def.x = att.x + b.offsetX;
    def.y = att.y + b.offsetY;
    b.seconds += dt;
    if (b.seconds >= (b.round + 1) * p.roundSeconds) fightRound(world, b, att, def, pa, pd, p);
  }
}
