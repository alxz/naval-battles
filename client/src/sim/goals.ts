// D77 (24 Nov): a goal in Solo. Each battle against bots gets one random goal, so a battle has a meaning:
//   - sink the pirate <name> (the named ship must go down by YOUR guns or ram), or
//   - sink 3 ships (counted: only ships you sank).
// It is a meta rule of the screen, not of the sea: the simulation does not know about it (it reads the world's
// events only). Pure: no Phaser (scenes/Roster.ts draws the line, scenes/SeaScene.ts shows the banner).
// Later (after M3b): carry cargo or a passenger from port A to port B (a new kind, same state).
import { isOffenderOf, safePortIndex } from './law';
import { SHIP_CLASSES } from './data';
import { PORTS } from './port';
import type { Port } from './port';
import type { PlayerSide } from './sides';
import type { ShipState, SimEvent } from './types';

// M4c-1 (D99): a goal by side. Pirate: sink 3 ships or take one as a prize; Navy: sink a pirate or sink 3 enemies; Renegade: as before.
// M4g-3 (D99): two more goals, as data: earn N gold (plunder, prize sales, salvage, ransom); reach a named port (the pirates' haven, or a port of your nation).
export type Goal =
  | { kind: 'sinkPirate'; targetId: number }
  | { kind: 'sinkShips'; count: number }
  | { kind: 'captureShip' }
  | { kind: 'earnGold'; amount: number }
  | { kind: 'reachPort'; port: number; name: string } // `port`: index into the list of ports
  | { kind: 'survive'; minutes: number } // M4g-6: stay afloat for N minutes of the battle
  | { kind: 'sinkBiggest'; targetId: number } // M4g-6: sink the heaviest enemy ship (picked at the start, by hull mass)
  | { kind: 'rescue'; count: number } // LS-1 (D110): pick up N groups of castaways (sim/happenings.ts)
  | { kind: 'findTreasure' } // LS-4 (D110): dig up a chest with the map you are handed (sim/treasure.ts)
  | { kind: 'carry'; what: CarryWhat; fromPort: number; fromName: string; toPort: number; toName: string; limitMin?: number } // LS-5c: take a load / a person on board in one port and bring it to another
  | { kind: 'takeVillage'; count: number }; // MP-13: storm and take N villages (you storm: a village taken by a friend does not count)
export type CarryWhat = 'valuables' | 'spy' | 'vip';
export type GoalStatus = 'open' | 'done' | 'failed';
/** LS-5c: the minutes a VIP gives you from his boarding to the quay at the other end. */
export const VIP_LIMIT_MINUTES = 14;

export interface GoalState {
  goal: Goal;
  sunk: number; // ships you sank in this battle
  gold?: number; // M4g-3: gold you earned in this battle (goal "earn gold")
  fromS?: number; // LIFE-1: the battle clock when this goal began ("survive" counts from here)
  clockS?: number; // M4g-6: seconds of the battle so far (goal "survive")
  villages?: number; // MP-13: villages you took (goal "take villages")
  rescued?: number; // LS-1: groups of castaways you picked up (goal "rescue")
  dug?: number; // LS-4: chests you dug (goal "find the treasure")
  loaded?: boolean; // LS-5c: the load / the person is on board (goal "carry")
  loadedAtS?: number; // LS-5c: the battle clock when he came aboard (the VIP's time limit runs from here)
  status: GoalStatus;
}

/** FIX-2: is this goal the same errand as a job of the quest board (the same load or person, to the same port)? */
export function sameErrand(goal: Goal, job: { kind: string; toPort: number } | undefined): boolean {
  return goal.kind === 'carry' && !!job && job.kind === goal.what && job.toPort === goal.toPort;
}

/** How many ships "sink N ships" asks for at most. */
export const GOAL_SHIPS = 3;
/** The purses "earn gold" can ask for (a plunder is 50..1200, a sold prize 2000 and more). */
export const GOAL_GOLD = [1500, 2500, 4000];
/** M4g-6: the times "survive" can ask for, in minutes. */
export const GOAL_SURVIVE_MINUTES = [6, 8, 10];

/**
 * The goal of a battle, from the seed (`seed mod 6` picks the kind, the rest of the seed the details):
 * 0 the side's own (sink the named pirate, or take a prize for a Pirate), 1 sink N ships, 2 earn gold, 3 reach a port,
 * 4 survive N minutes, 5 sink the biggest enemy ship (M4g-6), a third of kind 1 become "take N villages" when the world has villages (MP-13).
 * A kind that cannot be had (no pirate among the enemies, no port to go to) becomes "sink N ships" (N = min(3, enemies)).
 * Returns null when there are no enemy bots.
 */
