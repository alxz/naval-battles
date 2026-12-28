// FUN-2: the words of the sirens and of St Elmo's fire fit a captain and a small screen.
import { describe, expect, it } from 'vitest';
import type { ShipState, SimEvent } from '../sim/types';
import { facePicture } from './crewPicture';
import { legendMarks } from './legendUi';
import { mythMessage, mythNear } from './myths';
import { WORDS_MAX, shortMessage } from './shortMessage';
import { createWorld } from '../sim/world';

const me = { id: 1, x: 0, y: 0, headingRad: 0 } as ShipState;
const all: SimEvent[] = [
  { type: 'sirensBorn', id: 1, x: 900, y: 0 },
  { type: 'sirensSong', id: 1, shipId: 1 },
  ...(['gun', 'held', 'rocks'] as const).map((why): SimEvent => ({ type: 'sirensGone', id: 1, x: 300, y: 0, why, shipId: 1 })),
  { type: 'sirensGone', id: 1, x: 300, y: 0, why: 'dawn' },
  ...([1, 2] as const).map((lights): SimEvent => ({ type: 'elmo', shipId: 1, lights })),
  ...(['sea', 'gone', 'fire', 'mast'] as const).map((hit): SimEvent => ({ type: 'lightning', shipId: 1, x: 0, y: 0, hit })),
];

describe('the words of the myths', () => {
  it('every event of yours has a message, short enough for a phone', () => {
    for (const e of all) {
      const m = mythMessage(e, 1, me)!;
      expect(m, JSON.stringify(e)).not.toBeNull();
      expect(shortMessage(m).words.length).toBeLessThanOrEqual(WORDS_MAX);
    }
  });

  it('signs of others, and a song far away, are not told', () => {
    expect(mythMessage({ type: 'elmo', shipId: 2, lights: 1 }, 1, me)).toBeNull();
    expect(mythMessage({ type: 'sirensBorn', id: 1, x: 9000, y: 0 }, 1, me)).toBeNull();
  });

  it('a mark on the chart for those who hear them, and x1 inside the song', () => {
    const w = createWorld(1, 2);
    const m = w.ships[0]!;
    delete w.legends;
    w.sirens = { rngState: 1, seq: 1, nextTick: 0, now: { id: 1, x: m.x + 1000, y: m.y, findX: 0, findY: 0, bornTick: 0, untilTick: 1e9, heard: {} } };
    expect(legendMarks(w, m, false)).toEqual([{ kind: 'sirens', x: m.x + 1000, y: m.y, active: true }]);
    expect(legendMarks(w, { x: m.x + 9000, y: m.y }, false)).toEqual([]);
    expect(mythNear(w, m)).toBe(false);
    w.sirens.now!.x = m.x + 100;
    expect(mythNear(w, m)).toBe(true);
  });

  it('the pictures of the three who ask are painted', () => {
    for (const k of ['water', 'letter', 'brother'] as const) expect(facePicture(k).w).toBe(104);
  });
});
