import { describe, expect, it } from 'vitest';
import { ASSAULT, assaultRound, attackersAshore, coverOf, defendersLeft, fight, judge, newRoad, splitMen, type AssaultSetting } from './assault';
import type { Assault, AssaultKind, AssaultMeans } from './types';

const even = (): number => 0.5;
const SET: AssaultSetting = { worth: 1, skillA: 0.3, skillD: 0.3, surprise: false, gateOpen: false };

function battle(a: number[], d: number[], kind: AssaultKind = 'stockade', means: AssaultMeans[] = ['axes', 'axes', 'axes']): Assault {
  return {
    kind, phase: 'roads', round: 0, roads: [0, 1, 2].map((i) => newRoad(a[i]!, d[i]!, means[i]!)), square: { a: 0, d: 0 }, coming: [],
    sent: a.reduce((s, n) => s + n, 0), defStart: d.reduce((s, n) => s + n, 0), aSpirit: 90, dSpirit: ASSAULT.kinds[kind].spirit,
    nextD: 'hold', cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: 0, lostD: 0,
  };
}

const exchange = (a: number, d: number, styleA: 'rush' | 'volley' | 'hold', styleD: 'rush' | 'volley' | 'hold', width = 10, defence = 1) =>
  fight({ a, d, width, styleA, styleD, spiritA: 90, spiritD: 80, skillA: 0.3, skillD: 0.3, defence }, even);

describe('VB-1a: the split and one fight', () => {
  it('splitMen keeps every man and gives none to a road with no share', () => {
    expect(splitMen(22, [30, 40, 30])).toEqual([7, 9, 6]);
    expect(splitMen(10, [50, 0, 50])).toEqual([5, 0, 5]);
    expect(splitMen(0, [1, 1, 1])).toEqual([0, 0, 0]);
  });
  it('the better style loses less and hurts more', () => {
    const good = exchange(10, 10, 'rush', 'volley');
    const bad = exchange(10, 10, 'volley', 'rush');
    expect(good.lostD).toBeGreaterThan(bad.lostD);
    expect(good.lostA).toBeLessThan(bad.lostA);
  });
  it('only the width of the road strikes: 30 men do no more than 10 on a road of 10', () => {
    expect(exchange(30, 10, 'hold', 'hold').lostD).toBeLessThan(exchange(10, 10, 'hold', 'hold').lostD * 1.25); // not three times more
    expect(exchange(30, 30, 'hold', 'hold', 16).lostD).toBeGreaterThan(exchange(30, 30, 'hold', 'hold', 8).lostD);
  });
  it('cover: the gate is strongest; fire, powder and grenades take it away', () => {
    expect(coverOf('stockade', 1, 'axes', 1, false)).toBe(ASSAULT.gateBonus);
    expect(coverOf('stockade', 0, 'axes', 1, false)).toBe(ASSAULT.barricadeBonus);
    expect(coverOf('hamlet', 1, 'axes', 1, false)).toBe(ASSAULT.barricadeBonus); // no gate
    expect(coverOf('stockade', 1, 'powder', 1, false)).toBe(1);
    expect(coverOf('stockade', 1, 'fire', 2, false)).toBe(ASSAULT.gateBonus);
    expect(coverOf('stockade', 1, 'fire', 3, false)).toBe(1);
    expect(coverOf('stockade', 0, 'fire', 2, false)).toBe(1);
    expect(coverOf('stockade', 0, 'grenades', 1, false)).toBeLessThan(ASSAULT.barricadeBonus);
    expect(coverOf('stockade', 1, 'axes', 1, true)).toBe(1);
  });
});