export function chooseGoal(seed: number, ships: readonly ShipState[], playerId: number, side: PlayerSide = 'renegade', ports: readonly Port[] = PORTS, villages = 0, allowCarry = false, at?: { x: number; y: number }): GoalState | null {
  const me = ships.find((s) => s.id === playerId);
  // AUD-1b: a ship on the bottom is no goal either (the next goal of a battle could name one).
  // Friends (same team) are no goal: the enemies are the bots of the other team (a renegade has only enemies).
  const bots = ships.filter((s) => s.id !== playerId && !s.sunk && (side === 'renegade' || s.team !== me?.team));
  if (bots.length === 0) return null;
  const kind = Math.abs(Math.floor(seed)) % 6;
  const rest = Math.floor(Math.abs(Math.floor(seed)) / 6);
  const open = (goal: Goal): GoalState => ({ goal, sunk: 0, ...(goal.kind === 'earnGold' ? { gold: 0 } : {}), status: 'open' });
  // MP-13: where the world has villages, one in three of the "sink N ships" goals is "take one or two villages" instead.
  if (kind === 1 && villages > 0 && rest % 3 === 2) return open({ kind: 'takeVillage', count: 1 + (Math.floor(rest / 3) % 2) });
  if (kind === 0 && side === 'pirate') return open({ kind: 'captureShip' }); // a pirate lives off prizes
  const pirates = bots.filter((s) => s.nation === 'pirates');
  if (kind === 0 && side !== 'pirate' && pirates.length > 0) return open({ kind: 'sinkPirate', targetId: pirates[Math.abs(Math.floor(seed / 2)) % pirates.length]!.id });
  if (kind === 4 && rest % 4 === 1) return open({ kind: 'rescue', count: 1 + (Math.floor(rest / 4) % 2) }); // LS-1: a quarter of "survive" becomes "rescue castaways"
  if (kind === 4 && rest % 4 === 3) return open({ kind: 'findTreasure' }); // LS-4: another quarter becomes "find the treasure" (a map is handed to you)
  if (kind === 4) return open({ kind: 'survive', minutes: GOAL_SURVIVE_MINUTES[rest % GOAL_SURVIVE_MINUTES.length]! });
  if (kind === 5) {
    const mass = (s: ShipState): number => SHIP_CLASSES[s.shipClass]?.mass ?? 0;
    const biggest = bots.reduce((a, b) => (mass(b) > mass(a) ? b : a));
    return open({ kind: 'sinkBiggest', targetId: biggest.id });
  }
  if (kind === 2) return open({ kind: 'earnGold', amount: GOAL_GOLD[rest % GOAL_GOLD.length]! });
  if (kind === 3 && me && allowCarry && rest % 4 !== 0) {
    // LS-5c (your wish 18 Dec: carry valuables, meet spies, carry VIPs): a third of "reach a port" becomes a carry job between two ports of your side.
    const mine = ports.map((p, i) => ({ p, i })).filter(({ p }) => (side === 'navy' ? !p.haven && p.owner === me.nation : !!p.haven));
    if (mine.length >= 2) {
      const what: CarryWhat = (['valuables', 'spy', 'vip'] as const)[(rest % 4) - 1]!;
      const from = mine[Math.floor(rest / 4) % mine.length]!;
      const others = mine.filter((m) => m.i !== from.i);
      const to = others[Math.floor(rest / 16) % others.length]!;
      return open({ kind: 'carry', what, fromPort: from.i, fromName: from.p.name, toPort: to.i, toName: to.p.name, ...(what === 'vip' ? { limitMin: Math.max(VIP_LIMIT_MINUTES, Math.ceil((Math.hypot(from.p.x - to.p.x, from.p.y - to.p.y) / 5) * 1.25 / 60)) } : {}) });
    }
  }
  if (kind === 3 && me) {
    // The pirates' haven for a Pirate or a Renegade, a port of your own nation for the Navy; not one you already lie in.
    const options = ports.map((p, i) => ({ p, i })).filter(({ p, i }) => (side === 'navy' ? !p.haven && p.owner === me.nation : !!p.haven) && safePortIndex((at ?? me).x, (at ?? me).y, ports) !== i);
    if (options.length > 0) {
      const pick = options[rest % options.length]!;
      return open({ kind: 'reachPort', port: pick.i, name: pick.p.name });
    }
  }
  return open({ kind: 'sinkShips', count: Math.min(GOAL_SHIPS, bots.length) });
}

