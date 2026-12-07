import { afterEach, describe, expect, it } from 'vitest';
import { forgetWorldTurns, setWorldTurns, worldTurns } from './turnMode';

describe('turnMode', () => {
  afterEach(() => forgetWorldTurns());

  it('the ship turns by default (the old look)', () => {
    forgetWorldTurns();
    expect(worldTurns()).toBe(false);
  });

  it('remembers the choice in the session even when storage is not there', () => {
    setWorldTurns(false);
    expect(worldTurns()).toBe(false);
    setWorldTurns(true);
    expect(worldTurns()).toBe(true);
  });
});
