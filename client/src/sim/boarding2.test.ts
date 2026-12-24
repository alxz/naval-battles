// M4e-2 (D102): the formulas of the boarding waves.
import { describe, expect, it } from 'vitest';
import { committedMax, counterStyle, cutChance, fitAttack, fitDefence, itemsUsed, linePower, resolveWave, ropeRange, scoutBand, snipeChance, styleBeats, styleFactor } from './boarding2';
import { WAVE } from './data';
import type { AttackPlan, DefencePlan } from './types';
import type { WaveInput } from './boarding2';

const A: AttackPlan = { ropes: 4, boarders: 24, snipers: 0, holders: 0, style: 'volley', grape: false, grenades: false, armour: false, rum: false };
const D: DefencePlan = { line1: 20, line2: 0, snipers: 0, cutters: 0, style: 'volley', nets: false, grenades: false, armour: false, rum: false };

function input(over: Partial<WaveInput> = {}): WaveInput {
  return { ropes: 4, a: A, d: D, aSkill: 0, dSkill: 0, aVeteran: 0, dVeteran: 0, aMorale: 0.75, dMorale: 0.75, dReserve: 0, ...over };
}

const mid = (): number => 0.5;

describe('M4e-2 styles', () => {
  it('RUSH beats VOLLEY, VOLLEY beats HOLD, HOLD beats RUSH; nothing beats itself', () => {
    expect(styleBeats('rush', 'volley')).toBe(true);
    expect(styleBeats('volley', 'hold')).toBe(true);
    expect(styleBeats('hold', 'rush')).toBe(true);
    expect(styleBeats('volley', 'rush')).toBe(false);
    expect(styleBeats('rush', 'rush')).toBe(false);
  });
  it('the counter of a style beats it; the factors are x1.25, x0.8 and 1', () => {
    for (const s of ['rush', 'volley', 'hold'] as const) expect(styleBeats(counterStyle(s), s)).toBe(true);
    expect(styleFactor('rush', 'volley')).toBe(WAVE.styleWin);
    expect(styleFactor('volley', 'rush')).toBe(WAVE.styleLose);
    expect(styleFactor('hold', 'hold')).toBe(1);
  });
});

describe('M4e-2 numbers', () => {
  it('a sniper hits snipeBase + snipeVet x veterancy (0.25 .. 0.53), at most snipeMax; rum x0.8', () => {
    expect(snipeChance(0, false)).toBeCloseTo(0.25);
    expect(snipeChance(1, false)).toBeCloseTo(0.53);
    expect(snipeChance(5, false)).toBeCloseTo(0.53);
    expect(snipeChance(0, true)).toBeCloseTo(0.25 * WAVE.rumAim);
  });
  it('a rope is cut with chance 0 / cutLow / cutHigh for 0 / 1 / 2 cutters, x holderFactor with a holder on every rope', () => {
    expect(cutChance(0, 0)).toBe(0);
    expect(cutChance(1, 0)).toBeCloseTo(WAVE.cutLow);
    expect(cutChance(2, 0)).toBeCloseTo(WAVE.cutHigh);
    expect(cutChance(3, 0)).toBeCloseTo(WAVE.cutHigh);
    expect(cutChance(1, 1)).toBeCloseTo(WAVE.cutLow * WAVE.holderFactor);
    expect(cutChance(1, 0.5)).toBeCloseTo(WAVE.cutLow * (1 + WAVE.holderFactor) / 2);
  });
  it('the line power: men x skill x morale x items x style', () => {
    expect(linePower(10, 0, 1, 1, 1)).toBeCloseTo(10);
    expect(linePower(10, 0, 0, 1, 1)).toBeCloseTo(10 * WAVE.moraleFloor);
    expect(linePower(10, 5, 1, 1.2, 1.25)).toBeCloseTo(10 * (1 + 5 * 0.04) * 1.2 * 1.25);
  });
  it('men committed: the reserve share stays aboard; ropes 2..min(maxRopes, stock, boarders / boardersPerRope rounded up)', () => {
    expect(committedMax(60)).toBe(Math.floor(60 * (1 - WAVE.reserveShare)));
    expect(ropeRange(40, 20)).toEqual({ min: 2, max: Math.ceil(40 / WAVE.boardersPerRope) });
    expect(ropeRange(100, 40)).toEqual({ min: 2, max: WAVE.maxRopes });
    expect(ropeRange(100, 3)).toEqual({ min: 2, max: 3 });
    expect(ropeRange(5, 12)).toEqual({ min: 2, max: 2 });
    expect(ropeRange(0, 12)).toEqual({ min: 0, max: 0 });
  });
  it('a scouted number is a band around the real one, 25-50% wide each way', () => {
    expect(scoutBand(40, 0)).toEqual({ lo: 30, hi: 50 });
    expect(scoutBand(40, 1)).toEqual({ lo: 20, hi: 60 });
    expect(scoutBand(0, 0.5)).toEqual({ lo: 0, hi: 0 });
  });
});

