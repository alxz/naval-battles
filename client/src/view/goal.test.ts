import { describe, expect, it } from 'vitest';
import type { ShipState } from '../sim/types';
import type { Port } from '../sim/port';
import { GOAL_GOLD, chooseGoal, goalBannerWord, goalLine, goldOfEvent, noteArrived, noteCaptured, noteGold, noteLost, noteSunk, noteTime } from './goal';

const ship = (id: number, nation: string): ShipState => ({ id, nation }) as unknown as ShipState;
const names = (id: number): string => `SHIP ${id}`;
const fleet = [ship(1, 'england'), ship(2, 'spain'), ship(3, 'pirates'), ship(4, 'france'), ship(5, 'netherlands')];

describe('chooseGoal (D77)', () => {
  it('no bots, no goal', () => {
    expect(chooseGoal(6, [ship(1, 'england')], 1)).toBeNull();
  });
  it('seed mod 6 = 0 with a pirate asks to sink that pirate', () => {
    const s = chooseGoal(6, fleet, 1)!;
    expect(s.goal).toEqual({ kind: 'sinkPirate', targetId: 3 });
  });
  it('seed mod 6 = 1 asks to sink 3 ships; fewer bots, fewer ships', () => {
    expect(chooseGoal(7, fleet, 1)!.goal).toEqual({ kind: 'sinkShips', count: 3 });
    expect(chooseGoal(7, fleet.slice(0, 3), 1)!.goal).toEqual({ kind: 'sinkShips', count: 2 });
  });
  it('the same seed gives the same goal', () => {
    expect(chooseGoal(12345, fleet, 1)).toEqual(chooseGoal(12345, fleet, 1));
  });
  it('without a pirate every seed gives "sink N ships"', () => {
    const none = fleet.filter((s) => s.nation !== 'pirates');
    expect(chooseGoal(6, none, 1)!.goal.kind).toBe('sinkShips');
  });
});

describe('noteSunk (D77)', () => {
  it('the pirate sunk by you: done', () => {
    const s = chooseGoal(6, fleet, 1)!;
    expect(noteSunk(s, 2, 1, 1, 3)).toBeNull(); // another ship: nothing
    expect(noteSunk(s, 3, 1, 1, 2)).toBe('done');
  });
  it('the pirate sunk by another ship: the goal is lost', () => {
    const s = chooseGoal(6, fleet, 1)!;
    expect(noteSunk(s, 3, 2, 1, 3)).toBe('failed');
  });
  it('sink 3: counts only your kills; done at the third', () => {
    const s = chooseGoal(7, fleet, 1)!;
    expect(noteSunk(s, 2, 1, 1, 3)).toBeNull();
    expect(noteSunk(s, 3, 4, 1, 2)).toBeNull(); // sunk by a bot: not counted
    expect(noteSunk(s, 4, 1, 1, 1)).toBeNull();
    expect(s.sunk).toBe(2);
    expect(noteSunk(s, 5, 1, 1, 0)).toBe('done');
  });
  it('sink 3: lost when too few ships are left to reach it', () => {
    const s = chooseGoal(7, fleet, 1)!;
    expect(noteSunk(s, 2, 3, 1, 2)).toBe('failed'); // you sank none and only 2 are afloat: 3 can no longer be reached
    expect(s.status).toBe('failed');
  });
  it('after done or lost nothing changes', () => {
    const s = chooseGoal(6, fleet, 1)!;
    noteSunk(s, 3, 1, 1, 2);
    expect(noteSunk(s, 2, 1, 1, 1)).toBeNull();
    expect(s.status).toBe('done');
  });
});

