import { boardingOf, canPayRansom, counterOffer, leaveBoarding, payRansom, startBoarding, yieldBoarding } from '../boarding';
import { WAVE } from '../data';
import { applyPrizeChoice } from '../prize';
import { isHuman, prizeWindowOf } from '../captains';
import { clamp } from '../math';
import type { CommandHandlers } from './handlers';

/** Boarding and prizes (sim/boarding.ts, sim/prize.ts). */
export const boardingCommands = {
  prizeDecision: (world, ship, command) => {
    // M4-3: the captor decides about a ship it has taken (sim/prize.ts). Used by the player's window from M4-4.
    const prize = world.ships.find((s) => s.id === command.prizeId);
    // A captain's choice counts only while his own window is open for that prize (MP-1: each captain has his own).
    if (prize && (!isHuman(world, ship.id) || prizeWindowOf(world, ship.id)?.prizeId === prize.id)) applyPrizeChoice(world, ship, prize, command.choice);
  },
  board: (world, ship, command) => {
    // M4-2 (D93): grapple and board when the rules allow (sim/boarding.ts); otherwise nothing happens.
    const target = world.ships.find((s) => s.id === command.targetId);
    if (target) startBoarding(world, ship, target);
  },
  boardPlan: (world, ship, command) => {
    // M4e-2 (D102): the plan of the next wave, for the attacker's or the defender's side of this ship's boarding.
    const b = boardingOf(world, ship.id);
    if (!b) return;
    if (b.attackerId === ship.id && 'boarders' in command.plan) b.attPlan = command.plan;
    else if (b.defenderId === ship.id && 'line1' in command.plan) b.defPlan = command.plan;
  },
  boardParley: (world, ship, command) => {
    // The attacker asks for a share of the defender's gold, at most maxParleys times, never less than before.
    // M4e-4: the defender may offer one too (the attacker answers); both count toward the same maxParleys.
    const b = boardingOf(world, ship.id);
    if (!b || b.parley || b.parleys >= WAVE.maxParleys) return;
    const payer = world.ships.find((x) => x.id === b.defenderId);
    if (!payer || !canPayRansom(world, payer, clamp(command.share, 0, 1))) return; // UI 3: an empty purse: no ransom to ask or offer
    if (b.attackerId === ship.id) b.parley = { share: clamp(command.share, 0, 1), from: 'attacker' };
    else if (b.defenderId === ship.id) b.parley = { share: clamp(command.share, 0, 1), from: 'defender' };
    else return;
    b.parleys++;
  },
  boardLeave: (world, ship) => {
    // M4e-3: only the attacker may leave; the ropes still out come back to his stock (endBoarding).
    const b = boardingOf(world, ship.id);
    if (b && b.attackerId === ship.id) leaveBoarding(world, b, ship);
  },
  boardAnswer: (world, ship, command) => {
    // The side that did not make the offer answers it (M4e-4: an offer can come from either side).
    const b = boardingOf(world, ship.id);
    const att = b && world.ships.find((s) => s.id === b.attackerId);
    const def = b && world.ships.find((s) => s.id === b.defenderId);
    if (!b || !att || !def || !b.parley) return;
    const answering = b.parley.from === 'attacker' ? b.defenderId : b.attackerId;
    if (answering !== ship.id) return;
    const { share, from } = b.parley;
    if (command.answer === 'counter') {
      // BS-1a: only the attacker answers an offer with his own sum, and only with a larger one the payer can pay.
      const more = clamp(command.share ?? 0, 0, 1);
      if (from !== 'defender' || more <= share || !canPayRansom(world, def, more)) return;
      delete b.waiting;
      counterOffer(world, b, att, def, more);
      return;
    }
    delete b.parley;
    delete b.waiting;
    if (command.answer === 'accept' && canPayRansom(world, def, share)) payRansom(world, b, att, def, share); // UI 3: not with an empty purse
    else world.events.push({ type: 'parleyRefused', shipId: ship.id, targetId: from === 'attacker' ? att.id : def.id, share, from });
  },
  boardYield: (world, ship) => {
    // M4e-4: only the defender may strike in a boarding.
    const b = boardingOf(world, ship.id);
    const att = b && world.ships.find((s) => s.id === b.attackerId);
    if (b && att && b.defenderId === ship.id) yieldBoarding(world, b, att, ship);
  },
} satisfies Partial<CommandHandlers>;
