import { describe, expect, it } from 'vitest';
import { SIDE_CHOICES } from '../net/sideChoice';
import { bigFlag, BIG_FLAG_H, BIG_FLAG_W, FLAG_WORDS } from './bigFlags';
import { FLAG_COLOURS, FLAGS } from './flags';
import { sideLayout, wrapText } from './titleLayout';

describe('LAN-3: the flags of the sides', () => {
  it('five full flags, all different, each with its words', () => {
    const all = SIDE_CHOICES.map((c) => bigFlag(c));
    for (const f of all) {
      expect(f.length).toBe(BIG_FLAG_W * BIG_FLAG_H);
      for (const c of f) expect(c >= 0 && c <= 0xffffff && Number.isInteger(c)).toBe(true);
    }
    expect(new Set(all.map((f) => f.join())).size).toBe(5);
    expect(FLAG_WORDS.pirate).toEqual({ chosen: 'PIRATES', under: 'JOLLY ROGER' });
  });

  it('the renegade is red and the pirate black, big and small: nobody takes one for the other', () => {
    const corner = (c: number): [number, number] => [(c >> 16) & 255, (c >> 8) & 255];
    expect(corner(bigFlag('renegade')[0]!)[0]).toBeGreaterThan(130);
    expect(corner(bigFlag('pirate')[0]!)[0]).toBeLessThan(60);
    expect(FLAGS.renegade[0]![0]).not.toBe(FLAGS.pirates[0]![0]);
    for (const rows of Object.values(FLAGS)) for (const row of rows) for (const ch of row) expect(FLAG_COLOURS[ch]).toBeDefined();
  });

  it('a phone held upright does not hang the title screen (no room for a letter beside the buttons)', () => {
    expect(wrapText('NO ROOM', 0).length).toBe(6);
    expect(wrapText('NO ROOM', -5).length).toBe(6);
    expect(typeof sideLayout).toBe('function');
  });
});
