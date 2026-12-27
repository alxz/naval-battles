import { afterEach, describe, expect, it } from 'vitest';
import { forgetLetters, setLetters } from './letters';
import { uiSize } from './uiSize';

describe('uiSize', () => {
  afterEach(() => forgetLetters());
  it('is big, and standard with SMALL letters', () => {
    expect(uiSize()).toBe('big');
    setLetters(0);
    expect(uiSize()).toBe('standard');
    setLetters(2);
    expect(uiSize()).toBe('big');
  });
});
