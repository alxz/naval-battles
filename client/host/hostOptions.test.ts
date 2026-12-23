import { describe, expect, it } from 'vitest';
import { hostOptions } from './hostOptions';

describe('AUD-1a: the options of the host', () => {
  it('nothing typed: the settings file decides', () => {
    expect(hostOptions([])).toEqual({ port: 4200, seed: null, side: null, nation: null, speed: null, snap: null, bots: null, dist: 'dist', dir: 'host-logs', deflate: false, adminToken: null, keepDays: 5, problems: [] });
  });

  it('reads good values', () => {
    const o = hostOptions('--port 4300 --seed 5150 --side pirate --nation france --bots 10 --speed 1.5 --snap 2 --dir logs --keep-days 9 --deflate'.split(' '));
    expect(o).toMatchObject({ port: 4300, seed: 5150, side: 'pirate', nation: 'france', bots: 10, speed: 1.5, snap: 2, dir: 'logs', keepDays: 9, deflate: true, problems: [] });
  });

  it('a value that makes no sense is not used and is told', () => {
    const o = hostOptions('--bots abc --port 99999 --seed 1.5 --speed -1 --side dutch --nation mars --snap'.split(' '));
    expect(o).toMatchObject({ bots: null, port: 4200, seed: null, speed: null, side: null, nation: null, snap: null });
    expect(o.problems).toHaveLength(7);
  });
});