describe('M4e-2 fitting a plan to what is aboard', () => {
  it('an attack plan: men within the committed share, holders at most one per rope, ropes in range, items within stock', () => {
    const big: AttackPlan = { ropes: 99, boarders: 500, snipers: 500, holders: 500, style: 'rush', grape: true, grenades: true, armour: true, rum: true };
    const p = fitAttack(big, 60, 12, 2, 0, false);
    expect(p.boarders + p.snipers + p.holders).toBeLessThanOrEqual(committedMax(60));
    expect(p.holders).toBeLessThanOrEqual(p.ropes);
    expect(p.ropes).toBeLessThanOrEqual(WAVE.maxRopes);
    expect(itemsUsed(p)).toBe(2);
  });
  it('after the first wave the ropes are the ones still holding', () => {
    const p = fitAttack({ ...A, ropes: 9 }, 60, 12, 4, 3, true);
    expect(p.ropes).toBe(3);
  });
  it('a defence plan: lines take what the crew has, in order; items within stock', () => {
    const p = fitDefence({ ...D, line1: 30, line2: 30, snipers: 30, cutters: 30, nets: true, armour: true }, 40, 1);
    expect(p.line1 + p.line2 + p.snipers + p.cutters).toBe(40);
    expect(p.line1).toBe(30);
    expect(itemsUsed(p)).toBe(1);
  });
});

