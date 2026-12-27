// CR-3b: the words of the governor's jobs, the pin and the page of the merchant in your care.
import { describe, expect, it } from 'vitest';
import type { Contract } from '../sim/types';
import { goalsPage, wardWords } from './goalsPage';
import { taskPins } from './jobPins';
import { jobNews, missionDone, missionTaken, orderLost } from './missionWords';

const guard: Contract = { shipId: 1, kind: 'guard', fromPort: 0, toPort: 1, pay: 500, acceptedTick: 0, toName: 'Tortuga', payer: 'netherlands', wardId: 7 };
const warrant: Contract = { shipId: 1, kind: 'warrant', fromPort: 0, toPort: -1, pay: 550, acceptedTick: 0, toName: 'RED SILAS OF THE SLOOP OWL', payer: 'england', targetId: 9, tipX: 10, tipY: 20 };

describe('CR-3b: words', () => {
  it('taken, done, lost', () => {
    expect(missionTaken('guard', 'TORTUGA', 500)).toContain('TO TORTUGA FOR 500 GOLD');
    expect(missionTaken('warrant', 'RED SILAS', 550)).toContain('RED SILAS FOR 550 GOLD');
    expect(missionDone('guard', 'TORTUGA')).toBe('THE MERCHANT IS SAFE IN TORTUGA');
    expect(orderLost('guard', 'gone')).toBe('THE MERCHANT IS LOST');
    expect(orderLost('guard', 'held')).toContain('SAILED ON WITHOUT YOU');
    expect(orderLost('guard', 'lost')).toBeNull();
    expect(orderLost('hunt', 'gone')).toBeNull();
  });
  it('news on the way', () => {
    for (const what of ['tip', 'raider', 'far', 'port'] as const) expect(jobNews({ type: 'jobNews', shipId: 1, kind: 'guard', what, toName: 'Tortuga' }, '2 KM AHEAD').line).toMatch(/2 KM AHEAD|TORTUGA/);
  });
  it('her hull and how far she is', () => {
    expect(wardWords({ x: 300, y: 400, hull: 220, shipClass: 'fluyt' }, { x: 0, y: 0 })).toBe('HULL 50%, 500 M FROM YOU');
    expect(wardWords(undefined, { x: 0, y: 0 })).toBe('');
  });
  it('the page says who pays', () => {
    const page = (job: Contract) => goalsPage({ goal: null, job, ward: 'HULL 50%', tick: 0, nameOf: () => '', portName: () => 'Havana', where: () => '' }).details[0]!;
    expect(page(guard)).toMatchObject({ head: 'JOB FROM THE DUTCH GUILD' });
    expect(page(guard).rows).toContainEqual(['PAY', '500 GOLD FROM THE GUILD']);
    expect(page(warrant)).toMatchObject({ head: 'JOB FROM THE GOVERNOR' });
  });
  it('the pins: on the merchant, on the last word of the pirate', () => {
    const base = { world: {}, goal: null, ports: [{ x: 1, y: 1 }, { x: 2, y: 2 }], sightings: [], me: { x: 0, y: 0 } };
    expect(taskPins({ ...base, job: guard, ward: { x: 5, y: 6 } })[0]).toMatchObject({ x: 5, y: 6, note: 'YOUR MERCHANT' });
    expect(taskPins({ ...base, job: warrant })[0]).toMatchObject({ x: 10, y: 20, note: 'LAST WORD OF HIM' });
  });
});
