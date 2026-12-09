// D77 (24 Nov): a goal in Solo. Each battle against bots gets one random goal, so a battle has a meaning:
//   - sink the pirate <name> (the named ship must go down by YOUR guns or ram), or
//   - sink 3 ships (counted: only ships you sank).
// It is a meta rule of the screen, not of the sea: the simulation does not know about it (it reads the world's
// events only). Pure: no Phaser (scenes/Roster.ts draws the line, scenes/SeaScene.ts shows the banner).
// Later (after M3b): carry cargo or a passenger from port A to port B (a new kind, same state).
import { isOffenderOf, safePortIndex } from '../sim/law';
import { PORTS } from '../sim/port';
import type { Port } from '../sim/port';
import type { PlayerSide } from '../sim/sides';
import type { ShipState, SimEvent } from '../sim/types';

// M4c-1 (D99): a goal by side. Pirate: sink 3 ships or take one as a prize; Navy: sink a pirate or sink 3 enemies; Renegade: as before.
// M4g-3 (D99): two more goals, as data: earn N gold (plunder, prize sales, salvage, ransom); reach a named port (the pirates' haven, or a port of your nation).
export type Goal =
  | { kind: 'sinkPirate'; targetId: number }
  | { kind: 'sinkShips'; count: number }
  | { kind: 'captureShip' }
  | { kind: 'earnGold'; amount: number }
  | { kind: 'reachPort'; port: number; name: string }; // `port`: index into the list of ports
export type GoalStatus = 'open' | 'done' | 'failed';

export interface GoalState {
  goal: Goal;
  sunk: number; // ships you sank in this battle
  gold?: number; // M4g-3: gold you earned in this battle (goal "earn gold")
  status: GoalStatus;
}

/** How many ships "sink N ships" asks for at most. */
export const GOAL_SHIPS = 3;
/** The purses "earn gold" can ask for (a plunder is 50..1200, a sold prize 2000 and more). */
export const GOAL_GOLD = [1500, 2500, 4000];

/**
 * The goal of a battle, from the seed (`seed mod 4` picks the kind, the rest of the seed the details):
 * 0 the side's own (sink the named pirate, or take a prize for a Pirate), 1 sink N ships, 2 earn gold, 3 reach a port.
 * A kind that cannot be had (no pirate among the enemies, no port to go to) becomes "sink N ships" (N = min(3, enemies)).
 * Returns null when there are no enemy bots.
 */
export function chooseGoal(seed: number, ships: readonly ShipState[], playerId: number, side: PlayerSide = 'renegade', ports: readonly Port[] = PORTS): GoalState | null {
  const me = ships.find((s) => s.id === playerId);
  // Friends (same team) are no goal: the enemies are the bots of the other team (a renegade has only enemies).
  const bots = ships.filter((s) => s.id !== playerId && (side === 'renegade' || s.team !== me?.team));
  if (bots.length === 0) return null;
  const kind = Math.abs(Math.floor(seed)) % 4;
  const rest = Math.floor(Math.abs(Math.floor(seed)) / 4);
  const open = (goal: Goal): GoalState => ({ goal, sunk: 0, ...(goal.kind === 'earnGold' ? { gold: 0 } : {}), status: 'open' });
  if (kind === 0 && side === 'pirate') return open({ kind: 'captureShip' }); // a pirate lives off prizes
  const pirates = bots.filter((s) => s.nation === 'pirates');
  if (kind === 0 && side !== 'pirate' && pirates.length > 0) return open({ kind: 'sinkPirate', targetId: pirates[Math.abs(Math.floor(seed / 2)) % pirates.length]!.id });
  if (kind === 2) return open({ kind: 'earnGold', amount: GOAL_GOLD[rest % GOAL_GOLD.length]! });
  if (kind === 3 && me) {
    // The pirates' haven for a Pirate or a Renegade, a port of your own nation for the Navy; not one you already lie in.
    const options = ports.map((p, i) => ({ p, i })).filter(({ p, i }) => (side === 'navy' ? !p.haven && p.owner === me.nation : !!p.haven) && safePortIndex(me.x, me.y, ports) !== i);
    if (options.length > 0) {
      const pick = options[rest % options.length]!;
      return open({ kind: 'reachPort', port: pick.i, name: pick.p.name });
    }
  }
  return open({ kind: 'sinkShips', count: Math.min(GOAL_SHIPS, bots.length) });
}

/** The gold an event brings to `myId` (plunder, a prize sold, the old ship sold, salvage, ransom received); 0 for any other event. */
export function goldOfEvent(e: SimEvent, myId: number): number {
  if (e.type === 'captured' || e.type === 'prizeSold' || e.type === 'oldShipSold' || e.type === 'salvage') return e.byShipId === myId ? e.gold : 0;
  if (e.type === 'ransom') return e.shipId === myId ? e.gold : 0;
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
  if (g.kind === 'sinkPirate' && shipId === g.targetId) {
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

/** The one line for the screen. `nameOf(id)`: how the roster names that ship now ("SHIP 5" until met, then "SLOOP 5"). */
export function goalLine(state: GoalState | null, nameOf: (id: number) => string): string {
  if (!state) return '';
  const g = state.goal;
  if (g.kind === 'sinkPirate') {
    const name = `PIRATE ${nameOf(g.targetId)}`;
    return state.status === 'done' ? `GOAL DONE: ${name} SUNK` : state.status === 'failed' ? `GOAL LOST: ${name} SUNK BY ANOTHER` : `GOAL: SINK THE ${name}`;
  }
  if (g.kind === 'captureShip') return state.status === 'done' ? 'GOAL DONE: PRIZE TAKEN' : state.status === 'failed' ? 'GOAL LOST: NO SHIP LEFT TO TAKE' : 'GOAL: TAKE A SHIP AS A PRIZE';
  if (g.kind === 'earnGold') {
    const got = `${Math.min(state.gold ?? 0, g.amount)}/${g.amount}`;
    return state.status === 'done' ? `GOAL DONE: ${g.amount} GOLD EARNED` : `GOAL: EARN ${g.amount} GOLD ${got}`;
  }
  if (g.kind === 'reachPort') return state.status === 'done' ? `GOAL DONE: ${g.name.toUpperCase()} REACHED` : `GOAL: REACH ${g.name.toUpperCase()}`;
  const n = `${Math.min(state.sunk, g.count)}/${g.count}`;
  return state.status === 'done' ? `GOAL DONE: ${g.count} SHIPS SUNK` : state.status === 'failed' ? `GOAL LOST: ONLY ${state.sunk} OF ${g.count} SUNK` : `GOAL: SINK ${g.count} SHIPS ${n}`;
}

/** The word on the victory banner: "GOAL DONE" or "" (no line when there was no goal or it was lost). */
export function goalBannerWord(state: GoalState | null, nameOf: (id: number) => string): string {
  return state && state.status === 'done' ? goalLine(state, nameOf) : '';
}
