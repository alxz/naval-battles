// LS-1 (D110): the words of the finds at sea.
import { describe, expect, it } from 'vitest';
import { findMessage, knownFinds, relativeWords } from './finds';
import { createWorld } from '../sim/world';
import type { Happening } from '../sim/types';

const ship = { x: 0, y: 0, headingRad: 0 }; // heading east

describe('LS-1: finds on the screen', () => {
  it('a seaman says where it lies from the bow', () => {
    expect(relativeWords(ship, { x: 100, y: 0 })).toBe('AHEAD');
    expect(relativeWords(ship, { x: 100, y: 60 })).toBe('ON THE STARBOARD BOW'); // y south = clockwise = starboard
    expect(relativeWords(ship, { x: 0, y: -100 })).toBe('ON THE PORT BEAM');
    expect(relativeWords(ship, { x: -100, y: 40 })).toBe('ON THE STARBOARD QUARTER');
    expect(relativeWords(ship, { x: -100, y: 0 })).toBe('ASTERN');
  });

  it('only finds the watcher knows of, unless the observer sees all', () => {
    const w = createWorld(1);
    const h: Happening = { id: 1, kind: 'flotsam', x: 0, y: 0, radiusM: 25, bornTick: 0, untilTick: 999, seenBy: [7] };
    w.happenings = [h];
    expect(knownFinds(w, 3, false)).toHaveLength(0);
    expect(knownFinds(w, 7, false)).toHaveLength(1);
    expect(knownFinds(w, 3, true)).toHaveLength(1);
  });

  it('messages only for your own ship', () => {
    const me = { ...createWorld(1).ships[0]!, x: 0, y: 0, headingRad: 0 };
    const seen = findMessage({ type: 'happeningSeen', id: 1, kind: 'castaways', shipId: me.id, x: 300, y: 0 }, me);
    expect(seen?.line).toContain('CASTAWAYS');
    expect(seen?.line).toContain('AHEAD');
    expect(findMessage({ type: 'happeningSeen', id: 1, kind: 'flotsam', shipId: me.id + 1, x: 300, y: 0 }, me)).toBeNull();
    expect(findMessage({ type: 'happeningTaken', id: 1, kind: 'flotsam', shipId: me.id, gold: 40, men: 0, item: 'grape' }, me)?.line).toBe('FOUND: 40 GOLD AND A CASK OF GRAPE SHOT');
    expect(findMessage({ type: 'happeningTaken', id: 1, kind: 'castaways', shipId: me.id, gold: 0, men: 5, vets: 1 }, me)?.line).toBe('5 MEN JOIN THE CREW (1 OLD HAND)');
    expect(findMessage({ type: 'rumour', shipId: me.id, fromId: 2, targetId: 1, kind: 'flotsam', x: 0, y: 900 }, me)?.title).toBe('A LETTER IN A BOTTLE');
  });
});