/** The gold an event brings to `myId` (plunder, a prize sold, the old ship sold, salvage, ransom received); 0 for any other event. */
export function goldOfEvent(e: SimEvent, myId: number): number {
  if (e.type === 'captured' || e.type === 'prizeSold' || e.type === 'oldShipSold' || e.type === 'salvage' || e.type === 'prizeMoney') return e.byShipId === myId ? e.gold : 0;
  if (e.type === 'cargoSold') return e.shipId === myId ? e.gold : 0; // E1-2
  if (e.type === 'ransom') return e.shipId === myId ? e.gold : 0;
  // QB-1 (your test 21 Dec: 3890 gold earned, the card said 1854): every gain counts: the jobs, the legends, a caravan brought home, a bounty, a village's plunder
  if (e.type === 'contractDone' || e.type === 'dutchmanSunk' || e.type === 'ghostDestroyed' || e.type === 'krakenSlain' || e.type === 'hydraSlain' || e.type === 'convoyReward') return e.shipId === myId ? e.gold : 0;
  if (e.type === 'bounty') return e.byShipId === myId ? e.gold : 0;
  if (e.type === 'letter') return e.state === 'paid' && e.shipId === myId ? e.gold : 0; // CR-3a
  // FIX-2: the chest of your own village, what you keep by the terms, and the finds on board count too
  if (e.type === 'villageLanded') return e.relation === 'own' && e.shipId === myId ? e.gold : 0;
  if (e.type === 'villageTerms') return e.state !== 'asked' && e.ownerId === myId ? e.gold : 0;
  if (e.type === 'incidentDone' || e.type === 'aboardNews') return e.shipId === myId ? Math.max(0, e.gold ?? 0) : 0;
  if (e.type === 'villageStormed') return e.won && e.shipId === myId ? e.gold : 0;
  if (e.type === 'happeningTaken') return e.shipId === myId ? e.gold : 0; // LS-1: flotsam, old coins
  if (e.type === 'treasureDug' || e.type === 'salvaged') return e.shipId === myId ? e.gold : 0; // LS-4: a chest, the galleon
  return 0;
}

/** Gold came in. Returns 'done' when the purse is reached. */
export function noteGold(state: GoalState, gold: number): GoalStatus | null {
  if (state.status !== 'open' || state.goal.kind !== 'earnGold' || gold <= 0) return null;
  state.gold = (state.gold ?? 0) + gold;
  if (state.gold >= state.goal.amount) {
    state.status = 'done';
    return 'done';
  }
  return null;
}

/** Checked every step: you lie in the safe water of the goal port and are no offender there. Returns 'done' once. */
export function noteArrived(state: GoalState, me: ShipState | undefined, ports: readonly Port[] = PORTS): GoalStatus | null {
  const g = state.goal;
  if (state.status !== 'open' || g.kind !== 'reachPort' || !me || me.sunk) return null;
  if (safePortIndex(me.x, me.y, ports) !== g.port || isOffenderOf(me, g.port)) return null;
  state.status = 'done';
  return 'done';
}

/**
 * LS-5c: the carry job, checked every step. In the safe water of the pick-up port (and no offender there) the load / the person comes
 * aboard ('loaded'); in that of the destination port he is landed ('done'); a VIP who waits too long is lost ('failed').
 */
export function noteCarry(state: GoalState, me: ShipState | undefined, clockS: number, ports: readonly Port[] = PORTS): 'loaded' | GoalStatus | null {
  const g = state.goal;
  if (state.status !== 'open' || g.kind !== 'carry' || !me || me.sunk) return null;
  const at = safePortIndex(me.x, me.y, ports);
  if (!state.loaded) {
    if (at === g.fromPort && !isOffenderOf(me, g.fromPort)) {
      state.loaded = true;
      state.loadedAtS = clockS;
      return 'loaded';
    }
    return null;
  }
  if (g.limitMin !== undefined && clockS - (state.loadedAtS ?? clockS) > g.limitMin * 60) {
    state.status = 'failed';
    return 'failed';
  }
  if (at === g.toPort && !isOffenderOf(me, g.toPort)) {
    state.status = 'done';
    return 'done';
  }
  return null;
}

