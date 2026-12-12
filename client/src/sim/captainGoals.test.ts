import { describe, expect, it } from 'vitest';
import { HostCore } from '../net/lanBattle';
import { GOALS, goalKey, goalOf, pointsTable, stepGoals } from './captainGoals';
import { STEP_SECONDS } from './step';
import type { SimEvent } from './types';

const OPTS = { seed: 4242, side: 'pirate' as const, bots: 6 };

function host(names: string[]): HostCore {
  const core = new HostCore(OPTS);
  names.forEach((n, i) => core.join(i + 1, n));
  return core;
}

describe('MP-13: goals of LAN captains', () => {
  it('every captain gets a goal at the first step, and two people do not always get the same one', () => {
    const core = host(['ANNA', 'BOB', 'CARL']);
    core.step();
    const w = core.world;
    const goals = ['ANNA', 'BOB', 'CARL'].map((n) => goalOf(w, n)?.goal.goal);
    expect(goals.every((g) => g !== undefined)).toBe(true);
    expect(goalOf(w, 'ANNA')?.goal.status).toBe('open');
    expect(JSON.stringify(goals[0]) === JSON.stringify(goals[1]) && JSON.stringify(goals[1]) === JSON.stringify(goals[2])).toBe(false);
  });

  it('a special name cannot break the board', () => {
    expect(goalKey('__proto__')).toBe('g:__proto__');
    const core = host(['__PROTO__']);
    core.step();
    expect(goalOf(core.world, '__PROTO__')).toBeDefined();
  });

  it('"sink N ships" done by his sinkings: goalDone names him and is told to all; then a new goal after nextGoalSeconds', () => {
    const core = host(['ANNA']);
    core.step();
    const w = core.world;
    const key = goalKey('ANNA');
    w.goals![key]!.goal = { goal: { kind: 'sinkShips', count: 1 }, sunk: 0, status: 'open' };
    const foe = w.ships.find((s) => s.team !== 0 && !s.sunk)!;
    const ev: SimEvent = { type: 'sunk', shipId: foe.id, byShipId: 1, x: 0, y: 0 } as SimEvent;
    const out = stepGoals(w, [ev]);
    const done = out.find((e) => e.type === 'goalDone');
    expect(done && done.type === 'goalDone' && done.name).toBe('ANNA');
    expect(w.goals![key]!.done).toBe(1);
    expect(w.goals![key]!.goal.status).toBe('done');
    // The next goal after the pause.
    w.tick += Math.round(GOALS.nextGoalSeconds * 30) + 1;
    stepGoals(w, []);
    expect(w.goals![key]!.number).toBe(1);
    expect(w.goals![key]!.goal.status).toBe('open');
    expect(w.goals![key]!.done).toBe(1); // the tally stays
  });

  it('survive: lost when his ship goes down (goalFailed), done by the clock', () => {
    const core = host(['ANNA', 'BOB']);
    core.step();
    const w = core.world;
    w.goals![goalKey('ANNA')]!.goal = { goal: { kind: 'survive', minutes: 6 }, sunk: 0, status: 'open' };
    w.goals![goalKey('BOB')]!.goal = { goal: { kind: 'survive', minutes: 6 }, sunk: 0, status: 'open' };
    const bobShip = w.captains!.find((c) => c.name === 'BOB')!.shipId;
    const lost = stepGoals(w, [{ type: 'sunk', shipId: bobShip, byShipId: 9, x: 0, y: 0 } as SimEvent]);
    expect(lost.some((e) => e.type === 'goalFailed' && e.name === 'BOB')).toBe(true);
    expect(goalOf(w, 'BOB')!.failed).toBe(1);
    w.tick += 6 * 60 * 30;
    const out = stepGoals(w, []);
    expect(out.some((e) => e.type === 'goalDone' && e.name === 'ANNA')).toBe(true);
  });

  it('"take villages": counts only his own winning storms', () => {
    const core = host(['ANNA', 'BOB']);
    core.step();
    const w = core.world;
    w.goals![goalKey('ANNA')]!.goal = { goal: { kind: 'takeVillage', count: 2 }, sunk: 0, status: 'open' };
    const storm = (shipId: number, won: boolean): SimEvent => ({ type: 'villageStormed', shipId, villageId: 0, men: 10, items: 0, chance: 0.5, won, lostAttackers: 1, lostDefenders: 3, ownerBefore: 'locals', gold: 0 });
    const annaShip = w.captains!.find((c) => c.name === 'ANNA')!.shipId;
    const bobShip = w.captains!.find((c) => c.name === 'BOB')!.shipId;
    expect(stepGoals(w, [storm(bobShip, true), storm(annaShip, false)])).toEqual([]);
    stepGoals(w, [storm(annaShip, true)]);
    expect(goalOf(w, 'ANNA')!.goal.villages).toBe(1);
    expect(stepGoals(w, [storm(annaShip, true)]).some((e) => e.type === 'goalDone')).toBe(true);
  });

  it('the host tells goalDone in the events it sends, and logs it', () => {
    const logs: string[] = [];
    const core = new HostCore(OPTS, (l) => logs.push(l));
    core.join(1, 'ANNA');
    core.step();
    core.world.goals![goalKey('ANNA')]!.goal = { goal: { kind: 'survive', minutes: 0.01 }, sunk: 0, status: 'open' };
    for (let i = 0; i < Math.round(2 / STEP_SECONDS); i++) core.step();
    expect(logs.some((l) => l.startsWith('GOAL: ANNA: GOAL DONE'))).toBe(true);
    const snap = JSON.parse(core.snapshot()) as { events: SimEvent[] };
    expect(snap.events.some((e) => e.type === 'goalDone')).toBe(true);
  });
});

describe('MP-13: the table of points', () => {
  it('people and bots, best first; a captain counts all his ships; people stay in the table', () => {
    const core = host(['ANNA', 'BOB']);
    core.step();
    const w = core.world;
    const anna = w.captains!.find((c) => c.name === 'ANNA')!.shipId;
    const bot = w.ships.find((s) => s.id !== 1 && s.id !== 2 && !w.captains!.some((c) => c.shipId === s.id))!.id;
    w.credit = { damage: {}, points: { [anna]: 1.5, [bot]: 5 }, sinks: { [bot]: 2, [anna]: 1 } };
    w.goals![goalKey('ANNA')]!.shipIds.push(99); // an old ship of his
    w.credit.points[99] = 2;
    const rows = pointsTable(w);
    expect(rows[0]!.name).not.toBe('ANNA'); // the bot has 5
    expect(rows.find((r) => r.name === 'ANNA')!.points).toBe(3.5);
    expect(rows.find((r) => r.name === 'BOB')!.human).toBe(true);
    expect(rows.map((r) => r.rank)).toEqual(rows.map((_, i) => i + 1));
    expect(rows.some((r) => !r.human)).toBe(true);
  });
});
