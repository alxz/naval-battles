import { describe, expect, it } from 'vitest';
import { createArenaWorld } from '../sim/arena';
import type { SimEvent } from '../sim/types';
import { countEvent, newCounters } from './battleCounters';
import { newsOf, type Listener } from './eventNews';
import { noteGoalEvent } from './goalEvents';
import type { GoalState } from './goal';
import { toastMs } from './toasts';

const world = createArenaWorld(5150, 4);
const myId = world.ships[0]!.id;
const other = world.ships[1]!.id;
const to: Listener = { world, myId, me: world.ships[0], villageOpen: false };

describe('what the captain hears of an event (AU2-5)', () => {
  it('a job taken: a line in the messages, a line in the log, a card', () => {
    const [n, ...more] = newsOf({ type: 'contractAccepted', shipId: myId, kind: 'spy', fromPort: 0, toPort: 1, toName: 'Havana', pay: 90 }, to);
    expect(more).toEqual([]);
    expect(n).toMatchObject({ title: 'JOB', line: 'THE SPY ABOARD: TO HAVANA FOR 90 GOLD', good: true, log: 'CONTRACT: JOB THE SPY ABOARD: TO HAVANA FOR 90 GOLD', show: { as: 'job', title: 'JOB TAKEN', bell: false } });
  });

  it('a job done rings the bell, a job lost does not', () => {
    const done = newsOf({ type: 'contractDone', shipId: myId, kind: 'vip', toPort: 1, gold: 70, toName: 'Havana' }, to)[0];
    const lost = newsOf({ type: 'contractFailed', shipId: myId, kind: 'vip', reason: 'late' }, to)[0];
    expect(done?.show).toMatchObject({ as: 'job', bell: true });
    expect(lost).toMatchObject({ title: 'JOB LOST', line: 'THE VIP WAITED TOO LONG', good: false, show: { as: 'job', bell: false } });
  });

  it('the jobs and rumours of another captain are his own affair', () => {
    expect(newsOf({ type: 'contractDone', shipId: other, kind: 'vip', toPort: 1, gold: 70 }, to)).toEqual([]);
    expect(newsOf({ type: 'rumourOver', shipId: other, rumourId: 1, kind: 'outlaw', why: 'stale' }, to)).toEqual([]);
  });

  it('the Dutchman comes with her picture, the kraken on a neon card, the hydra in a fight with short words', () => {
    const how = (e: SimEvent): string | undefined => newsOf(e, to)[0]?.show?.as;
    expect(how({ type: 'dutchmanMet', id: 1, shipId: myId, graceSeconds: 60 })).toBe('dutchman');
    expect(how({ type: 'krakenGrab', shipId: myId, krakenId: 1 })).toBe('mystic');
    expect(how({ type: 'hydraHit', shipId: myId, hydraId: 1, head: 0, hp: 0, cut: true, left: 3 })).toBe('words');
  });

  it('your lanterns: a parchment; those of another ship: nothing', () => {
    expect(newsOf({ type: 'lanterns', shipId: myId, on: true }, to)[0]?.show).toEqual({ as: 'toast', ms: toastMs(6000) });
    expect(newsOf({ type: 'lanterns', shipId: other, on: true }, to)).toEqual([]);
  });
});

describe('the counters of the battle (AU2-5)', () => {
  it('counts your balls and hits, and who sank you', () => {
    const c = newCounters();
    const hit = { type: 'hit', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 1, sailsLost: 0, crewLost: 0 } as const;
    countEvent(c, { type: 'gunFired', shipId: 1, side: 'port', x: 0, y: 0 }, 1);
    countEvent(c, { type: 'gunFired', shipId: 2, side: 'port', x: 0, y: 0 }, 1);
    countEvent(c, { ...hit, shipId: 2, byShipId: 1, zone: 'hull' }, 1);
    countEvent(c, { ...hit, shipId: 2, byShipId: 1, zone: 'rigging' }, 1);
    countEvent(c, { ...hit, shipId: 1, byShipId: 2, zone: 'hull' }, 1);
    countEvent(c, { type: 'sunk', shipId: 1, byShipId: 2 } as SimEvent, 1);
    expect(c).toMatchObject({ ballsFired: 1, enemyBalls: 1, hullHits: 1, myDuelHullHits: 1, enemyHullHits: 1, sunkBy: 2 });
  });
});

describe('the goal hears the events (AU2-5)', () => {
  const survive = (): GoalState => ({ goal: { kind: 'survive', minutes: 9 }, status: 'open', sunk: [] }) as unknown as GoalState;
  it('"survive" is lost with your ship, not with another one', () => {
    const goal = survive();
    expect(noteGoalEvent(goal, { type: 'sunk', shipId: other, byShipId: myId } as SimEvent, world, myId, true)).toBe(false);
    expect(noteGoalEvent(goal, { type: 'sunk', shipId: myId, byShipId: other } as SimEvent, world, myId, true)).toBe(true);
    expect(goal.status).toBe('failed');
  });
});