/** You took a ship as a prize (or as your new ship): done for "take a prize". */
export function noteCaptured(state: GoalState): GoalStatus | null {
  if (state.status !== 'open' || state.goal.kind !== 'captureShip') return null;
  state.status = 'done';
  return 'done';
}

/**
 * A ship went down. Returns the new status when it changed (done / failed), else null.
 * `afloatOthers`: bots still afloat after this one (to tell when "sink N" can no longer be reached).
 */
export function noteSunk(state: GoalState, shipId: number, byShipId: number, playerId: number, afloatOthers: number): GoalStatus | null {
  if (state.status !== 'open') return null;
  const mine = byShipId === playerId;
  if (mine) state.sunk++;
  const g = state.goal;
  if ((g.kind === 'sinkPirate' || g.kind === 'sinkBiggest') && shipId === g.targetId) {
    state.status = mine ? 'done' : 'failed'; // another ship's guns took your prize
    return state.status;
  }
  if (g.kind === 'captureShip') {
    if (afloatOthers <= 0) state.status = 'failed'; // nobody left to take
    return state.status === 'open' ? null : state.status;
  }
  if (g.kind === 'sinkShips') {
    if (state.sunk >= g.count) state.status = 'done';
    else if (state.sunk + afloatOthers < g.count) state.status = 'failed';
    return state.status === 'open' ? null : state.status;
  }
  return null;
}

/** MP-13: you stormed a village and took it. Returns 'done' when the count is reached. */
export function noteVillage(state: GoalState): GoalStatus | null {
  if (state.status !== 'open' || state.goal.kind !== 'takeVillage') return null;
  state.villages = (state.villages ?? 0) + 1;
  if (state.villages >= state.goal.count) {
    state.status = 'done';
    return 'done';
  }
  return null;
}

/** LS-1: you took a group of castaways aboard. Returns 'done' when the count is reached. */
export function noteRescue(state: GoalState): GoalStatus | null {
  if (state.status !== 'open' || state.goal.kind !== 'rescue') return null;
  state.rescued = (state.rescued ?? 0) + 1;
  if (state.rescued >= state.goal.count) {
    state.status = 'done';
    return 'done';
  }
  return null;
}

/** LS-4: you dug a chest (an empty hole does not count). Returns 'done' once. */
export function noteDug(state: GoalState, gold: number): GoalStatus | null {
  if (state.status !== 'open' || state.goal.kind !== 'findTreasure' || gold <= 0) return null;
  state.dug = (state.dug ?? 0) + 1;
  state.status = 'done';
  return 'done';
}

/** M4g-6: the battle clock (seconds). Returns 'done' once when "survive" is met. */
export function noteTime(state: GoalState, clockS: number): GoalStatus | null {
  clockS -= state.fromS ?? 0;
  state.clockS = clockS;
  if (state.status !== 'open' || state.goal.kind !== 'survive' || clockS < state.goal.minutes * 60) return null;
  state.status = 'done';
  return 'done';
}

/** M4g-6: YOUR ship went down. Returns 'failed' once for "survive". */
export function noteLost(state: GoalState): GoalStatus | null {
  if (state.status !== 'open' || (state.goal.kind !== 'survive' && state.goal.kind !== 'carry')) return null; // LS-5c: the load goes down with the ship
  state.status = 'failed';
  return 'failed';
}

