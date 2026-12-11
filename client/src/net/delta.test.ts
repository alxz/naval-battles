import { describe, expect, it } from 'vitest';
import { applyPatch, makePatch } from './delta';

const roundTrip = (a: unknown, b: unknown): unknown => applyPatch(a, JSON.parse(JSON.stringify(makePatch(a, b) ?? {})));

describe('delta: the difference between two worlds', () => {
  it('has no patch for two equal things', () => {
    expect(makePatch({ a: 1, b: [1, 2, { c: 'x' }] }, { a: 1, b: [1, 2, { c: 'x' }] })).toBeUndefined();
    expect(makePatch(5, 5)).toBeUndefined();
  });

  it('carries only the numbers that changed', () => {
    const prev = { tick: 10, ships: [{ id: 1, x: 5, y: 6, name: 'A' }, { id: 2, x: 7, y: 8, name: 'B' }] };
    const next = { tick: 12, ships: [{ id: 1, x: 5, y: 9, name: 'A' }, { id: 2, x: 7, y: 8, name: 'B' }] };
    expect(makePatch(prev, next)).toEqual({ tick: 12, ships: { $i: { '0': { y: 9 } } } });
    expect(applyPatch(prev, makePatch(prev, next))).toEqual(next);
  });

  it('does not change the base it is laid over, and shares what did not change', () => {
    const prev = { a: { deep: [1, 2, 3] }, b: { n: 1 } };
    const copy = JSON.parse(JSON.stringify(prev));
    const next = { a: { deep: [1, 2, 3] }, b: { n: 2 } };
    const out = applyPatch(prev, makePatch(prev, next)) as typeof prev;
    expect(prev).toEqual(copy);
    expect(out).toEqual(next);
    expect(out.a).toBe(prev.a);
  });

  it('handles new keys, gone keys, new objects and arrays that changed their length', () => {
    const cases: [unknown, unknown][] = [
      [{ a: 1 }, { a: 1, b: 2 }],
      [{ a: 1, b: 2 }, { a: 1 }],
      [{ a: 1 }, { a: 1, b: { c: [1, 2] } }],
      [{ list: [1, 2, 3] }, { list: [1, 2] }],
      [{ list: [{ id: 1 }] }, { list: [{ id: 1 }, { id: 2 }] }],
      [{ v: { x: 1 } }, { v: 7 }],
      [{ v: 7 }, { v: { x: 1 } }],
      [{ v: null }, { v: [1] }],
      [{ v: 'a' }, { v: 'b' }],
      [{ v: true }, { v: false }],
      [{ v: {} }, { v: { a: 1 } }],
      [{ v: { a: 1 } }, { v: {} }],
      [[1, [2, 3]], [1, [2, 4]]],
    ];
    for (const [a, b] of cases) expect(roundTrip(a, b)).toEqual(b);
  });

  it('refuses a patch that does not fit', () => {
    expect(() => applyPatch({ list: [1] }, { list: { $i: { '3': 5 } } })).toThrow();
    expect(() => applyPatch({ list: 4 }, { list: { $i: { '0': 5 } } })).toThrow();
    expect(() => applyPatch(4, { a: 1 })).toThrow();
  });

  it('survives a long chain of random changes', () => {
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    let world: Record<string, unknown> = { ships: Array.from({ length: 6 }, (_, i) => ({ id: i, x: 0, y: 0, tags: ['a'] })), wind: { dir: 1, str: 0.5 }, balls: [] };
    let theirs: unknown = JSON.parse(JSON.stringify(world));
    for (let i = 0; i < 300; i++) {
      const draft = JSON.parse(JSON.stringify(world)) as { ships: { x: number; y: number; tags: string[] }[]; wind: { dir: number }; balls: unknown[]; extra?: unknown };
      for (const s of draft.ships) if (rnd() < 0.5) s.x = Math.round(rnd() * 1000) / 1000;
      if (rnd() < 0.2) draft.wind.dir = rnd();
      if (rnd() < 0.3) draft.balls = Array.from({ length: Math.floor(rnd() * 4) }, () => ({ x: rnd(), y: rnd() }));
      if (rnd() < 0.1) draft.ships[0]!.tags = rnd() < 0.5 ? ['a', 'b'] : ['a'];
      if (rnd() < 0.1) draft.extra = rnd() < 0.5 ? { z: 1 } : undefined;
      const next = JSON.parse(JSON.stringify(draft)) as unknown; // what goes on the wire has no `undefined`
      const text = JSON.stringify(makePatch(world, next) ?? {});
      theirs = applyPatch(theirs, JSON.parse(text));
      world = next as Record<string, unknown>;
      expect(theirs).toEqual(world);
    }
  });
});
