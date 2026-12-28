// AU2-1a: the rule errors of the second audit (docs/audit-2-aud-0-2026-12-27-en.md), one group per finding.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { addCaptain, removeCaptain } from './captains';
import { goalKey, goalPauses, stepGoals } from './captainGoals';
import { MISSION_SLOT, acceptContract, contractOf, offersAt, offersFor, stepContracts } from './contracts';
import { SHIP_CLASSES } from './data';
import { DICE, matching, sailorWord } from './dice';
import { newEconomy } from './economy';
import { FLEET, launchFleet, stepFleet } from './fleet';
import { PORTS } from './port';
import { renewSold, takeShip } from './prize';
import { commandProblem } from '../net/protocol';
import type { Contract, ShipState, World } from './types';
import { ENEMY_CLASS_WEIGHTS, createWorld } from './world';

/** A living sea; you are ship 1, a pirate or a Spanish officer; every port is rich. */
function sea(side: 'pirate' | 'navy', seed = 5150): { w: World; me: ShipState } {
  const w = createWorld(seed, 26);
  w.captainSide = side;
  const me = w.ships[0]!;
  me.nation = side === 'pirate' ? 'pirates' : 'spain';
  me.team = 0;
  addCaptain(w, 1, 'YOU', true, side === 'navy' ? { side, navy: 'spain' } : { side });
  launchFleet(w, { seed, side, navy: 'spain', at: me, weights: ENEMY_CLASS_WEIGHTS });
  w.economy = newEconomy(PORTS.length);
  for (const m of w.economy.ports) m.treasury = 9000;
  w.events = [];
  return { w, me };
}

describe('A2: nobody is paid for his own friends', () => {
  it('a pirate finds no ship of his own side on a board; the other jobs stay; the host refuses her too', () => {
    const { w, me } = sea('pirate');
    let hidden = 0;
    let left = 0;
    for (let day = 0; day < 40; day++) {
      w.tick = day * 720 * 30 + 5;
      for (let i = 0; i < PORTS.length; i++) {
        const all = offersAt(w, i);
        const mine = offersFor(w, me, i);
        left += mine.length;
        for (const o of mine) if (o.targetId !== undefined) expect(w.ships.find((s) => s.id === o.targetId)!.team).not.toBe(me.team);
        const gone = all.filter((o) => !mine.some((x) => x.index === o.index));
        for (const o of gone) expect(['hunt', 'alive']).toContain(o.kind);
        hidden += gone.length;
        if (gone[0] && !PORTS[i]!.haven) {
          Object.assign(me, { x: PORTS[i]!.x, y: PORTS[i]!.y });
          expect(acceptContract(w, me, gone[0].index)).toBe('gone');
        }
      }
    }
    expect(hidden).toBeGreaterThan(5);
    expect(left).toBeGreaterThan(200);
  });

  it('an officer of Spain still hunts the outlaws', () => {
    const { w, me } = sea('navy');
    let hunts = 0;
    for (let day = 0; day < 40; day++) {
      w.tick = day * 720 * 30 + 5;
      for (let i = 0; i < PORTS.length; i++) hunts += offersFor(w, me, i).filter((o) => o.kind === 'hunt' || (o.index === MISSION_SLOT && o.kind === 'alive')).length;
    }
    expect(hunts).toBeGreaterThan(5);
  });

  it('a target that came to his side by a change of flag pays nothing; one he took does', () => {
    const { w, me } = sea('navy');
    const prey = w.ships.find((s) => s.nation === 'pirates')!;
    const job = (): Contract => ({ shipId: 1, kind: 'hunt', fromPort: 0, toPort: -1, targetId: prey.id, pay: 500, acceptedTick: 0, toName: 'X' });
    me.gold = 100;
    prey.team = me.team;
    w.contracts = [job()];
    stepContracts(w);
    expect(contractOf(w, 1)).toBeUndefined();
    expect(w.events.some((e) => e.type === 'contractDone')).toBe(false);
    expect(me.gold).toBe(100);
    w.events = [];
    prey.prizeOf = { captorId: 1, seconds: 0, valueGold: 100, team: 1 };
    w.contracts = [job()];
    stepContracts(w);
    expect(w.events.some((e) => e.type === 'contractDone')).toBe(true);
  });
});