/** The one line for the screen. `nameOf(id)`: how the roster names that ship now ("SHIP 5" until met, then "SLOOP 5"). */
export function goalLine(state: GoalState | null, nameOf: (id: number) => string): string {
  if (!state) return '';
  const g = state.goal;
  if (g.kind === 'sinkPirate') {
    const name = `PIRATE ${nameOf(g.targetId)}`;
    return state.status === 'done' ? `GOAL DONE: ${name} BEATEN` : state.status === 'failed' ? `GOAL LOST: ${name} SUNK BY ANOTHER` : `GOAL: SINK THE ${name}`;
  }
  if (g.kind === 'sinkBiggest') {
    const name = `BIGGEST ${nameOf(g.targetId)}`;
    return state.status === 'done' ? `GOAL DONE: ${name} BEATEN` : state.status === 'failed' ? `GOAL LOST: ${name} SUNK BY ANOTHER` : `GOAL: SINK THE ${name}`;
  }
  if (g.kind === 'survive') {
    const left = Math.max(0, Math.ceil(g.minutes * 60 - (state.clockS ?? 0)));
    const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    return state.status === 'done' ? `GOAL DONE: SURVIVED ${g.minutes} MIN` : state.status === 'failed' ? `GOAL LOST: SUNK BEFORE ${g.minutes} MIN` : `GOAL: SURVIVE ${g.minutes} MIN, ${mmss} LEFT`;
  }
  if (g.kind === 'carry') {
    const noun = g.what === 'valuables' ? 'THE VALUABLES' : g.what === 'spy' ? 'THE SPY' : 'THE VIP';
    const to = g.toName.toUpperCase();
    if (state.status === 'done') return g.what === 'spy' ? `GOAL DONE: THE SPY'S NEWS REACHED ${to}` : `GOAL DONE: ${noun} DELIVERED TO ${to}`;
    if (state.status === 'failed') return g.limitMin !== undefined && state.loaded ? `GOAL LOST: THE VIP WAITED TOO LONG` : `GOAL LOST: ${noun} WENT DOWN WITH YOUR SHIP`;
    if (!state.loaded) {
      const from = g.fromName.toUpperCase();
      return g.what === 'valuables' ? `GOAL: LOAD THE VALUABLES AT ${from}, LAND THEM AT ${to}` : g.what === 'spy' ? `GOAL: MEET THE SPY AT ${from}, BRING HIM TO ${to}` : `GOAL: TAKE THE VIP ABOARD AT ${from}, LAND HIM AT ${to} IN ${g.limitMin} MIN`;
    }
    const left = g.limitMin !== undefined ? Math.max(0, Math.ceil(g.limitMin * 60 - ((state.clockS ?? 0) - (state.loadedAtS ?? 0)))) : -1;
    const mmss = left >= 0 ? ` (${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} LEFT)` : '';
    return `GOAL: ${noun} ABOARD: SAIL TO ${to}${mmss}`;
  }
  if (g.kind === 'rescue') {
    const got = `${Math.min(state.rescued ?? 0, g.count)}/${g.count}`;
    return state.status === 'done' ? 'GOAL DONE: CASTAWAYS RESCUED' : `GOAL: RESCUE CASTAWAYS ${got}`;
  }
  if (g.kind === 'findTreasure') return state.status === 'done' ? 'GOAL DONE: THE TREASURE IS YOURS' : 'GOAL: FIND THE TREASURE (YOUR MAP, THEN G AT THE X)';
  if (g.kind === 'takeVillage') {
    const got = `${Math.min(state.villages ?? 0, g.count)}/${g.count}`;
    return state.status === 'done' ? `GOAL DONE: ${g.count === 1 ? 'A VILLAGE' : g.count + ' VILLAGES'} TAKEN` : `GOAL: TAKE ${g.count === 1 ? 'A VILLAGE' : g.count + ' VILLAGES'} ${got}`;
  }
  if (g.kind === 'captureShip') return state.status === 'done' ? 'GOAL DONE: PRIZE TAKEN' : state.status === 'failed' ? 'GOAL LOST: NO SHIP LEFT TO TAKE' : 'GOAL: TAKE A SHIP AS A PRIZE';
  if (g.kind === 'earnGold') {
    const got = `${Math.min(state.gold ?? 0, g.amount)}/${g.amount}`;
    return state.status === 'done' ? `GOAL DONE: ${g.amount} GOLD EARNED` : `GOAL: EARN ${g.amount} MORE GOLD ${got}`;
  }
  if (g.kind === 'reachPort') return state.status === 'done' ? `GOAL DONE: ${g.name.toUpperCase()} REACHED` : `GOAL: REACH ${g.name.toUpperCase()}`;
  const n = `${Math.min(state.sunk, g.count)}/${g.count}`;
  return state.status === 'done' ? `GOAL DONE: ${g.count} SHIPS SUNK` : state.status === 'failed' ? `GOAL LOST: ONLY ${state.sunk} OF ${g.count} SUNK` : `GOAL: SINK ${g.count} SHIPS ${n}`;
}

/** The word on the victory banner: "GOAL DONE" or "" (no line when there was no goal or it was lost). */
export function goalBannerWord(state: GoalState | null, nameOf: (id: number) => string): string {
  return state && state.status === 'done' ? goalLine(state, nameOf) : '';
}
