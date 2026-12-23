import { describe, expect, it } from 'vitest';
import { AWAY_S, CANDLES, ROOM_X, cardsAt, CAT_REST_S, DEPTH, DICE_S, SILL, catAt, diceAt, sipAt, KEEPER_S, VIEW_W, fiddlerAt, flameAt, keeperAt, stageAt, waitressAt } from './tavernStage';

const walk = (from: number, to: number, step = 0.25) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);

describe('TAV-1: the moving picture of the tavern', () => {
  it('the room opens with the waitress at the far table, her back to us', () => {
    expect(waitressAt(0)).toMatchObject({ back: true, frame: 0 });
  });
  it('she walks up with her back to us and down with her face to us, and never jumps', () => {
    let last = waitressAt(0);
    for (const t of walk(0.1, 200, 0.1)) {
      const w = waitressAt(t);
      if (w && last) {
        expect(Math.hypot(w.x - last.x, w.y - last.y)).toBeLessThan(5);
        if (w.frame !== 0 && last.frame !== 0 && w.y < last.y - 1) expect(w.back).toBe(true);
        if (w.frame !== 0 && last.frame !== 0 && w.y > last.y + 1) expect(w.back).toBe(false);
      }
      last = w;
    }
  });
  it('she leaves to the right, stays away a while and comes back', () => {
    const times = walk(0, 300);
    const gone = times.filter((t) => waitressAt(t) === null);
    expect(gone.length).toBeGreaterThan(0);
    const first = gone[0]!;
    expect(waitressAt(first - 0.25)!.x).toBeGreaterThan(VIEW_W - ROOM_X);
    expect(waitressAt(first + AWAY_S + 0.5)!.x).toBeGreaterThan(VIEW_W - ROOM_X);
  });
  it('the keeper draws a mug, sets it down, and it goes', () => {
    expect(keeperAt(0.2)).toEqual({ pose: 'idle', mug: false });
    expect(keeperAt(4).pose).toBe('tap');
    expect(keeperAt(6).pose).toBe('hold');
    expect(keeperAt(8).mug).toBe(true);
    expect(keeperAt(15).mug).toBe(false);
    expect(keeperAt(KEEPER_S + 4).pose).toBe('tap');
  });
  it('the fiddler moves his bow to and fro, and rests between tunes', () => {
    expect(walk(0, 2, 0.1).some((t) => fiddlerAt(t) === 1)).toBe(true);
    expect(walk(0, 2, 0.1).some((t) => fiddlerAt(t) === 0)).toBe(true);
    expect(walk(10, 14, 0.1).every((t) => fiddlerAt(t) === 0)).toBe(true);
  });
  it('the candle flames twitch, each on its own, the same every time', () => {
    const shapes = walk(0, 3, 0.125).map((t) => flameAt(0, t));
    expect(new Set(shapes.map((f) => `${f.h}:${f.lean}`)).size).toBeGreaterThan(3);
    expect(shapes.every((f) => f.h >= 5 && f.h <= 8 && f.glow >= 0.7 && f.glow <= 1)).toBe(true);
    expect(walk(0, 3, 0.125).map((t) => flameAt(1, t))).not.toEqual(shapes);
    expect(flameAt(2, 1.5)).toEqual(flameAt(2, 1.5));
  });
  it('the keeper shakes his head left and right', () => {
    const poses = new Set(walk(0.45, 2.35, 0.1).filter((t) => t < 1.45 || t > 1.75).map((t) => keeperAt(t).pose));
    expect([...poses].sort()).toEqual(['left', 'right']);
  });
  it('each table has a drinker: the mug goes up to the lips and back, not all at once', () => {
    for (const table of [0, 1, 2] as const) expect(new Set(walk(0, 20, 0.1).map((t) => sipAt(table, t)))).toEqual(new Set([0, 1, 2]));
    expect(walk(0, 100, 0.5).some((t) => [0, 1, 2].every((i) => sipAt(i as 0 | 1 | 2, t) === 2))).toBe(false);
  });
  it('the dice are shaken, thrown and lie there', () => {
    expect(diceAt(1).faces).toBeNull();
    expect(diceAt(1).shake).not.toBe(0);
    const thrown = diceAt(5);
    expect(thrown.shake).toBe(0);
    expect(thrown.faces!.every((f) => f >= 1 && f <= 6)).toBe(true);
    expect(diceAt(8.9)).toEqual(thrown);
    expect(new Set(walk(5, 200, DICE_S).map((t) => diceAt(t).faces!.join())).size).toBeGreaterThan(5);
  });
  it('the cat walks to and fro on the sill, sits a minute, walks, lies a minute', () => {
    const states: string[] = [];
    for (const t of walk(0, 200, 0.5)) {
      const c = catAt(t);
      expect(c.x).toBeGreaterThanOrEqual(SILL.left);
      expect(c.x).toBeLessThanOrEqual(SILL.right);
      const state = c.frame < 2 ? 'walk' : c.frame < 4 ? 'sit' : 'lie';
      if (states[states.length - 1] !== state) states.push(state);
    }
    expect(states.slice(0, 5)).toEqual(['walk', 'sit', 'walk', 'lie', 'walk']);
    const sitting = walk(0, 100, 0.5).filter((t) => [2, 3].includes(catAt(t).frame));
    expect(sitting.length * 0.5).toBeCloseTo(CAT_REST_S, -1);
  });
  it('the keeper tilts slowly: each side lasts about a second', () => {
    expect(walk(0.45, 1.45, 0.1).every((t) => keeperAt(t).pose === 'left')).toBe(true);
    expect(walk(1.75, 2.75, 0.1).every((t) => keeperAt(t).pose === 'right')).toBe(true);
  });
  it('by night the fiddler plays 5 s and sleeps 15 s', () => {
    expect(walk(0, 5, 0.1).some((t) => fiddlerAt(t, true) === 1)).toBe(true);
    expect(walk(5.05, 19.9, 0.1).every((t) => fiddlerAt(t, true) === 2)).toBe(true);
    expect(fiddlerAt(20.5, true)).not.toBe(2);
    expect(walk(0, 40, 0.1).every((t) => fiddlerAt(t) !== 2)).toBe(true);
  });
  it('by night the near table plays cards, drinks, and plays again', () => {
    expect(cardsAt(1)).toMatchObject({ pose: 0, played: 0 });
    expect(cardsAt(6)).toMatchObject({ pose: 0, played: 2 });
    expect(cardsAt(10).pose).toBe(2);
    expect(cardsAt(14)).toMatchObject({ pose: 0, round: 1 });
  });
  it('the two dice players take turns', () => {
    expect([diceAt(1).who, diceAt(10).who, diceAt(19).who]).toEqual([0, 1, 0]);
  });
  it('the lady at the right edge is there by day only', () => {
    expect(stageAt(1).pieces.some((p) => p.layer === 'lady')).toBe(true);
    expect(stageAt(1, true).pieces.some((p) => p.layer === 'lady')).toBe(false);
  });
  it('the candles stand on the near half of the tables', () => {
    expect(CANDLES.map((c) => c.y)).toEqual([176, 260, 292]);
  });
  it('she is painted behind the tables that stand lower than her feet', () => {
    for (const t of walk(0, 120, 1)) {
      const names = stageAt(t).pieces.map((p) => p.layer);
      const her = waitressAt(t);
      if (!her) {
        expect(names).not.toContain('waitress');
        continue;
      }
      expect(names.indexOf('waitress') < names.indexOf('near')).toBe(her.y < DEPTH.near);
      expect(names.indexOf('waitress') > names.indexOf('counter')).toBe(true);
    }
  });
});
