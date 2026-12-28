// MP-13 (12 Dec, the developer's decisions of 11 Dec): every captain of a LAN game has a goal (the Solo goals of sim/goals.ts, plus
// "take villages"). The host keeps them in the world (`world.goals`, by captain name), moves them with the events of every step and,
// when somebody reaches his goal, tells everybody (event `goalDone`: a message in the middle of every screen with the winner's name,
// written to every log). A finished goal is replaced by the next one after `nextGoalSeconds`.
// Also the table of points of people and bots (`pointsTable`), from the credit ledger of MP-12.
import { STEPS_PER_SECOND } from './time';
import { ABANDONED } from './causes';
import goalsJson from '../data/goals.json';
import { SHIP_CLASSES } from './data';
import { chooseGoal, goalLine, goldOfEvent, noteArrived, noteCaptured, noteGold, noteLost, noteSunk, noteTime, noteRescue, noteVillage, noteDug } from './goals';
import { giveMap } from './treasure';
import type { GoalState } from './goals';
import { PORTS } from './port';
import type { Captain, SimEvent, World } from './types';

export interface GoalParams {
  nextGoalSeconds: number;
  tableRows: number;
}
export const GOALS: GoalParams = goalsJson as GoalParams;

/** A captain's goal and his tally (in `world.goals`, by his name; plain JSON). */
export interface CaptainGoal {
  goal: GoalState;
  number: number; // 0 for the first goal of this captain, then 1, 2 ...
  startTick: number;
  leftTick?: number; // AU2-1a: he left the game at this step (absent: he is here)
  endTick?: number; // set when the goal is done or failed
  done: number; // goals reached so far
  failed: number;
  shipIds: number[]; // the ships he has sailed (his points are the sum over them)
}

/** The key of a captain in `world.goals` (a prefix, so that no name can be a special key like "__proto__"). */
export function goalKey(name: string): string {
  return `g:${name}`;
}

/** The goal record of this captain, or undefined. */
export function goalOf(world: World, name: string): CaptainGoal | undefined {
  return world.goals?.[goalKey(name)];
}

/** AU2-1a: this captain leaves the game: the clock of his goal stands still until he comes back. */
export function goalPauses(world: World, name: string): void {
  const cg = goalOf(world, name);
  if (cg) cg.leftTick = world.tick;
}

/** How a ship is called in a line of text: "SLOOP MAD HERRING", or "SLOOP 5" without a name. */
export function shipLabel(world: World, shipId: number): string {
  const ship = world.ships.find((s) => s.id === shipId);
  const cap = world.captains?.find((c) => c.shipId === shipId);
  if (cap) return cap.name;
  return ship ? `${(SHIP_CLASSES[ship.shipClass]?.name ?? ship.shipClass).toUpperCase()} ${ship.name?.toUpperCase() ?? ship.id}` : `SHIP ${shipId}`;
}

function hashName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The goal for this captain's number-th goal; null when the world has no enemy at all (asked again later). */
function newGoal(world: World, c: Captain, number: number, tick: number, previous?: CaptainGoal): CaptainGoal | null {
  const seed = (hashName(c.name) + number * 7919 + (world.goalSeed ?? 0)) >>> 0;
  const goal = chooseGoal(seed, world.ships, c.shipId, c.side ?? world.captainSide ?? 'renegade', PORTS, world.villages?.length ?? 0);
  if (!goal) return null;
  if (goal.goal.kind === 'findTreasure') giveMap(world, c.shipId, 'goal'); // LS-4: the goal comes with a map
  return { goal, number, startTick: tick, done: previous?.done ?? 0, failed: previous?.failed ?? 0, shipIds: previous?.shipIds ?? [c.shipId] };
}

/**
 * One step of the goals of all captains. `events` are the events of this step. Returns the events to tell everybody:
 * `goalDone` (to all) and `goalFailed` (for that captain's log).
 */