describe('B4: the old storm is gone', () => {
  it('the host does not know the order any more', () => {
    expect(commandProblem({ type: 'villageAssault', shipId: 1, men: 20, items: 0 }, 1)).toMatch(/may not send/);
  });
});

describe('C1, C2: a ship that changes hands', () => {
  it('sold in a port, she begins without her old wounds, torn sails and price', () => {
    const { w } = sea('navy');
    const s = w.ships.find((x) => x.nation === 'pirates')!;
    Object.assign(s, { sails: 5, wounds: { fire: 0.5, mast: 0.8 }, mendFirst: 'fire', woundedBy: 1, bounty: 300, debt: 50, debtSeen: 10, repairOwed: 0.4, hull: 3 });
    renewSold(w, s, 0);
    expect(s.hull).toBe(SHIP_CLASSES[s.shipClass]!.hullPoints);
    for (const key of ['sails', 'wounds', 'mendFirst', 'woundedBy', 'bounty', 'debt', 'debtSeen', 'repairOwed'] as const) expect(s[key], key).toBeUndefined();
  });

  it('a merchant taken as his new ship leaves him neither her papers nor her home; his own record goes with him', () => {
    const { w, me } = sea('navy');
    const prize = w.ships.find((s) => SHIP_CLASSES[s.shipClass]?.trader)!;
    Object.assign(prize, { consign: { from: 0, to: 1, good: 'sugar' }, home: 2, offences: 4 });
    me.offences = 1;
    expect(takeShip(w, me, prize)).toBe(true);
    expect(me.consign).toBeUndefined();
    expect(me.home).toBeUndefined();
    expect(me.offences).toBe(1);
    expect(prize.offences).toBeUndefined();
  });
});

describe('C3: "survive" counts only the time on board', () => {
  it('the clock stands while he is away', () => {
    const { w } = sea('navy');
    w.goals = {};
    w.goals[goalKey('YOU')] = { goal: { goal: { kind: 'survive', minutes: 6 }, sunk: 0, status: 'open' }, number: 0, startTick: 0, done: 0, failed: 0, shipIds: [1] };
    w.tick = 60 * 30;
    stepGoals(w, []);
    goalPauses(w, 'YOU');
    removeCaptain(w, 1);
    w.tick = 20 * 60 * 30;
    stepGoals(w, []);
    addCaptain(w, 1, 'YOU', true);
    stepGoals(w, []);
    expect(w.goals[goalKey('YOU')]!.goal.status).toBe('open');
    w.tick += 5 * 60 * 30 - 30;
    stepGoals(w, []);
    expect(w.goals[goalKey('YOU')]!.goal.status).toBe('open');
    w.tick += 60;
    stepGoals(w, []);
    expect(w.goals[goalKey('YOU')]!.goal.status).toBe('done');
  });
});

describe('C4: a captain sinks and leaves', () => {
  it('his ship comes back as a bot, like any lost ship', () => {
    const { w, me } = sea('navy');
    me.sunk = true;
    w.events = [{ type: 'sunk', shipId: 1, byShipId: 2, x: me.x, y: me.y }];
    stepFleet(w, 1 / 30);
    expect(w.fleet!.due).toHaveLength(0); // his new sloop is the business of the host
    w.events = [];
    removeCaptain(w, 1);
    for (let i = 0; i < (FLEET.respawnSeconds + 5) * 30 && me.sunk; i++) {
      w.tick += 1;
      stepFleet(w, 1 / 30);
    }
    expect(me.sunk).toBe(false);
    expect(w.fleet!.due).toHaveLength(0);
  });
});

describe('C6: the lots of the first word', () => {
  it('one lot is drawn for each face before the sorting, and he still says a face he has most of', () => {
    const g = { seats: [{ dice: [2, 2, 5] }, { dice: [1, 1, 1] }] } as unknown as Parameters<typeof sailorWord>[0];
    const careful = { ...Object.values(DICE.sailors)[0]!, bluff: 0 };
    const said = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const word = sailorWord(g, [2, 2, 5], careful, { rngState: seed })!;
      expect(matching([2, 2, 5], word.face)).toBe(2);
      said.add(word.face);
    }
    expect(said).toEqual(new Set([2]));
    const even = new Set<number>();
    for (let seed = 0; seed < 60; seed++) even.add(sailorWord(g, [2, 4, 6], careful, { rngState: seed })!.face);
    expect(even).toEqual(new Set([2, 4, 6])); // ties go by lot
  });
});
