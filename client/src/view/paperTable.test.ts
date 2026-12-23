import { describe, expect, it } from 'vitest';
import { CANCEL_WORDS, goalsTable, messageTable } from './paperTable';
import type { LogMessage } from './messageLog';

const msg = (n: number, line = 'SHORT'): LogMessage => ({ atSeconds: n * 60, title: `M${n}`, line, good: n % 2 === 0 });

describe('the parchment tables (JOB-1)', () => {
  it('messages: numbered as they came, the newest on top, the words cut to the column', () => {
    const t = messageTable([msg(1), msg(2, 'ONE TWO THREE FOUR FIVE SIX SEVEN')], 12, 30);
    expect(t[0]!.cells.map((c) => c.text)).toEqual(['12', '02:00', 'M2']);
    expect(t[0]!.rule).toBe(false);
    const second = t.find((l) => l.cells[0]!.text === '11')!;
    expect(second.rule).toBe(true);
    expect(second.cells[2]!.ink).toBe('bad');
    for (const l of t) expect(l.cells[2]!.text.length).toBeLessThanOrEqual(30 - l.at[2]!);
    expect(t.length).toBeGreaterThan(4);
  });
  it('goals: the tasks first, then a band and the details of each', () => {
    const t = goalsTable({ tasks: [{ no: 1, text: 'EARN 4000 GOLD' }, { no: 2, text: 'BRING THE SPY TO PORT ROYAL' }], details: [{ no: 1, head: 'GOAL', rows: [['EARNED', '0 OF 4000']] }, { no: 2, head: 'JOB', rows: [['PAY', '1440 GOLD']] }] }, 60);
    expect(t.slice(0, 2).map((l) => l.cells[1]!.text)).toEqual(['EARN 4000 GOLD', 'BRING THE SPY TO PORT ROYAL']);
    expect(t.filter((l) => l.kind === 'band').map((l) => l.cells[0]!.text)).toEqual(['1. GOAL', '2. JOB']);
    expect(goalsTable({ tasks: [], details: [] }, 60)).toHaveLength(1);
  });

  it('TAV-4: a task that may be given up has its button under its details; the goal of the voyage has none', () => {
    const t = goalsTable({ tasks: [{ no: 1, text: 'A' }, { no: 2, text: 'B' }], details: [{ no: 1, head: 'GOAL', rows: [] }, { no: 2, head: 'JOB', rows: [['PAY', '80 GOLD']], cancel: 'job' }] }, 60);
    const buttons = t.filter((l) => l.action);
    expect(buttons.map((l) => l.action)).toEqual(['job']);
    expect(buttons[0]!.cells[1]!.text).toBe(CANCEL_WORDS);
    expect(t.at(-1)).toBe(buttons[0]);
  });
});