describe('goalLine (D77)', () => {
  it('words for every state', () => {
    const p = chooseGoal(6, fleet, 1)!;
    expect(goalLine(p, names)).toBe('GOAL: SINK THE PIRATE SHIP 3');
    const t = chooseGoal(7, fleet, 1)!;
    expect(goalLine(t, names)).toBe('GOAL: SINK 3 SHIPS 0/3');
    expect(goalLine(null, names)).toBe('');
    expect(goalBannerWord(t, names)).toBe('');
    noteSunk(p, 3, 1, 1, 2);
    expect(goalBannerWord(p, names)).toBe('GOAL DONE: PIRATE SHIP 3 BEATEN');
  });
});

describe('goals by side (M4c-1, D99)', () => {
  const t = (id: number, nation: string, team: number): ShipState => ({ id, nation, team }) as unknown as ShipState;
  const navyFleet = [t(1, 'england', 0), t(2, 'england', 0), t(3, 'pirates', 1), t(4, 'spain', 1)];
  it('navy: friends are no goal; the pirate or the enemies are', () => {
    expect(chooseGoal(6, navyFleet, 1, 'navy')!.goal).toEqual({ kind: 'sinkPirate', targetId: 3 });
    expect(chooseGoal(7, navyFleet, 1, 'navy')!.goal).toEqual({ kind: 'sinkShips', count: 2 }); // 2 enemies, not 3 bots
  });
  it('pirate: take a prize on seed mod 6 = 0, else sink ships (never "sink the pirate")', () => {
    const f = [t(1, 'pirates', 0), t(2, 'pirates', 0), t(3, 'spain', 1), t(4, 'france', 1)];
    expect(chooseGoal(6, f, 1, 'pirate')!.goal).toEqual({ kind: 'captureShip' });
    expect(chooseGoal(7, f, 1, 'pirate')!.goal).toEqual({ kind: 'sinkShips', count: 2 });
  });
  it('no enemies, no goal', () => {
    expect(chooseGoal(6, [t(1, 'england', 0), t(2, 'england', 0)], 1, 'navy')).toBeNull();
  });
  it('captureShip: done by a prize, lost when nobody is left', () => {
    const s = chooseGoal(6, [t(1, 'pirates', 0), t(3, 'spain', 1)], 1, 'pirate')!;
    expect(noteCaptured(s)).toBe('done');
    expect(goalLine(s, names)).toBe('GOAL DONE: PRIZE TAKEN');
    const lost = chooseGoal(6, [t(1, 'pirates', 0), t(3, 'spain', 1)], 1, 'pirate')!;
    expect(noteSunk(lost, 3, 1, 1, 0)).toBe('failed');
    expect(goalLine(lost, names)).toContain('LOST');
  });
});

