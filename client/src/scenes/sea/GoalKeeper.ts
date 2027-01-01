import { STEP_SECONDS, worldSeconds } from '../../sim/time';
import { PORTS } from '../../sim/port';
import { captainOf } from '../../sim/captains';
import { pointsTable, goalOf } from '../../sim/captainGoals';
import { noteTime, noteCarry, goalLine, noteArrived, sameErrand } from '../../view/goal';
import { goalNumberOf, nextGoal } from '../../view/nextGoal';
import { contractOf, huntName } from '../../sim/contracts';
import type { GoalState } from '../../view/goal';
import type { ShipState, SimEvent } from '../../sim/types';
import { FLEET } from '../../sim/fleet';
import { who } from '../../view/arenaLog';
import { GOAL_FLASH_S } from '../../view/goalEvents';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'sim' | 'myId' | 'lan' | 'session' | 'announce' | 'messageLog' | 'ship' | 'side'
>;

/** AU2-6: the goal of the battle: drawn, watched, told, and followed by the next one. (What an event does to it: `view/goalEvents.ts`.) */
export class GoalKeeper {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  goal: GoalState | null = null; // D77: the goal of this battle
  goalNumber = 0; // LIFE-1: how many goals this battle had before this one
  private goalEndS = -1; // LIFE-1: when the goal ended (game seconds); the next one comes FLEET.nextGoalSeconds later
  private goalLogged = false; // M4g-3: the goal's end is written to the battle log once
  goalFlashUntil = -1; // seconds: the goal's result shows in the bosun's place until then

  /** MP-13: a captain's goal is done (told to everybody: a message in the middle, a log line) or lost (his own log line). */
  onGoalEvent(e: Extract<SimEvent, { type: 'goalDone' | 'goalFailed' }>): void {
    const world = this.sea.sim.world;
    const mine = e.shipId === this.sea.myId;
    if (!this.sea.lan.lanClient) this.sea.session.battleLog.add(world.tick * STEP_SECONDS, `GOAL: ${e.name}: ${e.text}`); // 13d: in a LAN game the host writes the line once (not on every screen)
    if (mine) this.flash(worldSeconds(world));
    if (e.type === 'goalDone') {
      const me = captainOf(world, this.sea.myId)?.name ?? '';
      this.sea.announce.show('GOAL REACHED!', `${e.name}: ${e.text.replace('GOAL DONE: ', '')}`, pointsTable(world), me);
      this.sea.messageLog.add({ atSeconds: worldSeconds(world), title: mine ? 'GOAL DONE' : `${e.name} REACHED A GOAL`, line: e.text.replace('GOAL DONE: ', ''), good: mine });
    } else if (mine) this.sea.messageLog.add({ atSeconds: worldSeconds(world), title: 'GOAL LOST', line: e.text.replace('GOAL LOST: ', ''), good: false });
  }

  /** Every frame: the goals that watch the clock or a place, the end of a goal in the log, and the next goal some time after it. */
  stepGoal(): void {
    const goal = this.goal;
    if (!goal) return;
    const { world } = this.sea.sim;
    const now = worldSeconds(world);
    const me = this.sea.ship(this.sea.myId);
    if (goal.status === 'open' && sameErrand(goal.goal, contractOf(world, this.sea.myId))) {
      this.nextGoal('THE GOAL IS A PAID JOB NOW'); // FIX-2: you took the same errand from the board: that one pays, and you get another goal
      return;
    }
    if (goal.status === 'open') {
      if (goal.goal.kind === 'survive' && noteTime(goal, now)) this.flash(now); // M4g-6: "survive N minutes"
      if (goal.goal.kind === 'carry') this.stepCarry(goal, goal.goal, me, now);
      if (goal.goal.kind === 'reachPort' && noteArrived(goal, me, PORTS)) this.flash(now);
    } else if (this.goalEndS >= 0 && now >= this.goalEndS + FLEET.nextGoalSeconds && !me?.sunk && !this.sea.lan.lanOn()) this.nextGoal();
    this.tellEnd(now);
  }

