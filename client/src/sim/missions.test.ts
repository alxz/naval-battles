// MIS-1: run the blockade, take him alive, relief of a village.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { applyCommand } from './commands';
import { addCaptain } from './captains';
import { acceptContract, contractOf, MISSION_SLOT, offersAt, stepContracts } from './contracts';
import { launchFleet } from './fleet';
import { MISSIONS, missionOffer, raiderFor, relieverOf, sendable, setAgainst, villagesInNeed, wantedAlive, watchFor } from './missions';
import { PORTS } from './port';
import { Simulation } from './simulation';
import type { Contract, ContractKind, ShipState, World } from './types';
import { commanderOf, landProblem } from './villages';
import { createWorld, ENEMY_CLASS_WEIGHTS } from './world';
import { startCareer, neutralTo } from './career';

/** A living sea with a free captain in port 0..; every port rich. */
function sea(seed = 5150): { sim: Simulation; w: World; me: ShipState } {
  const w = createWorld(seed, 26);
  addCaptain(w, 1, 'YOU', true);
  const me = w.ships[0]!;
  const p = PORTS.find((q) => !q.haven)!;
  Object.assign(me, { x: p.x, y: p.y });
  launchFleet(w, { seed, side: 'free', navy: 'england', at: me, weights: ENEMY_CLASS_WEIGHTS });
  startCareer(w, me);
  const sim = new Simulation(w);
  sim.update(0.05);
  for (const m of w.economy?.ports ?? []) m.treasury = 9000;
  return { sim, w, me };
}

/** The first special job of this kind on any board now or in the next days: he sails there and takes it. */
function take(kind: ContractKind): ReturnType<typeof sea> & { c: Contract } {
  for (const seed of [5150, 777, 31, 99, 4242, 11, 12, 13]) {
    const s = sea(seed);
    for (let day = 0; day < 12; day++) {
      s.w.tick = day * 720 * 30 + 5;
      for (let i = 0; i < PORTS.length; i++) {
        if (PORTS[i]!.haven) continue;
        const o = offersAt(s.w, i).find((q) => q.kind === kind);
        if (!o) continue;
        Object.assign(s.me, { x: PORTS[i]!.x, y: PORTS[i]!.y });
        delete s.me.offender;
        if (acceptContract(s.w, s.me, o.index) === null) return { ...s, c: contractOf(s.w, 1)! };
      }
    }
  }
  throw new Error(`no ${kind} found`);
}
const at = (s: ShipState, p: { x: number; y: number }): void => void Object.assign(s, { x: p.x, y: p.y, speed: 0 });

