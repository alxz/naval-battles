import { describe, expect, it } from 'vitest';
import { TOAST_FACTOR, toastMs } from './toasts';

describe('toasts (LS-3b)', () => {
  it('messages stay twice as long', () => {
    expect(TOAST_FACTOR).toBe(2);
    expect(toastMs(7000)).toBe(14000);
    expect(toastMs(15000)).toBe(30000);
  });
});