  /** LS-5c: valuables / spy / VIP: aboard in the first port, landed in the second. */
  private stepCarry(state: GoalState, g: Extract<GoalState['goal'], { kind: 'carry' }>, me: ShipState | undefined, now: number): void {
    state.clockS = now;
    const news = noteCarry(state, me, now, PORTS);
    if (news) this.flash(now);
    if (news !== 'loaded') return;
    const word = g.what === 'valuables' ? 'THE VALUABLES ARE ABOARD' : g.what === 'spy' ? 'THE SPY IS ABOARD' : 'THE VIP IS ABOARD';
    this.sea.messageLog.add({ atSeconds: now, title: 'GOAL', line: `${word}: SAIL TO ${g.toName.toUpperCase()}${g.limitMin ? ` WITHIN ${g.limitMin} MIN` : ''}`, good: true });
    this.log(now, state);
  }

  /** M4g-3: the goal is done or lost: told once. */
  private tellEnd(now: number): void {
    const goal = this.goal;
    if (!goal || goal.status === 'open' || this.goalLogged) return;
    this.goalLogged = true;
    this.goalEndS = now;
    const done = goal.status === 'done';
    this.sea.messageLog.add({ atSeconds: now, title: done ? 'GOAL DONE' : 'GOAL LOST', line: `${goalLine(goal, (id) => this.goalNameOf(id)).replace(/^GOAL (DONE|LOST): /, '')}. A NEW GOAL SOON`, good: done });
    this.log(now, goal);
  }

  private log(now: number, goal: GoalState, more = ''): void {
    this.sea.session.battleLog.add(now, goalLine(goal, (id) => who(this.sea.sim.world, id)) + more);
  }

  private flash(now: number): void {
    this.goalFlashUntil = now + GOAL_FLASH_S;
  }

  /** The battle begins anew: no goal yet. */
  clearGoal(): void {
    this.goal = null; // LIFE-1: drawn when the fleet is at sea
    this.goalLogged = false;
    this.goalNumber = 0;
    this.goalEndS = -1;
    this.goalFlashUntil = -1;
  }

  /** The goal of a kept battle comes back. */
  restoreGoal(goal: GoalState | null, number: number | undefined): void {
    this.clearGoal();
    this.goalNumber = goalNumberOf(number, worldSeconds(this.sea.sim.world)); // FIX-2: it began at 0 again after a reload, and an old goal came back
    this.goal = goal;
    this.goalLogged = goal !== null && goal.status !== 'open';
    if (this.goalLogged) this.goalEndS = worldSeconds(this.sea.sim.world);
  }

  /** MP-13: the goal on the screen: in a LAN game the host's goal of this captain (in the world), else Solo's own. */
  shownGoal(): GoalState | null {
    if (!this.sea.lan.lanOn()) return this.goal;
    const me = captainOf(this.sea.sim.world, this.sea.myId);
    return me ? (goalOf(this.sea.sim.world, me.name)?.goal ?? null) : null;
  }

  /** LIFE-1: the goal number `n` of this battle (another kind than the one before), for a captain at this place. */
  drawGoal(n: number, at: { x: number; y: number }): GoalState | null {
    const world = this.sea.sim.world;
    const made = nextGoal({ seed: this.sea.session.battleSeed, number: n, was: this.goal?.goal, world, myId: this.sea.myId, side: this.sea.side, at });
    if (made?.goal.kind === 'survive') made.fromS = worldSeconds(world);
    if (made?.goal.kind === 'findTreasure') this.sea.sim.queueCommand({ type: 'grantMap', shipId: this.sea.myId }); // LS-4: the goal comes with a map
    return made;
  }

  /** The name of a ship as the captain knows it. */
  goalNameOf(id: number): string {
    const sh = this.sea.ship(id);
    return sh ? huntName(sh) : `SHIP ${id}`; // JOB-1: the goal says whom you seek from the start
  }

  /** LIFE-1 (your test 22 Dec: 64 minutes without a goal): a done or lost goal is followed by the next one. */
  private nextGoal(title = 'A NEW GOAL'): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me) return;
    this.goalNumber += 1;
    const next = this.drawGoal(this.goalNumber, me);
    this.goalEndS = -1;
    if (!next) return;
    this.goal = next;
    this.goalLogged = false;
    const now = worldSeconds(this.sea.sim.world);
    this.flash(now);
    this.sea.messageLog.add({ atSeconds: now, title, line: goalLine(next, (id) => this.goalNameOf(id)).replace(/^GOAL: /, ''), good: true });
    this.log(now, next, ` (goal ${this.goalNumber + 1})`);
  }
}