describe('earn gold and reach a port (M4g-3, D99)', () => {
  const t = (id: number, nation: string, team: number, x = 0, y = 0): ShipState => ({ id, nation, team, x, y }) as unknown as ShipState;
  const ports = [
    { name: 'Port Royal', owner: 'england', x: 5000, y: 0 },
    { name: 'Tortuga', owner: 'pirates', x: 0, y: 5000, haven: true },
    { name: 'Bridgetown', owner: 'england', x: -5000, y: 0 },
  ] as unknown as Port[];
  const f = [t(1, 'england', 0), t(2, 'england', 0), t(3, 'spain', 1), t(4, 'france', 1)];

  it('seed mod 6 = 2: a purse from the list, by the rest of the seed', () => {
    const s = chooseGoal(2, f, 1, 'navy', ports)!;
    expect(s.goal).toEqual({ kind: 'earnGold', amount: GOAL_GOLD[0] });
    expect(s.gold).toBe(0);
    expect(chooseGoal(8, f, 1, 'navy', ports)!.goal).toEqual({ kind: 'earnGold', amount: GOAL_GOLD[1] });
  });
  it('earnGold counts only your gold and is done at the purse', () => {
    const s = chooseGoal(2, f, 1, 'navy', ports)!;
    expect(goalLine(s, names)).toBe('GOAL: EARN 1500 MORE GOLD 0/1500');
    expect(noteGold(s, 0)).toBeNull();
    expect(noteGold(s, 900)).toBeNull();
    expect(goalLine(s, names)).toBe('GOAL: EARN 1500 MORE GOLD 900/1500');
    expect(noteGold(s, 700)).toBe('done');
    expect(goalLine(s, names)).toBe('GOAL DONE: 1500 GOLD EARNED');
    expect(noteGold(s, 5000)).toBeNull();
  });
  it('noteGold does nothing for another goal', () => {
    expect(noteGold(chooseGoal(7, f, 1, 'navy', ports)!, 9999)).toBeNull();
  });
  it('goldOfEvent: your plunder, sold prizes, salvage and ransom received only', () => {
    expect(goldOfEvent({ type: 'captured', shipId: 3, byShipId: 1, gold: 120 } as never, 1)).toBe(120);
    expect(goldOfEvent({ type: 'captured', shipId: 3, byShipId: 4, gold: 120 } as never, 1)).toBe(0);
    expect(goldOfEvent({ type: 'prizeSold', shipId: 3, byShipId: 1, gold: 2000 } as never, 1)).toBe(2000);
    expect(goldOfEvent({ type: 'salvage', shipId: 3, byShipId: 1, gold: 300 } as never, 1)).toBe(300);
    expect(goldOfEvent({ type: 'ransom', shipId: 1, targetId: 3, gold: 400 } as never, 1)).toBe(400); // you were paid
    expect(goldOfEvent({ type: 'ransom', shipId: 3, targetId: 1, gold: 400 } as never, 1)).toBe(0); // you paid
    expect(goldOfEvent({ type: 'sunk' } as never, 1)).toBe(0);
    // FIX-2: the chest of your village, what the terms leave you, a find on board; never what you pay
    expect(goldOfEvent({ type: 'villageLanded', shipId: 1, relation: 'own', gold: 800 } as never, 1)).toBe(800);
    expect(goldOfEvent({ type: 'villageTerms', shipId: 3, ownerId: 1, state: 'accepted', gold: 50 } as never, 1)).toBe(50);
    expect(goldOfEvent({ type: 'villageTerms', shipId: 1, ownerId: 3, state: 'accepted', gold: 50 } as never, 1)).toBe(0);
    expect(goldOfEvent({ type: 'aboardNews', shipId: 1, what: 'ratFound', gold: 17 } as never, 1)).toBe(17);
    expect(goldOfEvent({ type: 'incidentDone', shipId: 1, gold: -20 } as never, 1)).toBe(0);
  });
  it('seed mod 6 = 3: the Navy goes to a port of its nation, a pirate to the haven', () => {
    const navy = chooseGoal(3, f, 1, 'navy', ports)!;
    expect(navy.goal.kind).toBe('reachPort');
    expect((navy.goal as { name: string }).name).toMatch(/Port Royal|Bridgetown/);
    const pirates = [t(1, 'pirates', 0), t(3, 'spain', 1)];
    expect(chooseGoal(3, pirates, 1, 'pirate', ports)!.goal).toEqual({ kind: 'reachPort', port: 1, name: 'Tortuga' });
    expect(chooseGoal(3, [t(1, 'pirates', 0), t(3, 'spain', 1)], 1, 'renegade', ports)!.goal).toEqual({ kind: 'reachPort', port: 1, name: 'Tortuga' });
  });
  it('no port to go to: sink ships instead; never the port you already lie in', () => {
    expect(chooseGoal(3, f, 1, 'navy', [])!.goal.kind).toBe('sinkShips');
    const here = [t(1, 'pirates', 0, 0, 5000), t(3, 'spain', 1)]; // at Tortuga
    expect(chooseGoal(3, here, 1, 'pirate', ports)!.goal.kind).toBe('sinkShips');
  });
  it('noteArrived: done in the safe water of that port, not before, not as an offender', () => {
    const pirates = [t(1, 'pirates', 0), t(3, 'spain', 1)];
    const s = chooseGoal(3, pirates, 1, 'pirate', ports)!;
    expect(goalLine(s, names)).toBe('GOAL: REACH TORTUGA');
    const me = pirates[0]!;
    expect(noteArrived(s, me, ports)).toBeNull(); // at the origin, far off
    me.x = 0;
    me.y = 4900;
    me.offender = { port: 1, seconds: 0 } as never;
    expect(noteArrived(s, me, ports)).toBeNull(); // an offender there
    delete me.offender;
    expect(noteArrived(s, me, ports)).toBe('done');
    expect(goalLine(s, names)).toBe('GOAL DONE: TORTUGA REACHED');
    expect(noteArrived(s, me, ports)).toBeNull();
  });
});

