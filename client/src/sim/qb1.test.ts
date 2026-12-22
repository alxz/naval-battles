// QB-1 (your test 21 Dec): the ship stops at the last point of a route; every gain counts for "earn gold".
import { describe, expect, it } from 'vitest';
import { goldOfEvent, noteGold, chooseGoal } from './goals';
import { Simulation } from './simulation';
import { createWorld } from './world';
import type { SimEvent } from './types';

describe('QB-1: the autopilot stops at the last point', () => {
  it('the sails are furled and the ship comes to a rest near the last point', () => {
    const s = new Simulation(createWorld(7, 1));
    s.world.ships = s.world.ships.slice(0, 1);
    s.world.bots = [];
    const me = s.world.ships[0]!;
    s.queueCommand({ type: 'setSails', shipId: 1, value: 1 });
    for (let i = 0; i < 90; i++) s.update(1 / 30); // some way on
    const goal = { x: me.x + Math.cos(me.headingRad) * 400, y: me.y + Math.sin(me.headingRad) * 400 };
    s.queueCommand({ type: 'setRoute', shipId: 1, points: [goal] });
    let gone = false;
    for (let i = 0; i < 30 * 400 && !gone; i++) {
      s.update(1 / 30);
      gone = !s.world.routes || s.world.routes.length === 0;
    }
    expect(gone).toBe(true);
    for (let i = 0; i < 30 * 5; i++) s.update(1 / 30);
    expect(me.sailLevel).toBeLessThan(0.02);
    for (let i = 0; i < 30 * 120; i++) s.update(1 / 30);
    expect(me.speed).toBeLessThan(0.5);
  });
});

describe('QB-1: every gain counts for the goal', () => {
  const ev = (e: unknown): SimEvent => e as SimEvent;
  it('jobs, legends, caravans, bounties and plunder count; other ships\' gains do not', () => {
    expect(goldOfEvent(ev({ type: 'contractDone', shipId: 1, kind: 'spy', toPort: 2, gold: 570 }), 1)).toBe(570);
    expect(goldOfEvent(ev({ type: 'dutchmanSunk', id: 1, x: 0, y: 0, shipId: 1, fast: false, gold: 396, clue: true, grape: 0, chain: 0 }), 1)).toBe(396);
    expect(goldOfEvent(ev({ type: 'krakenSlain', id: 1, shipId: 1, gold: 300, shares: 2 }), 1)).toBe(300);
    expect(goldOfEvent(ev({ type: 'convoyReward', shipId: 1, role: 'escort', gold: 210, fought: true, port: 'x', traders: 1 }), 1)).toBe(210);
    expect(goldOfEvent(ev({ type: 'bounty', shipId: 9, byShipId: 1, gold: 100, port: 0 }), 1)).toBe(100);
    expect(goldOfEvent(ev({ type: 'villageStormed', shipId: 1, villageId: 0, men: 1, items: 0, chance: 1, won: true, lostAttackers: 0, lostDefenders: 0, ownerBefore: 'x', gold: 17 }), 1)).toBe(17);
    expect(goldOfEvent(ev({ type: 'contractDone', shipId: 2, kind: 'spy', toPort: 2, gold: 570 }), 1)).toBe(0);
  });
  it('the goal of your log (2500 gold) is done when the pay of a job counts', () => {
    const w = createWorld(5150, 1);
    const st = chooseGoal(5150 * 6 + 2, w.ships, 1); // seed mod 6 = 2: earn gold
    if (!st) throw new Error('no goal');
    expect(st.goal.kind).toBe('earnGold');
    if (st.goal.kind !== 'earnGold') throw new Error('not an earn goal');
    noteGold(st, st.goal.amount - 500); // the gold of the old rules
    expect(st.status).toBe('open');
    noteGold(st, goldOfEvent(ev({ type: 'contractDone', shipId: 1, kind: 'spy', toPort: 2, gold: 570 }), 1)); // the job that the card forgot
    expect(st.status).toBe('done');
  });
});
