// AI-1: one brain for the bots, the bosun and the elder: honest, repeatable, and with a nature.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { ASSAULT } from './assault';
import { cryTruth, deedGain, forecast, imagineGuard, orderRound, packsOf, pickStyle, planGuard, planStorm, waysOf, type Belief } from './assaultBrain';
import { counterStyle } from './boarding2';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import type { Nature, World } from './types';
import { beliefOf, worthSeen } from './villageBelief';
import { natureOf } from './villageBots';
import { VILLAGES, landingOf } from './villages';
import { createWorld } from './world';

const sum = (a: readonly number[]): number => a.reduce((n, x) => n + x, 0);
const base: Belief = {
  kind: 'stockade', sides: ['open', 'open', 'bush'], men: 20, error: 0.25, seen: [6, 8, null], worth: worthSeen('stockade', 'pirates'), skillA: 4, skillD: VILLAGES.defenderSkill,
  surprise: false, gateOpen: false, stealth: { night: false, fog: 0, alarm: false }, guns: 0, items: 3, can: 60, spirit: 90, cry: null, fireAt: -1, smoke: null,
};

function ashore(name: string, owner: string, men: number, crew = 80): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', true);
  const v = w.villages!.find((x) => x.name === name)!;
  Object.assign(v, { owner, men, room: 90, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(w.ships[0]!, { nation: 'france', shipClass: 'brigantine', crew, gold: 1000, x: v.pierX, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}

describe('AI-1: the battles in the head', () => {
  it('imagines the hidden men, keeps those in sight, nobody under a cliff', () => {
    const rng = { rngState: 5 };
    const thirds = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const g = imagineGuard(base, rng);
      expect(g[0]).toBe(6);
      expect(g[1]).toBe(8);
      thirds.add(g[2]!);
    }
    expect(thirds.size).toBeGreaterThan(4);
    for (let i = 0; i < 20; i++) expect(imagineGuard({ ...base, sides: ['rock', 'open', 'bush'], seen: [0, null, null] }, rng)[0]).toBe(0);
    expect(imagineGuard({ ...base, error: 0, seen: [5, 10, 5] }, rng)).toEqual([5, 10, 5]);
  });

  it('the same seed gives the same forecast; more men win more; an open gate helps', () => {
    const plan = (n: number) => ({ men: [0, n, 0], means: ['axes', 'axes', 'axes'] as const as never });
    expect(forecast(base, plan(30), 40, 9)).toEqual(forecast(base, plan(30), 40, 9));
    const few = forecast(base, plan(16), 200, 9);
    const many = forecast(base, plan(44), 200, 9);
    expect(many.win).toBeGreaterThan(few.win + 0.2);
    expect(many.loss).toBeLessThan(few.loss);
    expect(forecast({ ...base, gateOpen: true }, plan(26), 300, 9).win).toBeGreaterThan(forecast(base, plan(26), 300, 9).win);
  });

  it('knows the ways of the land and what may be carried there', () => {
    expect(waysOf(base, 8)).toEqual([{ men: [0, 8, 0], means: ['axes', 'axes', 'axes'], why: 'small' }]);
    for (const w of waysOf({ ...base, sides: ['rock', 'open', 'forest'] }, 40)) {
      expect(sum(w.men)).toBe(40);
      expect(w.men[0]).toBe(0);
      expect(w.men[2]! > 0).toBe(w.why === 'path');
    }
    expect(waysOf({ ...base, seen: [2, 9, 9] }, 40).find((w) => w.why === 'weak')!.men[0]).toBeGreaterThan(25);
    expect(waysOf(base, 40).some((w) => w.why === 'weak')).toBe(false); // the right is hidden
    expect(packsOf({ ...base, items: 0 }, [10, 10, 10])).toEqual([['axes', 'axes', 'axes']]);
    for (const x of packsOf({ ...base, items: 2 }, [10, 10, 10])) expect(x.filter((m) => m !== 'axes').length).toBeLessThanOrEqual(2);
    expect(packsOf({ ...base, kind: 'hamlet' }, [10, 10, 10]).flat()).not.toContain('powder');
    for (const x of packsOf({ ...base, sides: ['open', 'open', 'forest'] }, [10, 10, 5])) expect(x[2]).toBe('axes');
  });

  it('the plan fits the men and things there are, and shows what it weighed', () => {
    for (const nature of ['brave', 'cunning', 'careful', 'steady'] as Nature[]) {
      const p = planStorm(base, nature, 77);
      expect(p).toEqual(planStorm(base, nature, 77));
      expect(sum(p.men)).toBeLessThanOrEqual(base.can);
      expect(p.plans.length).toBeGreaterThan(1);
      expect(p.plans.length).toBeLessThanOrEqual(ASSAULT.brain.best);
      expect(p.means.filter((m) => m !== 'axes').length).toBeLessThanOrEqual(base.items);
    }
    expect(sum(planStorm({ ...base, men: 5, seen: [1, 2, null] }, 'steady', 3, { floor: 20 }).men)).toBeGreaterThanOrEqual(20);
    expect(planStorm({ ...base, can: 5 }, 'careful', 3).win).toBeLessThan(ASSAULT.brain.natures.careful.dare);
  });

  it('answers a shout by how true it is likely to be', () => {
    let n = 0;
    const rng = { v: 1 };
    const roll = (): number => ((rng.v = (rng.v * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) if (pickStyle('hamlet', 'volley', false, 'steady', roll).style === counterStyle('volley')) n++;
    expect(n).toBeGreaterThan(280);
    expect(cryTruth('hamlet', true)).toBeCloseTo(cryTruth('hamlet', false) - ASSAULT.lieShift);
    const styles = (nature: Nature): number => Array.from({ length: 400 }, () => pickStyle('hamlet', null, false, nature, roll).style).filter((s) => s === 'rush').length;
    expect(styles('brave')).toBeGreaterThan(styles('careful') + 100);
  });

  it('a lost battle: the careful one goes back before the brave one', () => {
    let brave = 0;
    let careful = 0;
    for (let seed = 1; seed < 25; seed++) {
      const w = ashore('Great Inagua south', 'spain', 26);
      applyCommand(w, { type: 'villageAttack', shipId: 1, men: [6, 10, 6], means: ['axes', 'axes', 'axes'] });
      const b = beliefOf(w, w.ships[0]!)!;
      if (orderRound(b, 'brave', seed * 999).do === 'back') brave++;
      if (orderRound(b, 'careful', seed * 999).do === 'back') careful++;
    }
    expect(careful).toBeGreaterThanOrEqual(brave);
    expect(careful).toBeGreaterThan(12);
  });

  it('a gate opened from inside is worth gold only where there is something to gain', () => {
    const plan = { men: [0, 26, 0], means: ['axes', 'axes', 'axes'] as never, why: 'gate' as const };
    expect(deedGain(base, plan, 1, 'cunning', 4)).toBeGreaterThan(0);
    expect(deedGain({ ...base, men: 2, seen: [0, 2, null] }, plan, 0.5, 'cunning', 4)).toBeLessThan(0);
  });

  it('the elder puts the guard where they come, water against fire, and keeps what the captain ordered', () => {
    const b: Belief = { ...base, sides: ['open', 'open', 'open'], error: 0, seen: [null, null, null] };
    const axes = ['axes', 'axes', 'axes'] as const;
    // Where the most come there never stands the smallest guard; and his choice holds at least as well as any single one.
    const smallest = (g: readonly number[], road: number): boolean => g[road]! <= Math.min(...g) && g.some((n) => n > g[road]!);
    for (const [road, men] of [[0, [22, 2, 2]], [1, [2, 22, 2]], [2, [2, 2, 22]]] as const) {
      const best = planGuard(b, men, axes, undefined, 5);
      expect(smallest(best.shares, road), `${road}`).toBe(false);
      for (const w of Object.values(ASSAULT.watches)) expect(best.win).toBeGreaterThanOrEqual(planGuard(b, men, axes, best.arms, 5, w).win - 0.15);
    }
    expect(planGuard(b, [10, 10, 10], axes, 'muskets', 5, [1, 2, 1])).toMatchObject({ shares: [1, 2, 1], arms: 'muskets' });
  });
});

describe('AI-1: no computer peeps', () => {
  it('the belief is the same whatever the defenders keep secret', () => {
    const w = ashore('Cuba north west', 'pirates', 20); // bushes all round
    const v = w.villages!.find((x) => x.name === 'Cuba north west')!;
    const l = landingOf(w, 1)!;
    const before = beliefOf(w, w.ships[0]!)!;
    expect(before.seen).toEqual([null, null, null]);
    v.watch = 'left';
    v.arms = 'pikes';
    v.men = 33; // the guess of the garrison stays
    expect(beliefOf(w, w.ships[0]!)).toEqual(before);
    v.men = 20;
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [10, 10, 10], means: ['axes', 'axes', 'axes'] });
    const s = l.assault!;
    const fight = beliefOf(w, w.ships[0]!)!;
    expect(fight.fight!.roads.every((r) => r.d === 0)).toBe(true);
    s.nextD = s.nextD === 'rush' ? 'hold' : 'rush';
    s.arms = 'water';
    s.roads[0]!.d += 5;
    expect(beliefOf(w, w.ships[0]!)).toEqual(fight);
    expect(JSON.stringify(fight)).not.toContain('nextD');
  });

  it('thinking changes nothing in the world', () => {
    const w = ashore('Samana', 'spain', 20);
    const before = JSON.stringify(w);
    const b = beliefOf(w, w.ships[0]!)!;
    planStorm(b, 'brave', 1);
    expect(JSON.stringify(w)).toBe(before);
  });

  it('what it foresees is what happens: storms it calls good are mostly won', () => {
    const won: number[] = [];
    for (let i = 0; i < 80; i++) {
      const w = ashore(['Saona north', 'Monte Cristi', 'Puerto Plata', 'Caicos south'][i % 4]!, ['locals', 'pirates'][i % 2]!, 20);
      w.rngState = i * 7919;
      const v = w.villages!.find((x) => x.id === landingOf(w, 1)!.villageId)!;
      const p = planStorm(beliefOf(w, w.ships[0]!)!, 'steady', i + 1);
      if (p.win < 0.85) continue;
      applyCommand(w, { type: 'villageAttack', shipId: 1, men: p.men, means: p.means });
      for (let k = 0; k < 12 && landingOf(w, 1)?.assault; k++) {
        const o = orderRound(beliefOf(w, w.ships[0]!)!, 'steady', i * 31 + k);
        applyCommand(w, o.do === 'back' ? { type: 'villageWithdraw', shipId: 1 } : { type: 'villageRound', shipId: 1, style: o.style, help: [true, true, true], ...(o.citadel ? { citadel: o.citadel } : {}) });
      }
      won.push(v.owner === 'france' ? 1 : 0);
    }
    expect(won.length).toBeGreaterThan(40);
    expect(sum(won) / won.length).toBeGreaterThan(0.8);
  });

  it('a boarder is brave, a careful captain careful, a gunner cunning, the others have a nature too', () => {
    const of = (character?: 'boarder' | 'careful' | 'gunner', shipId = 5): Nature => natureOf({ shipId, personality: { character } as never });
    expect([of('boarder'), of('careful'), of('gunner')]).toEqual(['brave', 'careful', 'cunning']);
    expect(new Set(Array.from({ length: 40 }, (_, i) => of(undefined, i)))).toEqual(new Set(['brave', 'cunning', 'careful']));
  });
});

describe('VB-2c: the brain and the new tricks', () => {
  const b: Belief = { kind: 'stockade', sides: ['open', 'open', 'open'], men: 24, error: 0.2, seen: [null, null, null], worth: 1.15, skillA: 4, skillD: 0.3, surprise: true, gateOpen: false, stealth: { night: true, fog: 0, alarm: false }, guns: 0, items: 0, can: 45, spirit: 90, cry: null, fireAt: -1, smoke: null };
  const share = (x: Belief, what: 'torches' | 'burn'): number => Array.from({ length: 30 }, (_, i) => (planStorm(x, 'steady', i * 77 + 5)[what] ? 1 : 0) as number).reduce((n, k) => n + k, 0) / 30;
  it('asleep: mostly no lights; alarmed: mostly torches', () => {
    expect(share(b, 'torches')).toBeLessThan(0.35);
    expect(share({ ...b, surprise: false, stealth: { ...b.stealth, alarm: true } }, 'torches')).toBeGreaterThan(0.65);
  });
  it('burns a field only when short of men and the smoke goes the right way: the bread is worth something too', () => {
    const day: Belief = { ...b, can: 26, surprise: false, stealth: { night: false, fog: 0, alarm: false } };
    expect(share({ ...day, smoke: 'village' }, 'burn')).toBeGreaterThan(0.5);
    expect(share({ ...day, smoke: 'beach' }, 'burn')).toBeLessThan(0.1);
    expect(share({ ...day, can: 40, smoke: 'village' }, 'burn')).toBeLessThan(0.1);
  });
});
