import { describe, expect, it } from 'vitest';
import type { AttackPlan, Command, DefencePlan } from '../sim/types';
import { CLIENT_COMMANDS } from './commandCheck';
import type { ClientCommandType } from './commandCheck';
import { HostCore } from './lanBattle';
import { commandProblem } from './protocol';

const attack: AttackPlan = { ropes: 3, boarders: 20, snipers: 4, holders: 3, style: 'rush', grape: true, grenades: false, armour: false, rum: true, aim: 'officer' };
const defence: DefencePlan = { line1: 20, line2: 10, snipers: 4, cutters: 3, style: 'hold', nets: true, grenades: false, armour: false, rum: false, aim: 'boarders' };

/** One good command of every kind a client may send (the type makes sure that none is missing). */
const GOOD: { [K in ClientCommandType]: Extract<Command, { type: K }> } = {
  setRudder: { type: 'setRudder', shipId: 1, value: -1 },
  setSails: { type: 'setSails', shipId: 1, value: 0.5 },
  setLanterns: { type: 'setLanterns', shipId: 1, on: false },
  setElevation: { type: 'setElevation', shipId: 1, valueDeg: 5 },
  setAmmo: { type: 'setAmmo', shipId: 1, ammo: 'chain' },
  fire: { type: 'fire', shipId: 1, side: 'port' },
  fireAt: { type: 'fireAt', shipId: 1, x: 10, y: -20, targetId: 2, volley: true, settle: 1 },
  setRoute: { type: 'setRoute', shipId: 1, points: [{ x: 1, y: 2 }], known: ['Isla Verde'] },
  clearRoute: { type: 'clearRoute', shipId: 1 },
  setCourse: { type: 'setCourse', shipId: 1, headingRad: 1 },
  manoeuvre: { type: 'manoeuvre', shipId: 1, order: 'stern', targetId: 2 },
  setOrders: { type: 'setOrders', shipId: 1, orders: { merchant: 'go', warship: 'evade', pirate: 'evade', legend: 'evade', village: 'round', friends: true } },
  callHelp: { type: 'callHelp', shipId: 1 },
  jettison: { type: 'jettison', shipId: 1 },
  dig: { type: 'dig', shipId: 1 },
  prizeDecision: { type: 'prizeDecision', shipId: 1, prizeId: -1, choice: 'sink' },
  board: { type: 'board', shipId: 1, targetId: 2 },
  boardPlan: { type: 'boardPlan', shipId: 1, plan: attack },
  boardParley: { type: 'boardParley', shipId: 1, share: 0.5 },
  boardAnswer: { type: 'boardAnswer', shipId: 1, answer: 'counter', share: 0.75 },
  boardLeave: { type: 'boardLeave', shipId: 1 },
  boardYield: { type: 'boardYield', shipId: 1 },
  callBoats: { type: 'callBoats', shipId: 1 },
  acceptContract: { type: 'acceptContract', shipId: 1, offer: 0 },
  abandonContract: { type: 'abandonContract', shipId: 1 },
  buyRefit: { type: 'buyRefit', shipId: 1, place: 'guns' },
  incident: { type: 'incident', shipId: 1, answer: 'cook' },
  diceStart: { type: 'diceStart', shipId: 1 },
  diceBid: { type: 'diceBid', shipId: 1, count: 3, face: 4 },
  diceCall: { type: 'diceCall', shipId: 1 },
  diceNext: { type: 'diceNext', shipId: 1 },
  diceLeave: { type: 'diceLeave', shipId: 1 },
  mendName: { type: 'mendName', shipId: 1, side: 'spain' },
  buyRumour: { type: 'buyRumour', shipId: 1, seller: 2, turn: 1 },
  dropRumour: { type: 'dropRumour', shipId: 1, rumourId: 3 },
  villageLand: { type: 'villageLand', shipId: 1, villageId: 0 },
  villageAttack: { type: 'villageAttack', shipId: 1, men: [4, 6, 4], means: ['axes', 'powder', 'fire'], style: 'rush' },
  villageRound: { type: 'villageRound', shipId: 1, style: 'hold', help: [true, false, false], citadel: 'terms' },
  villageCounter: { type: 'villageCounter', shipId: 1, villageId: 3 },
  villageDeed: { type: 'villageDeed', shipId: 1, deed: 'bribe', road: 2 },
  villageWatch: { type: 'villageWatch', shipId: 1, villageId: 3, watch: 'gate' },
  mendFirst: { type: 'mendFirst', shipId: 1, wound: 'leak' },
  villageArms: { type: 'villageArms', shipId: 1, villageId: 3, arms: 'pikes' },
  villageAnswer: { type: 'villageAnswer', shipId: 1, villageId: 3, accept: true },
  villageCommand: { type: 'villageCommand', shipId: 1, villageId: 2, on: true },
  villagePosts: { type: 'villagePosts', shipId: 1, villageId: 2, men: [5, 0, 9] },
  villageTrick: { type: 'villageTrick', shipId: 1, villageId: 2, trick: 'ambush' },
  villageHelp: { type: 'villageHelp', shipId: 1, villageId: 2, men: 5 },
  villageDefend: { type: 'villageDefend', shipId: 1, villageId: 2, style: 'hold' },
  villageWithdraw: { type: 'villageWithdraw', shipId: 1 },
  villageCrew: { type: 'villageCrew', shipId: 1, ashore: -5 },
  villageSiege: { type: 'villageSiege', shipId: 1, on: true },
  villageBlock: { type: 'villageBlock', shipId: 1, on: false },
  villageSortie: { type: 'villageSortie', shipId: 1, villageId: 3 },
  villageLeave: { type: 'villageLeave', shipId: 1 },
};
const good = Object.values(GOOD) as (Command & { shipId: number })[];

