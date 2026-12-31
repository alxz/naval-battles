import { describe, expect, it } from 'vitest';
import { startCareer } from '../sim/career';
import type { SimEvent } from '../sim/types';
import { createWorld } from '../sim/world';
import { shareAction, shareMessage, shareView } from './shares';
import { shortMessage } from './shortMessage';

describe('ECO-1b: the words of the shared plunder', () => {
  it('the card tells where the gold came from, what was taken, and what each answer gives', () => {
    const w = createWorld(5, 1);
    const me = w.ships[0]!;
    startCareer(w, me);
    me.gold = 5000;
    expect(shareView(w, me)).toBeNull();
    w.career!.shares = { card: true, heap: { prize: 800, duty: 100, crown: 100, ransom: 200 } };
    const v = shareView(w, me)!;
    expect([v.title, v.story]).toEqual(['THE PLUNDER: 1000 GOLD', 'PRIZES 1000 GOLD. OF IT TO THE PORT 100. OF IT TO THE CROWN 100. RANSOMS 200 GOLD']);
    expect(v.answers.map((a) => a.label)).toEqual(['LIKE BROTHERS: 500 GOLD TO THE CREW', 'BY THE CUSTOM: 250 GOLD TO THE CREW', 'ALL MINE', 'ALWAYS BY THE CUSTOM']);
    expect(v.answers[2]!.does).toContain('15% SLOWER');
    w.career!.shares.greed = 2;
    expect(shareView(w, me)!.answers[2]!.does).toContain('LEAVE');
  });

  it('the messages, long and short; the switch in the port', () => {
    const say = (e: object): [string, string, string | undefined] => {
      const m = shareMessage({ shipId: 1, ...e } as SimEvent, 1)!;
      const s = shortMessage(m);
      return [m.title, s.words, s.value?.text];
    };
    expect(say({ type: 'shareOut', how: 'fair', heap: 400, gold: 100 })).toEqual(['SHARED: 100 GOLD TO THE CREW', 'SHARED', '-100']);
    expect(say({ type: 'shareOut', how: 'mine', heap: 400, gold: 0 })).toEqual(['ALL THE PLUNDER IS YOURS', 'CREW IS ANGRY', undefined]);
    expect(say({ type: 'mutiny', men: 4 })).toEqual(['MUTINY: 4 MEN GONE', 'MUTINY!', '-4']);
    const w = createWorld(5, 1);
    const me = w.ships[0]!;
    expect(shareAction(w, me)).toBeNull();
    startCareer(w, me);
    expect(shareAction(w, me)?.id).toBe('share:always');
    w.career!.shares = { always: true };
    expect(shareAction(w, me)?.id).toBe('share:ask');
    w.easy = true;
    expect(shareAction(w, me)).toBeNull();
  });
});