export function stepGoals(world: World, events: readonly SimEvent[]): SimEvent[] {
  const board = world.goals;
  if (!board) return [];
  const out: SimEvent[] = [];
  const tick = world.tick;
  for (const c of world.captains ?? []) {
    let cg = board[goalKey(c.name)];
    if (!cg) {
      const made = newGoal(world, c, 0, tick);
      if (!made) continue;
      cg = made;
      board[goalKey(c.name)] = cg;
    }
    if (cg.leftTick !== undefined) {
      cg.startTick += tick - cg.leftTick; // AU2-1a: the time he was away does not count for "survive"
      delete cg.leftTick;
    }
    if (!cg.shipIds.includes(c.shipId)) cg.shipIds.push(c.shipId);
    const st = cg.goal;
    if (st.status !== 'open') {
      if (cg.endTick !== undefined && tick - cg.endTick >= GOALS.nextGoalSeconds * STEPS_PER_SECOND) {
        const next = newGoal(world, c, cg.number + 1, tick, cg);
        if (next) board[goalKey(c.name)] = next;
      }
      continue;
    }
    const me = world.ships.find((s) => s.id === c.shipId);
    const myTeam = me?.team ?? 0;
    const side = c.side ?? world.captainSide ?? 'renegade';
    const before = st.status;
    let changed = false;
    for (const e of events) {
      if (e.type === 'prizeChoice' && e.byShipId === c.shipId && (e.choice === 'prize' || e.choice === 'take')) {
        const afloat = world.ships.filter((sh) => sh.id !== c.shipId && sh.id !== e.shipId && !sh.sunk && sh.team !== myTeam).length;
        const wasFriend = world.ships.find((sh) => sh.id === e.shipId)?.prizeOf?.team === myTeam;
        if (!wasFriend && (noteCaptured(st) || noteSunk(st, e.shipId, c.shipId, c.shipId, afloat))) changed = true;
      }
      if (e.type === 'sunk' && e.shipId !== c.shipId && e.byShipId !== ABANDONED) {
        const afloat = world.ships.filter((sh) => sh.id !== c.shipId && !sh.sunk && (side === 'renegade' || sh.team !== myTeam)).length;
        const wasFriend = side !== 'renegade' && world.ships.find((sh) => sh.id === e.shipId)?.team === myTeam;
        if (!wasFriend && noteSunk(st, e.shipId, e.byShipId, c.shipId, afloat)) changed = true;
      }
      if (e.type === 'sunk' && e.shipId === c.shipId && noteLost(st)) changed = true;
      if (noteGold(st, goldOfEvent(e, c.shipId))) changed = true;
      if (e.type === 'villageStormed' && e.won && e.shipId === c.shipId && noteVillage(st)) changed = true;
      if (e.type === 'happeningTaken' && e.kind === 'castaways' && e.men > 0 && e.shipId === c.shipId && noteRescue(st)) changed = true; // LS-1
      if (e.type === 'treasureDug' && e.shipId === c.shipId && noteDug(st, e.empty ? 0 : e.gold)) changed = true; // LS-4
    }
    if (st.goal.kind === 'survive' && noteTime(st, (tick - cg.startTick) / STEPS_PER_SECOND)) changed = true;
    if (st.goal.kind === 'reachPort' && noteArrived(st, me, PORTS)) changed = true;
    if (changed && st.status !== before) {
      cg.endTick = tick;
      const text = goalLine(st, (id) => shipLabel(world, id));
      if (st.status === 'done') {
        cg.done += 1;
        out.push({ type: 'goalDone', shipId: c.shipId, name: c.name, text, done: cg.done });
      } else {
        cg.failed += 1;
        out.push({ type: 'goalFailed', shipId: c.shipId, name: c.name, text });
      }
    }
  }
  return out;
}

export interface TableRow {
  name: string;
  human: boolean;
  points: number;
  sinks: number;
  goals: number; // goals reached (people only)
  rank: number;
}

/** The table of points: every captain (all his ships) and every bot with points, best first; rows are cut to `GOALS.tableRows`, the people always stay. */
export function pointsTable(world: World, limit = GOALS.tableRows): TableRow[] {
  const credit = world.credit;
  const pts = (id: number): number => Math.round((credit?.points[id] ?? 0) * 100) / 100;
  const sinks = (id: number): number => credit?.sinks[id] ?? 0;
  const rows: TableRow[] = [];
  const counted = new Set<number>();
  for (const c of world.captains ?? []) {
    const cg = goalOf(world, c.name);
    const ids = cg ? [...new Set([...cg.shipIds, c.shipId])] : [c.shipId];
    ids.forEach((id) => counted.add(id));
    rows.push({ name: c.name, human: true, points: ids.reduce((n, id) => n + pts(id), 0), sinks: ids.reduce((n, id) => n + sinks(id), 0), goals: cg?.done ?? 0, rank: 0 });
  }
  for (const s of world.ships) {
    if (counted.has(s.id) || pts(s.id) <= 0) continue;
    rows.push({ name: shipLabel(world, s.id), human: false, points: pts(s.id), sinks: sinks(s.id), goals: 0, rank: 0 });
  }
  rows.sort((a, b) => b.points - a.points || Number(b.human) - Number(a.human) || a.name.localeCompare(b.name));
  rows.forEach((r, i) => (r.rank = i + 1));
  const keep = rows.filter((r, i) => i < limit || r.human);
  return keep.slice(0, Math.max(limit, rows.filter((r) => r.human).length));
}