/** Values that a field never has. NaN and Infinity cannot come as JSON (they become null), but our own screen checks its orders here too. */
const JUNK: unknown[] = [null, 'x', {}, [], NaN, Infinity, 1e300, 'constructor'];

describe('AUD-1a: the fields of a command from the network', () => {
  it('every command of the game passes, also after JSON', () => {
    expect(good.map((c) => c.type).sort()).toEqual([...CLIENT_COMMANDS].sort());
    for (const c of good) {
      expect(commandProblem(c, 1), c.type).toBeNull();
      expect(commandProblem(JSON.parse(JSON.stringify(c)), 1), c.type).toBeNull();
    }
    expect(commandProblem({ type: 'boardPlan', shipId: 1, plan: defence }, 1)).toBeNull();
  });

  it('refuses junk in every field of every command', () => {
    for (const c of good) {
      for (const key of Object.keys(c)) {
        if (key === 'type' || key === 'shipId') continue;
        for (const junk of JUNK) {
          if (key === 'orders' && typeof junk === 'object' && junk !== null) continue; // cleanOrders mends any table
          if ((key === 'points' || key === 'known') && Array.isArray(junk)) continue; // an empty list is a list
          expect(commandProblem({ ...c, [key]: junk }, 1), `${c.type}.${key} = ${String(junk)}`).not.toBeNull();
        }
      }
    }
  });

  it('CR-4a: keeps no companion for a page of the LAN: that is the career alone', () => {
    expect(commandProblem({ ...GOOD.prizeDecision, choice: 'keep' }, 1)).not.toBeNull();
  });

  it('refuses a command whose needed fields are missing', () => {
    expect(commandProblem({ type: 'setRoute', shipId: 1 }, 1)).toBe('setRoute: points is not a list');
    expect(commandProblem({ type: 'setSails', shipId: 1 }, 1)).toMatch(/value is not a number/);
    expect(commandProblem({ type: 'setRoute', shipId: 1, points: [{ x: 1 }] }, 1)).toMatch(/not a place/);
    expect(commandProblem({ type: 'setRoute', shipId: 1, points: [null] }, 1)).toMatch(/not a place/);
    expect(commandProblem({ type: 'constructor', shipId: 1 }, 1)).toMatch(/may not send/);
  });

  it('checks every field of a boarding plan', () => {
    for (const plan of [attack, defence]) {
      for (const key of Object.keys(plan)) expect(commandProblem({ type: 'boardPlan', shipId: 1, plan: { ...plan, [key]: 'x' } }, 1), key).toMatch(/^boardPlan/);
      expect(commandProblem({ type: 'boardPlan', shipId: 1, plan: { ...plan, snipers: -3 } }, 1)).toMatch(/not a count/);
    }
    expect(commandProblem({ type: 'boardPlan', shipId: 1, plan: { ...attack, line1: 'x' } }, 1)).toMatch(/both sides/);
  });

  it('a host that gets broken orders goes on and its world stays whole', () => {
    const core = new HostCore({ seed: 5, side: 'navy', bots: 4 });
    core.join(1, 'ANNA');
    for (const bad of [{ type: 'setRoute', shipId: 1 }, { type: 'setRudder', shipId: 1, value: 'left' }, { type: 'setSails', shipId: 1 }, { type: 'fire', shipId: 1, side: 'up' }, { type: 'boardPlan', shipId: 1, plan: 5 }]) {
      expect(core.command(1, bad)).not.toBeNull();
    }
    for (let i = 0; i < 90; i++) core.step();
    expect(core.stats.rejected).toBe(5);
    for (const s of core.world.ships) for (const n of [s.x, s.y, s.headingRad, s.speed, s.rudder]) expect(Number.isFinite(n)).toBe(true);
    expect(core.world.balls.filter((b) => b.shipId === 1)).toHaveLength(0);
  });
});