describe('VB-1a: a round of the battle', () => {
  it('all three roads are fought at once', () => {
    const s = battle([8, 10, 8], [6, 8, 6]);
    assaultRound(s, SET, { style: 'rush' }, even);
    expect(s.lostD).toBeGreaterThan(0);
    expect(s.lostA).toBeGreaterThan(0);
    expect(s.round).toBe(1);
  });
  it('a broken road takes the fight to the square; other groups come a round later; the defenders lose heart', () => {
    const s = battle([10, 4, 4], [2, 8, 8]);
    s.roads[0]!.dStart = 10; // only 2 of 10 left: broken
    expect(assaultRound(s, SET, { style: 'hold' }, even)).toBe('next');
    expect(s.phase).toBe('square');
    expect(s.square.a).toBeGreaterThan(0);
    expect(s.coming.length).toBe(2);
    expect(s.dSpirit).toBeLessThan(80);
    assaultRound(s, SET, { style: 'hold' }, even);
    expect(s.coming.length).toBe(0);
    expect(s.square.a).toBe(attackersAshore(s)); // everybody has arrived
  });
  it('a road nobody comes down is left: its watch goes where the fight is', () => {
    const s = battle([0, 6, 0], [5, 20, 5]);
    assaultRound(s, SET, { style: 'hold' }, even);
    expect(s.roads[0]!.d).toBe(0);
    expect(s.roads[2]!.d).toBe(0);
    expect(s.roads[1]!.dStart).toBe(30);
  });
  it('a thrown back group goes to help a neighbour, or to the boats', () => {
    for (const help of [true, false]) {
      const s = battle([10, 20, 0], [30, 30, 0]);
      s.roads[0]!.a = 4;
      s.roads[0]!.repelled = true;
      assaultRound(s, SET, { style: 'hold', help: [help, false, false] }, even);
      expect(s.inBoats).toBe(help ? 0 : 4);
      expect(s.roads[1]!.aStart).toBe(help ? 24 : 20);
    }
  });
  it('night without alarm: the defenders strike at half strength in the first round', () => {
    const day = battle([8, 8, 8], [8, 8, 8]);
    const night = battle([8, 8, 8], [8, 8, 8]);
    assaultRound(day, SET, { style: 'hold' }, even);
    assaultRound(night, { ...SET, surprise: true }, { style: 'hold' }, even);
    expect(night.lostA).toBeLessThan(day.lostA);
  });
  it('the village bell calls peasants to the square; a hamlet has no strong house', () => {
    const s = battle([15, 0, 0], [1, 4, 4], 'hamlet');
    s.roads[0]!.dStart = 8;
    assaultRound(s, SET, { style: 'hold' }, even);
    expect(s.phase).toBe('square');
    expect(defendersLeft(s)).toBeGreaterThanOrEqual(ASSAULT.kinds.hamlet.bell[0]);
    s.square.d = 1;
    s.defStart = 20;
    expect(judge(s)).toBe('won');
  });
  it('the square lost, the rest shut themselves in; terms are offered once, a refusal brings the storm', () => {
    const s = battle([20, 0, 0], [0, 0, 0]);
    s.phase = 'square';
    s.square = { a: 20, d: 6 };
    s.defStart = 30;
    s.roads.forEach((r) => (r.a = 0));
    expect(judge(s)).toBe('next');
    expect(s.phase).toBe('citadel');
    const yes = structuredClone(s);
    expect(assaultRound(yes, SET, { style: 'rush', citadel: 'terms' }, () => 0)).toBe('terms');
    expect(yes.lostA).toBe(0);
    const no = structuredClone(s);
    const end = assaultRound(no, SET, { style: 'rush', citadel: 'terms' }, () => 0.99);
    expect(no.offered).toBe(true);
    expect(['won', 'lost']).toContain(end);
    expect(attackersAshore(no)).toBeLessThan(20);
  });
  it('a battle that drags on is lost', () => {
    const s = battle([50, 50, 50], [50, 50, 50]);
    s.round = ASSAULT.kinds.stockade.maxRounds - 1;
    expect(assaultRound(s, SET, { style: 'hold' }, even)).toBe('lost');
  });
});