describe('M4g-6: survive and sink the biggest', () => {
  const cls = (id: number, nation: string, shipClass: string, team = 1): ShipState => ({ id, nation, shipClass, team }) as unknown as ShipState;
  const f = [cls(1, 'england', 'sloop', 0), cls(2, 'spain', 'frigate'), cls(3, 'pirates', 'brigantine'), cls(4, 'france', 'frigate')];
  it('seed mod 6 = 4: survive 6/8/10 minutes by the rest of the seed', () => {
    expect(chooseGoal(4, f, 1, 'navy')!.goal).toEqual({ kind: 'survive', minutes: 6 });
    expect(chooseGoal(28, f, 1, 'navy')!.goal).toEqual({ kind: 'survive', minutes: 8 });
    expect(chooseGoal(16, f, 1, 'navy')!.goal).toEqual({ kind: 'survive', minutes: 10 });
    expect(chooseGoal(10, f, 1, 'navy')!.goal).toEqual({ kind: 'rescue', count: 1 }); // LS-1: an odd rest asks for castaways
  });
  it('survive: the clock runs, done at the time, lost when you sink', () => {
    const s = chooseGoal(4, f, 1, 'navy')!;
    expect(goalLine(s, names)).toBe('GOAL: SURVIVE 6 MIN, 6:00 LEFT');
    expect(noteTime(s, 125)).toBeNull();
    expect(goalLine(s, names)).toBe('GOAL: SURVIVE 6 MIN, 3:55 LEFT');
    expect(noteTime(s, 360)).toBe('done');
    expect(goalLine(s, names)).toBe('GOAL DONE: SURVIVED 6 MIN');
    expect(noteLost(s)).toBeNull(); // already done
    const l = chooseGoal(4, f, 1, 'navy')!;
    expect(noteLost(l)).toBe('failed');
    expect(goalLine(l, names)).toBe('GOAL LOST: SUNK BEFORE 6 MIN');
    expect(noteTime(l, 9999)).toBeNull();
  });
  it('noteLost and noteTime do nothing for other goals', () => {
    const s = chooseGoal(5, f, 1, 'navy')!;
    expect(noteLost(s)).toBeNull();
    expect(noteTime(s, 9999)).toBeNull();
  });
  it('seed mod 6 = 5: the heaviest enemy (the first of equals); friends do not count', () => {
    const s = chooseGoal(5, f, 1, 'navy')!;
    expect(s.goal).toEqual({ kind: 'sinkBiggest', targetId: 2 });
    expect(goalLine(s, names)).toBe('GOAL: SINK THE BIGGEST SHIP 2');
    expect(noteSunk(s, 3, 1, 1, 2)).toBeNull();
    expect(noteSunk(s, 2, 1, 1, 1)).toBe('done');
    expect(goalLine(s, names)).toBe('GOAL DONE: BIGGEST SHIP 2 BEATEN');
  });
  it('the biggest sunk by another ship: lost', () => {
    expect(noteSunk(chooseGoal(5, f, 1, 'navy')!, 2, 3, 1, 2)).toBe('failed');
  });
});
