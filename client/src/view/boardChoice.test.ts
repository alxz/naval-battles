// BS-1b: the READY count, the bosun, the words.
import { describe, expect, it } from 'vitest';
import type { WaveReport } from '../sim/types';
import { NOT_READY, aimsOf, attackPlanOf, bosunPost, bosunStyle, crewName, defencePlanOf, lossWords, pickCount, postWords, postsOf, restartCount, styleTally, talksLeft, tickCount, waveWords } from './boardChoice';

const report: WaveReport = { wave: 1, lostA: 4.4, lostD: 9, ropesCut: 1, ropesLeft: 7, crossed: 20, broke: true, decks: false, officerA: false, officerD: false, styleA: 'rush', styleD: 'volley', styleWinner: 'attacker', woundedA: 2, woundedD: 5 };

describe('the READY count', () => {
  it('nothing counts before a style is chosen', () => {
    expect(tickCount(NOT_READY, 100)).toEqual({ count: NOT_READY, go: false });
    expect(restartCount(NOT_READY)).toBe(NOT_READY);
  });
  it('counts 15 s from the choice, then the wave goes', () => {
    let c = pickCount('rush');
    expect(c.left).toBe(15);
    c = tickCount(c, 14.9).count;
    expect(tickCount(c, 0.05).go).toBe(false);
    expect(tickCount(c, 0.2).go).toBe(true);
    expect(restartCount(c)).toEqual({ style: 'rush', left: 15 });
  });
  it('LAN: ends a second before the host decides', () => {
    const r = tickCount(pickCount('hold'), 0.1, 6);
    expect(r.count.left).toBe(5);
    expect(tickCount(r.count, 0.1, 1).go).toBe(true);
  });
});

describe('the bosun', () => {
  const odds = { mine: 50, theirs: 50, morale: 0.75, cutShare: null };
  it('attack: over the side; many ropes cut: guards them', () => {
    expect(bosunPost('attack', odds)).toBe('board');
    expect(bosunPost('attack', { ...odds, cutShare: 0.4 })).toBe('guard');
  });
  it('defence: pikes; outnumbered or shaken: the axes, unless they cut nothing last time', () => {
    expect(bosunPost('defence', odds)).toBe('pikes');
    expect(bosunPost('defence', { ...odds, theirs: 70 })).toBe('cut');
    expect(bosunPost('defence', { ...odds, morale: 0.3 })).toBe('cut');
    expect(bosunPost('defence', { ...odds, theirs: 70, cutShare: 0.1 })).toBe('pikes');
  });
  it('AUTO answers the cry, then their last style, then the odds', () => {
    expect(bosunStyle(odds, 'volley', 'hold')).toBe('rush');
    expect(bosunStyle(odds, undefined, 'hold')).toBe('volley');
    expect(bosunStyle({ ...odds, mine: 80 }, undefined, undefined)).toBe('rush');
    expect(bosunStyle(odds, undefined, undefined)).toBe('hold');
  });
  it('a post becomes a plan of the rules, with its style and its target', () => {
    const d = defencePlanOf('cut', { crew: 47, items: 4, ropes: 8, thrown: true, nests: 6 }, 'hold', 'officer');
    expect(d.style).toBe('hold');
    expect(d.aim).toBe('officer');
    expect(d.cutters).toBeGreaterThan(defencePlanOf('pikes', { crew: 47, items: 4, ropes: 8, thrown: true, nests: 6 }, 'hold', 'boarders').cutters);
    const c = { crew: 60, ropeStock: 12, items: 4, ropesNow: 0, thrown: false, nests: 6 };
    expect(attackPlanOf('guard', c, 'rush', 'cutters').holders).toBeGreaterThan(attackPlanOf('board', c, 'rush', 'cutters').holders);
    expect(attackPlanOf('masts', c, 'rush', 'cutters').snipers).toBe(6);
  });
});

describe('the words', () => {
  it('a wave from both sides', () => {
    const a = waveWords(report, 'attack');
    expect(a).toMatchObject({ styles: 'RUSH BEATS VOLLEY', verdict: 'YOU WIN', won: true, mine: 4, theirs: 9, ropes: '1 ROPE CUT', more: 'THEIR LINE BREAKS!' });
    expect(waveWords(report, 'defence')).toMatchObject({ styles: 'RUSH BEATS VOLLEY', verdict: 'THEY WIN', won: false, mine: 9, theirs: 4, more: 'YOUR LINE BREAKS!' });
    expect(waveWords({ ...report, styleWinner: null, styleD: 'rush', ropesCut: 0 }, 'attack')).toMatchObject({ styles: 'RUSH AGAINST RUSH', verdict: 'EVEN', won: null, ropes: '' });
  });
  it('why it ended so', () => {
    const lost: WaveReport = { ...report, styleWinner: 'defender' };
    expect(styleTally([report, lost, lost], 'attack').line).toBe('THEY WON 2 OF 3 STYLES');
    expect(styleTally([report, lost, lost], 'defence').line).toBe('YOU WON 2 OF 3 STYLES');
    expect(styleTally([], 'attack').line).toBe('');
  });
  it('hurt and killed add up to the lost', () => {
    expect(lossWords(19, 9.6)).toBe('10 HURT, 9 KILLED');
    expect(lossWords(1, 3)).toBe('1 HURT, 0 KILLED');
  });
  it('posts, targets, crews, talks', () => {
    for (const m of ['attack', 'defence'] as const) {
      expect(postsOf(m)).toHaveLength(3);
      for (const p of postsOf(m)) expect(postWords(p)[0]!.length).toBeLessThanOrEqual(12);
      expect(aimsOf(m)[1]).toBe('officer');
    }
    expect(crewName('england')).toBe('ENGLISH');
    expect(crewName('somebody')).toBe('THEY');
    expect(talksLeft(0)).toBe(2);
    expect(talksLeft(5)).toBe(0);
  });
});
