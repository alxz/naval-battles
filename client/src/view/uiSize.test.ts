import { afterEach, describe, expect, it } from 'vitest';
import { forgetUiSize, otherSize, scaleLowerBy, setUiSize, uiSize } from './uiSize';

describe('uiSize', () => {
  afterEach(() => forgetUiSize());

  it('is big by default (the size of the tests so far)', () => {
    forgetUiSize();
    expect(uiSize()).toBe('big');
  });

  it('remembers the choice in the session even when storage is not there', () => {
    setUiSize('standard');
    expect(uiSize()).toBe('standard');
    setUiSize('big');
    expect(uiSize()).toBe('big');
  });

  it('standard lowers the pixel scale by one (smaller letters)', () => {
    expect(scaleLowerBy('big')).toBe(0);
    expect(scaleLowerBy('standard')).toBe(1);
    expect(otherSize('big')).toBe('standard');
    expect(otherSize('standard')).toBe('big');
  });
});