describe('MIS-1: the special jobs of the board', () => {
  it('stand under their own number, for a rich port, and all three kinds turn up', () => {
    const seen = new Set<ContractKind>();
    const { w } = sea();
    for (let draw = 0; draw < 60; draw++) for (let i = 0; i < PORTS.length; i++) {
      const o = missionOffer(w, i, PORTS, draw, (s) => String(s.id));
      if (o) seen.add(o.kind);
    }
    expect([...seen].sort()).toEqual(['alive', 'blockade', 'relief']);
    let some = 0;
    for (let day = 0; day < 10; day++) {
      w.tick = day * 720 * 30;
      for (let i = 0; i < PORTS.length; i++) for (const o of offersAt(w, i)) if (o.index === MISSION_SLOT) {
        some++;
        expect(o.pay).toBeGreaterThan(100);
        expect(o.pay % 10).toBe(0);
      }
    }
    expect(some).toBeGreaterThan(20);
    for (const m of w.economy!.ports) m.treasury = 10;
    for (let i = 0; i < PORTS.length; i++) expect(offersAt(w, i).some((o) => o.index === MISSION_SLOT)).toBe(false);
  });

  it('no ship is sent away from under a captain s eyes, no merchant, nobody with a job', () => {
    const { w, me } = sea();
    const s = w.ships.find((x) => sendable(w, x))!;
    at(me, { x: s.x + 200, y: s.y });
    expect(sendable(w, s)).toBe(false);
    for (const x of [...PORTS.flatMap((p) => watchFor(w, p)), ...PORTS.flatMap((p) => wantedAlive(w, p))]) expect(['fluyt', 'caravel']).not.toContain(x.shipClass);
    for (const p of PORTS) for (const v of villagesInNeed(w, p)) expect(raiderFor(w, v)?.nation === 'pirates').toBe(v.owner !== 'pirates');
  });

  it('blockade: two warships lie off the port and are against him alone; in the safe water it is won, and they go home', () => {
    const { sim, w, me, c } = take('blockade');
    const port = PORTS[c.toPort]!;
    expect(c.guards).toHaveLength(2);
    for (const id of c.guards!) {
      const g = w.ships.find((s) => s.id === id)!;
      expect(Math.hypot(g.x - port.x, g.y - port.y)).toBeLessThanOrEqual(MISSIONS.blockade.ringMaxM + 100);
      expect(setAgainst(w, id, 1)).toBe(true);
      expect(neutralTo(w, me, g)).toBe(false);
    }
    const guards = [...c.guards!];
    // They stay on their beat for ten minutes with nobody to chase.
    at(me, { x: PORTS[c.fromPort]!.x, y: PORTS[c.fromPort]!.y });
    c.deadlineTick = w.tick + 1e7;
    for (let i = 0; i < 30 * 240; i++) sim.update(1 / 30);
    let near = 0;
    for (const id of c.guards!) {
      const g = w.ships.find((s) => s.id === id)!;
      if (Math.hypot(g.x - port.x, g.y - port.y) < 1500) near++;
    }
    expect(near + (2 - c.guards!.length)).toBeGreaterThanOrEqual(1);
    const gold = me.gold!;
    at(me, port);
    delete me.offender;
    w.events = [];
    stepContracts(w);
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'contractDone', kind: 'blockade' }));
    expect(me.gold).toBe(gold + c.pay);
    stepContracts(w);
    for (const id of guards) expect(w.bots.find((b) => b.shipId === id)?.beat).toBeUndefined();
  }, 300000);

  it('alive: taken by him it is done; sunk, or taken by another, it is lost', () => {
    const cap = { type: 'captured' as const, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 0, cargoT: 0, joined: 0 };
    const a = take('alive');
    a.w.events = [{ ...cap, shipId: a.c.targetId!, byShipId: 1 }];
    stepContracts(a.w);
    expect(a.w.events).toContainEqual(expect.objectContaining({ type: 'contractDone', kind: 'alive' }));
    const b = take('alive');
    b.w.ships.find((s) => s.id === b.c.targetId)!.sunk = true;
    b.w.events = [{ type: 'sunk', shipId: b.c.targetId!, byShipId: 1, x: 0, y: 0 }];
    stepContracts(b.w);
    expect(b.w.events).toContainEqual(expect.objectContaining({ type: 'contractFailed', reason: 'gone' }));
    const d = take('alive');
    d.w.events = [{ ...cap, shipId: d.c.targetId!, byShipId: 9 }];
    stepContracts(d.w);
    expect(d.w.events).toContainEqual(expect.objectContaining({ type: 'contractFailed' }));
  });

  it('relief: the elder gives him the command; the raider waits for the hour, then storms; nobody there = no pay', () => {
    const { sim, w, me, c } = take('relief');
    const v = w.villages!.find((x) => x.id === c.toVillage)!;
    const raider = w.ships.find((s) => s.id === c.guards![0])!;
    expect(relieverOf(w, v)).toBe(1);
    expect(commanderOf(w, v)?.id).toBe(1);
    at(me, { x: v.pierX, y: v.pierY });
    expect(landProblem(w, me, v)).toContain('wait for the raider');
    expect(Math.hypot(raider.x - v.pierX, raider.y - v.pierY)).toBeLessThan(MISSIONS.relief.ringMaxM + 100);
    expect(c.raidTick! - w.tick).toBeGreaterThan(6 * 60 * 30);
    // He stays away: the hour comes, the raider goes in.
    at(me, PORTS[c.fromPort]!);
    c.raidTick = w.tick + 60;
    const kinds = new Set<string>();
    let end = '';
    for (let i = 0; i < 30 * 700 && !end; i++) {
      sim.update(1 / 30);
      for (const e of sim.takeEvents()) {
        kinds.add(e.type);
        if (e.type === 'contractFailed' || e.type === 'contractDone') end = e.type === 'contractFailed' ? e.reason : 'done';
      }
    }
    expect(kinds.has('reliefHour')).toBe(true);
    expect(['fallen', 'held']).toContain(end);
  }, 300000);

  it('relief: the raider beaten by him is the pay; the village fallen is the loss', () => {
    const a = take('relief');
    a.w.events = [{ type: 'sunk', shipId: a.c.guards![0]!, byShipId: 1, x: 0, y: 0 }];
    a.w.ships.find((s) => s.id === a.c.guards![0])!.sunk = true;
    stepContracts(a.w);
    expect(a.w.events).toContainEqual(expect.objectContaining({ type: 'contractDone', kind: 'relief' }));
    const b = take('relief');
    b.w.villages!.find((x) => x.id === b.c.toVillage)!.owner = 'pirates';
    b.w.events = [];
    stepContracts(b.w);
    expect(b.w.events).toContainEqual(expect.objectContaining({ type: 'contractFailed', reason: 'fallen' }));
  });

  it('a second captain with the same job meets the same ships', () => {
    const { w, c } = take('blockade');
    const s2 = w.ships.find((s) => s.id === 2)!;
    addCaptain(w, 2, 'TWO', true);
    at(s2, PORTS[c.fromPort]!);
    delete s2.offender;
    const before = c.guards!.slice();
    applyCommand(w, { type: 'acceptContract', shipId: 2, offer: MISSION_SLOT });
    const c2 = contractOf(w, 2);
    if (c2?.kind === 'blockade' && c2.toPort === c.toPort) expect(c2.guards).toEqual(before);
  });
});