describe('AUD-1a: an error inside a step', () => {
  it('costs the waiting orders, not the game', () => {
    const log: string[] = [];
    const core = new HostCore({ seed: 5, side: 'navy', bots: 4 }, (l) => log.push(l));
    core.join(1, 'ANNA');
    core.step();
    const tick = core.world.tick;
    core.sim.queueCommand({ type: 'setRoute', shipId: 1 } as unknown as Command); // past the check: an error nobody thought of
    expect(core.step()).toBe(true);
    for (let i = 0; i < 30; i++) core.step();
    expect(core.world.tick).toBeGreaterThanOrEqual(tick + 29);
    expect(log.filter((l) => l.startsWith('STEP ERROR'))).toHaveLength(1);
  });

  it('AU2-1a: an error in the goals or the new sloops ends the game no more than one in the sea', () => {
    const log: string[] = [];
    const core = new HostCore({ seed: 5, side: 'navy', bots: 4 }, (l) => log.push(l));
    core.join(1, 'ANNA');
    core.step();
    const whole = core.world.goals;
    core.world.goals = new Proxy({}, { get: () => { throw new Error('goals'); } }) as typeof whole;
    const tick = core.world.tick;
    for (let i = 0; i < 10; i++) expect(core.step()).toBe(true);
    core.world.goals = whole;
    for (let i = 0; i < 10; i++) core.step();
    expect(core.world.tick).toBe(tick + 20);
    expect(log.filter((l) => l.startsWith('STEP ERROR'))).toHaveLength(1);
  });

  it('goes up to the host when nothing helps for 3 seconds', () => {
    const core = new HostCore({ seed: 5, side: 'navy', bots: 4 });
    core.join(1, 'ANNA');
    (core.world as unknown as { ships: unknown }).ships = new Proxy([], { get: () => { throw new Error('broken world'); } });
    let steps = 0;
    expect(() => {
      for (; steps < 1000; steps++) {
        try {
          core.step();
        } catch (e) {
          if (steps >= 90) throw e;
        }
      }
    }).toThrow('broken world');
  });
});

describe('AUD-1a: a captain who comes back', () => {
  it('finds the rudder amidships, not where the bot left it', () => {
    const core = new HostCore({ seed: 5, side: 'navy', bots: 4 });
    core.join(1, 'ANNA');
    core.join(2, 'BEN');
    for (let i = 0; i < 30; i++) core.step();
    core.leave(1);
    for (let i = 0; i < 30; i++) core.step();
    const ship = core.world.ships.find((s) => s.id === 1)!;
    ship.rudder = -0.75;
    expect(core.join(3, 'ANNA')).toMatchObject({ ok: true, shipId: 1, reclaimed: true });
    expect(ship.rudder).toBe(0);
    core.step();
    expect(ship.rudder).toBe(0);
  });
});
