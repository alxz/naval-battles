import { describe, expect, it } from 'vitest';
import type { ShipState } from '../sim/types';
import type { Port } from '../sim/port';
import { VIP_LIMIT_MINUTES, chooseGoal, goalLine, noteCarry, noteLost } from '../sim/goals';

const port = (name: string, x: number, owner: string, haven = false): Port => ({ name, x, y: 0, owner, haven }) as unknown as Port;
const PORTS: Port[] = [port('Havana', 0, 'spain'), port('Santiago', 5000, 'spain'), port('San Juan', 9000, 'spain'), port('Pirate Haven', -9000, 'pirates', true), port('Cutlass Cove', 12000, 'pirates', true)];
const ship = (id: number, nation: string, x: number, y = 0): ShipState => ({ id, nation, team: id === 1 ? 0 : 1, x, y, sunk: false }) as unknown as ShipState;
const fleet = [ship(1, 'spain', 100), ship(2, 'england', 300), ship(3, 'pirates', 500)];
const names = (id: number): string => `SHIP ${id}`;

/** A seed with seed mod 6 = 3 and (seed / 6) mod 4 = what: 1 valuables, 2 spy, 3 vip. */
const seedFor = (what: number, extra = 0): number => 3 + 6 * (what + 4 * extra);

describe('LS-5c: carry goals in Solo', () => {
  it('are only drawn when Solo allows them', () => {
    expect(chooseGoal(seedFor(1), fleet, 1, 'navy', PORTS, 0)!.goal.kind).toBe('reachPort');
    expect(chooseGoal(seedFor(1), fleet, 1, 'navy', PORTS, 0, true)!.goal.kind).toBe('carry');
  });
  it('one of each kind, between two different ports of your side', () => {
    const kinds = [1, 2, 3].map((w) => chooseGoal(seedFor(w), fleet, 1, 'navy', PORTS, 0, true)!.goal);
    expect(kinds.map((g) => (g.kind === 'carry' ? g.what : ''))).toEqual(['valuables', 'spy', 'vip']);
    for (const g of kinds) {
      if (g.kind !== 'carry') continue;
      expect(g.fromPort).not.toBe(g.toPort);
      expect(PORTS[g.fromPort]!.owner).toBe('spain');
      expect(PORTS[g.toPort]!.owner).toBe('spain');
    }
  });
  it('only the VIP has a time limit', () => {
    const [v, s, vip] = [1, 2, 3].map((w) => chooseGoal(seedFor(w), fleet, 1, 'navy', PORTS, 0, true)!.goal);
    expect(v).not.toHaveProperty('limitMin');
    expect(s).not.toHaveProperty('limitMin');
    expect((vip as { limitMin?: number }).limitMin).toBeGreaterThanOrEqual(VIP_LIMIT_MINUTES);
  });
  it('a pirate carries between the two havens', () => {
    const g = chooseGoal(seedFor(1), [ship(1, 'pirates', 0), ship(2, 'spain', 400)], 1, 'pirate', PORTS, 0, true)!.goal;
    expect(g.kind).toBe('carry');
    if (g.kind === 'carry') expect(new Set([g.fromName, g.toName])).toEqual(new Set(['Pirate Haven', 'Cutlass Cove']));
  });
  it('loads in the first port, lands in the second', () => {
    const st = chooseGoal(seedFor(1), fleet, 1, 'navy', PORTS, 0, true)!;
    const g = st.goal;
    if (g.kind !== 'carry') throw new Error('no carry goal');
    const at = (i: number): ShipState => ship(1, 'spain', PORTS[i]!.x);
    expect(noteCarry(st, at(g.toPort), 10, PORTS)).toBeNull(); // not loaded yet: the destination alone does nothing
    expect(noteCarry(st, ship(1, 'spain', 2500), 20, PORTS)).toBeNull(); // open sea
    expect(noteCarry(st, at(g.fromPort), 30, PORTS)).toBe('loaded');
    expect(st.loaded).toBe(true);
    expect(noteCarry(st, at(g.fromPort), 31, PORTS)).toBeNull(); // still in the first port
    expect(noteCarry(st, at(g.toPort), 400, PORTS)).toBe('done');
    expect(st.status).toBe('done');
  });
  it('an offender is not loaded or landed', () => {
    const st = chooseGoal(seedFor(2), fleet, 1, 'navy', PORTS, 0, true)!;
    const g = st.goal;
    if (g.kind !== 'carry') throw new Error('no carry goal');
    const bad = { ...ship(1, 'spain', PORTS[g.fromPort]!.x), offender: { port: g.fromPort } } as unknown as ShipState;
    expect(noteCarry(st, bad, 5, PORTS)).toBeNull();
  });
  it('a VIP who waits too long is lost', () => {
    const st = chooseGoal(seedFor(3), fleet, 1, 'navy', PORTS, 0, true)!;
    const g = st.goal;
    if (g.kind !== 'carry') throw new Error('no carry goal');
    expect(noteCarry(st, ship(1, 'spain', PORTS[g.fromPort]!.x), 100, PORTS)).toBe('loaded');
    expect(noteCarry(st, ship(1, 'spain', 2500), 100 + ((g as { limitMin?: number }).limitMin ?? VIP_LIMIT_MINUTES) * 60 + 1, PORTS)).toBe('failed');
    expect(st.status).toBe('failed');
    expect(goalLine(st, names)).toContain('WAITED TOO LONG');
  });
  it('the load goes down with the ship', () => {
    const st = chooseGoal(seedFor(1), fleet, 1, 'navy', PORTS, 0, true)!;
    expect(noteLost(st)).toBe('failed');
    expect(goalLine(st, names)).toContain('WENT DOWN');
  });
  it('the goal line follows the stage', () => {
    const st = chooseGoal(seedFor(2), fleet, 1, 'navy', PORTS, 0, true)!;
    expect(goalLine(st, names)).toContain('MEET THE SPY AT');
    const g = st.goal;
    if (g.kind !== 'carry') throw new Error('no carry goal');
    noteCarry(st, ship(1, 'spain', PORTS[g.fromPort]!.x), 5, PORTS);
    expect(goalLine(st, names)).toContain('THE SPY ABOARD');
  });
});
