import { describe, expect, it } from 'vitest';
import { nextRestartStep } from './restartServer';

describe('E1-4: restart server', () => {
  it('no host: nothing; host asked: wait; host back: reload the start screen', () => {
    expect(nextRestartStep(false, false, false)).toBe('none');
    expect(nextRestartStep(false, false, true)).toBe('wait');
    expect(nextRestartStep(true, false, true)).toBe('wait');
    expect(nextRestartStep(true, true, true)).toBe('reload');
  });
});
