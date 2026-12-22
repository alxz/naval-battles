import { describe, expect, it } from 'vitest';
import { arenaLines, battleLines, battleVerdict, endWords } from './pauseStats';
import type { BattleShipRow } from './pauseStats';
import type { ResultRow } from './arenaResults';

const row = (o: Partial<BattleShipRow>): BattleShipRow => ({ name: 'X', shipClass: 'sloop', hullShare: 1, sailShare: 1, crewShare: 1, sunk: false, gone: false, ...o });

describe('battleVerdict (M3 step 7c)', () => {
  it('your ship sunk: the enemy wins', () => {
    expect(battleVerdict(row({ sunk: true }), [row({ sunk: true })]).winner).toBe('enemy');
  });
  it('every enemy sunk or gone: you win', () => {
    expect(battleVerdict(row({ hullShare: 0.1 }), [row({ sunk: true }), row({ gone: true })]).winner).toBe('you');
  });
  it('otherwise the damage done against the damage taken, with a margin for a draw', () => {
    expect(battleVerdict(row({ hullShare: 0.9 }), [row({ hullShare: 0.5 })]).winner).toBe('you');
    expect(battleVerdict(row({ hullShare: 0.4 }), [row({ hullShare: 0.8 })]).winner).toBe('enemy');
    const draw = battleVerdict(row({ hullShare: 0.7 }), [row({ hullShare: 0.75 })]);
    expect(draw.winner).toBe('draw');
    expect(draw.dealt).toBeCloseTo(0.25, 6);
    expect(draw.taken).toBeCloseTo(0.3, 6);
  });
});

describe('pause window lines', () => {
  it('battle: one line per ship', () => {
    const t = battleLines('3:05', row({ name: 'YOU', hullShare: 0.5 }), [row({ name: 'FLUYT CHEESE WHEEL', shipClass: 'fluyt', sunk: true }), row({ name: 'BRIGANTINE 7', shipClass: 'brigantine' })], 'hits: you 4  enemy 2', 3);
    expect(t.head[0]).toContain('3:05');
    expect(t.rows[0]).toContain(' 50%');
    expect(t.rows[1]).toMatch(/^fluyt CHEESE WHEEL +SUNK$/);
    expect(t.rows[2]).toMatch(/^brig  7 +100% 100% 100%$/);
    expect(t.rows.at(-1)).toBe('3 more ships not met yet');
    for (const l of [...t.head, ...t.rows]) expect(l.length).toBeLessThanOrEqual(38);
  });
  it('what you did yourself decides when the nations fight each other (LIFE-1)', () => {
    expect(battleVerdict(row({ hullShare: 0.9 }), [row({ sunk: true }), row({ hullShare: 0.2 })], 0).winner).toBe('draw');
    expect(battleVerdict(row({ hullShare: 0.9 }), [row({ sunk: true }), row({})], 1).winner).toBe('you');
  });
  it('arena: the table with the sunk marked; the compact one fits a phone', () => {
    const r: ResultRow = { place: 1, roman: 'I', shipId: 7, number: 3, name: 'Kidd', shipClass: 'frigate', wins: 2, escapes: 1, score: 2.5, losses: 0, captures: 1, gold: 120, prizesSold: 0, convoys: 3, convoysDone: 2, hitsPerBall: 0.2 };
    const { rows } = arenaLines('10:00', [r], new Set([7]));
    expect(rows[0]).toContain('#3 Kidd');
    expect(rows[0]).toContain('2.5');
    expect(rows[0]!.endsWith(' +')).toBe(true);
    expect(arenaLines('10:00', [r], new Set([7]), true).rows[0]!.length).toBeLessThanOrEqual(46);
  });
  it('end words name the winner', () => {
    expect(endWords('you', 1, 0.2).title).toBe('VICTORY!');
    expect(endWords('draw', 0.2, 0.2).line).toContain('No winner');
  });
});
