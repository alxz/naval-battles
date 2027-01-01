import { describe, expect, it } from 'vitest';
import type { Contract } from '../sim/types';
import type { GoalState } from '../sim/goals';
import { goalsPage } from './goalsPage';
import { taskPins } from './jobPins';
import type { PinInput } from './jobPins';

const job = (over: Partial<Contract>): Contract => ({ shipId: 1, kind: 'spy', fromPort: 0, toPort: 1, pay: 400, acceptedTick: 0, ...over });
const village = { id: 7, name: 'Saona', pierX: 50, pierY: 60 };
const base: PinInput = { world: { villages: [village as never] }, goal: null, job: undefined, ports: [{ x: 0, y: 0 }, { x: 900, y: 100 }], sightings: [], me: { x: 300, y: 2000 } };
const goal = (g: GoalState['goal'], over: Partial<GoalState> = {}): GoalState => ({ goal: g, sunk: 0, status: 'open', ...over });
const carry = { kind: 'carry', what: 'vip', fromPort: 0, fromName: 'A', toPort: 1, toName: 'B', limitMin: 14 } as const;

describe('the pins of the tasks (JOB-1)', () => {
  it('a carry job: the port; an agent: the circle; a scout: the pier with its ring', () => {
    expect(taskPins({ ...base, job: job({}) })).toEqual([{ no: 1, x: 900, y: 100 }]);
    expect(taskPins({ ...base, job: job({ kind: 'agent' }) })[0]!.radiusM).toBe(70);
    const s = taskPins({ ...base, job: job({ kind: 'scout', toPort: -1, toVillage: 7 }) })[0]!;
    expect([s.x, s.y]).toEqual([50, 60]);
    expect(s.radiusM).toBeGreaterThan(50);
  });
  it('a hunted ship: the tip of the port, then where you saw her last, never a live mark', () => {
    const j = job({ kind: 'hunt', toPort: -1, targetId: 5, tipX: 10, tipY: 20 });
    expect(taskPins({ ...base, job: j })[0]).toMatchObject({ x: 10, y: 20, note: "THE PORT'S TIP" });
    expect(taskPins({ ...base, job: j, sightings: [{ shipId: 5, x: 33, y: 44, inSight: false }] })[0]).toMatchObject({ x: 33, y: 44, note: 'LAST SEEN' });
    expect(taskPins({ ...base, goal: goal({ kind: 'sinkPirate', targetId: 5 }) })).toEqual([]); // not seen yet: no pin
  });
  it('the goal is number 1 and the job number 2; a carry goal moves its pin when the load is aboard', () => {
    const two = taskPins({ ...base, goal: goal(carry), job: job({}) });
    expect(two.map((p) => [p.no, p.x])).toEqual([[1, 0], [2, 900]]);
    expect(taskPins({ ...base, goal: goal(carry, { loaded: true }) })[0]!.x).toBe(900);
    expect(taskPins({ ...base, goal: goal(carry, { status: 'done' }) })).toEqual([]);
  });
  it('an epic: fetch, then home; the kraken lies due north', () => {
    expect(taskPins({ ...base, job: job({ kind: 'epicMap', toPort: -1, toVillage: 7, stage: 'fetch' }) })[0]!.x).toBe(50);
    expect(taskPins({ ...base, job: job({ kind: 'epicMap', toPort: -1, toVillage: 7, stage: 'deliver' }) })[0]!.x).toBe(0);
    const k = taskPins({ ...base, job: job({ kind: 'epicBeak', toPort: -1, stage: 'fetch' }) })[0]!;
    expect(k.x).toBe(300);
    expect(k.y).toBeLessThan(base.me.y);
  });
});

describe('the CURRENT GOALS page (JOB-1)', () => {
  const page = (g: GoalState | null, j?: Contract) => goalsPage({ goal: g, job: j, tick: 0, nameOf: (id) => `SLOOP ${id}`, portName: (i) => ['Port A', 'Port B'][i] ?? '?', where: (no) => (no === 2 ? 'NEAR PORT B' : '') });
  it('short tasks on top, the pay, the clock and the place in the details', () => {
    const p = page(goal({ kind: 'earnGold', amount: 4000 }, { gold: 120 }), job({ kind: 'vip', deadlineTick: 30 * 125 }));
    expect(p.tasks).toEqual([{ no: 1, text: 'EARN 4000 MORE GOLD' }, { no: 2, text: 'BRING THE VIP TO PORT B' }]);
    expect(p.details[0]!.rows[0]).toEqual(['EARNED', '120 OF 4000']);
    expect(Object.fromEntries(p.details[0]!.rows)).toMatchObject({ PAY: 'NO GOLD: FOR HONOUR' }); // FIX-2
    expect(Object.fromEntries(p.details[1]!.rows)).toMatchObject({ PAY: '400 GOLD FROM PORT A', 'TIME LEFT': '2:05', WHERE: 'NEAR PORT B' });
  });
  it('a carry goal names the next step only; an ended goal says a new one comes', () => {
    expect(page(goal(carry)).tasks[0]!.text).toBe('MEET THE VIP AT A');
    expect(page(goal(carry, { loaded: true, clockS: 60, loadedAtS: 0 })).tasks[0]!.text).toBe('BRING THE VIP TO B');
    expect(page(goal({ kind: 'reachPort', port: 1, name: 'B' }, { status: 'done' })).tasks[0]!.text).toBe('REACH B: DONE');
  });
});