describe('M4e-2 a wave', () => {
  it('equal lines on equal terms: both lose men, the line that has fewer men gives way', () => {
    const r = resolveWave(input({ a: { ...A, boarders: 24 }, d: { ...D, line1: 12 } }), mid);
    expect(r.lostA).toBeGreaterThan(0);
    expect(r.lostD).toBeGreaterThan(r.lostA);
    expect(r.crossed).toBe(24);
  });
  it('the ropes carry menPerRope men each: fewer ropes, fewer cross', () => {
    const r = resolveWave(input({ ropes: 2, a: { ...A, ropes: 2 } }), mid);
    expect(r.crossed).toBe(2 * WAVE.menPerRope);
  });
  it('no ropes left: nobody crosses and the ships part', () => {
    const r = resolveWave(input({ ropes: 0 }), mid);
    expect(r.crossed).toBe(0);
    expect(r.ropesLeft).toBe(0);
    expect(r.lostA).toBe(0);
  });
  it('cutters cut ropes; holders make it harder', () => {
    const cut = resolveWave(input({ d: { ...D, cutters: 8 } }), () => 0.5);
    expect(cut.ropesCut).toBeGreaterThan(0);
    const held = resolveWave(input({ a: { ...A, holders: 4 }, d: { ...D, cutters: 8 } }), () => 0.5);
    expect(held.ropesCut).toBeLessThanOrEqual(cut.ropesCut);
  });
  it('attacking snipers kill cutters first; defending snipers kill holders first', () => {
    const r = resolveWave(input({ a: { ...A, snipers: 10, holders: 2 }, d: { ...D, cutters: 2, snipers: 10 }, aVeteran: 1, dVeteran: 1 }), mid);
    expect(r.lostA).toBeGreaterThan(0);
    expect(r.lostD).toBeGreaterThan(0);
  });
  it('the style that beats the other fights harder: the same men lose fewer and kill more', () => {
    const win = resolveWave(input({ a: { ...A, style: 'rush' }, d: { ...D, style: 'volley' } }), mid);
    const lose = resolveWave(input({ a: { ...A, style: 'volley' }, d: { ...D, style: 'rush' } }), mid);
    expect(win.lostD - win.lostA).toBeGreaterThan(lose.lostD - lose.lostA);
    expect(win.styleWinner).toBe('attacker');
    expect(lose.styleWinner).toBe('defender');
  });
  it('grape thins line 1 before the clash; nets, armour and grenades change the result', () => {
    const plain = resolveWave(input(), mid);
    expect(resolveWave(input({ a: { ...A, grape: true } }), mid).lostD).toBeGreaterThan(plain.lostD);
    expect(resolveWave(input({ d: { ...D, nets: true } }), mid).lostD).toBeLessThan(plain.lostD);
    expect(resolveWave(input({ a: { ...A, armour: true } }), mid).lostA).toBeLessThan(plain.lostA);
    expect(resolveWave(input({ a: { ...A, grenades: true } }), mid).lostD).toBeGreaterThan(plain.lostD);
  });
  it('a broken line 1 lets the boarders onto the decks; a strong line 2 and reserve hold them', () => {
    const open = resolveWave(input({ a: { ...A, boarders: 40, ropes: 8 }, ropes: 8, d: { ...D, line1: 6 } }), mid);
    expect(open.broke).toBe(true);
    expect(open.decks).toBe(true);
    expect(open.deckMen).toBe(0);
    const held = resolveWave(input({ a: { ...A, boarders: 24 }, d: { ...D, line1: 6, line2: 40 }, dReserve: 20 }), mid);
    expect(held.broke).toBe(true);
    expect(held.decks).toBe(false);
  });
  it('morale: the side with the smaller loss gains, the other loses; an officer shot costs more', () => {
    const r = resolveWave(input({ a: { ...A, boarders: 24 }, d: { ...D, line1: 8 } }), mid);
    expect(r.aMorale).toBeGreaterThan(0.75);
    expect(r.dMorale).toBeLessThan(0.75);
    const officer = resolveWave(input({ a: { ...A, snipers: 6 }, d: { ...D, snipers: 20 }, dVeteran: 1 }), () => 0);
    expect(officer.officerA).toBe(true);
    expect(officer.aMorale).toBeLessThan(0.75);
  });
  it('the same numbers and the same rolls give the same wave', () => {
    let n = 0.1;
    const seq = (): number => (n = (n * 7.3 + 0.17) % 1);
    n = 0.1;
    const x = resolveWave(input({ d: { ...D, cutters: 4, snipers: 4 } }), seq);
    n = 0.1;
    const y = resolveWave(input({ d: { ...D, cutters: 4, snipers: 4 } }), seq);
    expect(x).toEqual(y);
  });
});

import { birthVeterancy, gainVeterancy, linePower as linePowerVet } from './boarding2';
describe('M4e-5c veterancy', () => {
  it('a won boarding adds vetWin, never above 1, in hundredths', () => {
    const ship: { veterancy?: number } = {};
    expect(gainVeterancy(ship)).toBe(WAVE.vetWin);
    ship.veterancy = 0.99;
    expect(gainVeterancy(ship)).toBe(1);
  });
  it('a bot is born with veterancy by its gunnery: the best gunners up to vetBotMax, traders less', () => {
    expect(birthVeterancy(1, 1, 8, false)).toBe(0);
    expect(birthVeterancy(8, 1, 8, false)).toBe(WAVE.vetBotMax);
    expect(birthVeterancy(8, 1, 8, true)).toBe(WAVE.vetTraderMax);
  });
  it('veterans fight harder: line power x (1 + vetPower x veterancy)', () => {
    const raw = linePowerVet(20, 4, 0.75, 1, 1);
    expect(linePowerVet(20, 4, 0.75, 1, 1, WAVE, undefined, 1)).toBeCloseTo(raw * (1 + WAVE.vetPower), 6);
    expect(linePowerVet(20, 4, 0.75, 1, 1, WAVE, undefined, 0)).toBeCloseTo(raw, 6);
  });
});
