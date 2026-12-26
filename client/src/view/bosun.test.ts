// VB-2a: the quick storm: what the bosun plans, when he turns back, and how well he does.
import { describe, expect, it } from 'vitest';
import { addCaptain } from '../sim/captains';
import { applyCommand } from '../sim/commands';
import { crewOf } from '../sim/condition';
import type { World } from '../sim/types';
import { landingOf } from '../sim/villages';
import { createWorld } from '../sim/world';
import { assaultLayout, assaultView } from './assaultView';
import { bosunOdds, bosunOrder, bosunParty, bosunPlan, bosunSays } from './bosun';

const sum = (a: readonly number[]): number => a.reduce((n, x) => n + x, 0);

function ashore(seed: number, owner: string, men: number, crew: number): World {
  const w = createWorld(seed, 0);
  addCaptain(w, 1, 'TEST', true);
  const me = w.ships[0]!;
  Object.assign(me, { nation: 'france', shipClass: 'brigantine', crew, gold: 1000 });
  const v = w.villages![seed % w.villages!.length]!;
  Object.assign(v, { owner, men, room: 90, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(me, { x: v.pierX + 30, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}

/** The whole quick storm by the captain's own commands. */
function storm(w: World): { won: boolean; back: boolean; rounds: number } {
  const villages = w.villages!.map((v) => v.owner);
  const p = bosunPlan(assaultView(w, 1)!);
  applyCommand(w, { type: 'villageAttack', shipId: 1, men: p.men, means: p.means });
  let rounds = 0;
  for (; rounds < 15 && landingOf(w, 1)?.assault; rounds++) {
    const o = bosunOrder(assaultView(w, 1)!);
    if (o.do === 'back') {
      applyCommand(w, { type: 'villageWithdraw', shipId: 1 });
      return { won: false, back: true, rounds };
    }
    applyCommand(w, { type: 'villageRound', shipId: 1, style: o.style, help: [true, true, true], ...(o.citadel ? { citadel: o.citadel } : {}) });
  }
  return { won: w.villages!.some((v, i) => v.owner === 'france' && villages[i] !== 'france'), back: false, rounds };
}

describe('VB-2a: the bosun', () => {
  it('takes as many men as he needs, never more than may land; a small party goes by the gate', () => {
    const v = assaultView(ashore(8, 'pirates', 20, 90), 1)!;
    expect(sum(bosunPlan(v).men)).toBe(bosunParty(v));
    expect(bosunParty(v)).toBeGreaterThan(v.them * 0.9);
    expect(bosunParty(v)).toBeLessThanOrEqual(v.canLand);
    const few = assaultView(ashore(8, 'locals', 3, 90), 1)!;
    expect(bosunPlan({ belief: { ...few.belief, can: 7 } }).men).toEqual([0, 7, 0].map((n) => (n > 0 ? bosunParty({ belief: { ...few.belief, can: 7 } }) : 0)));
    expect(bosunSays({ belief: { ...few.belief, can: 7 } })).toBe('BOSUN: ALL BY THE GATE');
  });

  it('the same sight gives the same answer', () => {
    const v = assaultView(ashore(9, 'pirates', 20, 90), 1)!;
    const plan = bosunPlan(v);
    bosunPlan(assaultView(ashore(10, 'spain', 30, 60), 1)!);
    expect(bosunPlan(v)).toEqual(plan);
  });

  it('calls the boats back when it is lost; at the strong house offers terms first', () => {
    const w = ashore(8, 'spain', 25, 90);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [10, 15, 10], means: ['axes', 'axes', 'axes'] });
    const { belief } = assaultView(w, 1)!;
    const at = (a: number, men: number, offered: boolean): Parameters<typeof bosunOrder>[0] => ({ belief: { ...belief, men, fight: { ...belief.fight!, phase: 'citadel', offered, square: { a, d: 0 }, roads: belief.fight!.roads.map((r) => ({ ...r, a: 0 })) } } });
    expect(bosunOrder(at(20, 5, false))).toMatchObject({ do: 'round', citadel: 'terms' });
    expect(bosunOrder(at(20, 5, true))).toMatchObject({ do: 'round', citadel: 'storm' });
    expect(bosunOrder(at(3, 25, true)).do).toBe('back');
  });

  it('tells the odds honestly: GOOD wins nearly always, BAD mostly not', () => {
    const won: Record<string, number[]> = { GOOD: [], EVEN: [], BAD: [] };
    for (const [owner, men, crew] of [['locals', 12, 60], ['pirates', 20, 80], ['spain', 28, 90], ['spain', 30, 45], ['pirates', 24, 25]] as const)
      for (let i = 0; i < 40; i++) {
        const w = ashore(1000 + i * 7, owner, men, crew);
        const view = assaultView(w, 1);
        if (!view) continue;
        won[bosunOdds(view)]!.push(storm(w).won ? 1 : 0);
      }
    const share = (k: string): number => sum(won[k]!) / Math.max(1, won[k]!.length);
    expect(won['GOOD']!.length).toBeGreaterThan(50);
    expect(share('GOOD')).toBeGreaterThan(0.85);
    expect(won['BAD']!.length).toBeGreaterThan(30);
    expect(share('BAD')).toBeLessThan(0.5);
  });

  it('a storm always ends, and no man is lost from the count', () => {
    for (let i = 0; i < 20; i++) {
      const w = ashore(50 + i, 'spain', 25, 60);
      expect(storm(w).rounds).toBeLessThan(15);
      expect(landingOf(w, 1)?.assault).toBeUndefined();
      expect(crewOf(w.ships[0]!)).toBeGreaterThan(0);
    }
  });

  it('his buttons stand clear of the others on every screen', () => {
    for (const [w, h] of [[640, 360], [520, 240], [590, 410], [450, 226]] as const) {
      const l = assaultLayout(w, h);
      const apart = (a: { x: number; y: number; w: number; h: number }, b: typeof a): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      for (const r of [l.leave, ...l.helps]) expect(apart(l.bosun, r), `${w}`).toBe(true);
      for (const r of [l.leave, l.cry, l.panel]) expect(apart(l.quick, r), `${w}`).toBe(true);
      expect(l.bosun.x + l.bosun.w).toBeLessThanOrEqual(w);
      expect(l.bosun.w).toBeGreaterThanOrEqual(40);
    }
  });
});
