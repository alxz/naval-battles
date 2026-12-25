import { describe, expect, it } from 'vitest';
import { Simulation } from '../sim/simulation';
import { createWorld, enemiesFor } from '../sim/world';
import { clearSession, hasSession, lastBattleStore, lastBattleWords, loadLast, loadSession, MAX_AGE_MS, saveSession, SESSION_KEY, SESSION_VERSION } from './sessionSave';
import type { SessionSnapshot, StorageLike } from './sessionSave';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

function snapshot(now: number): SessionSnapshot {
  const seed = 4242;
  const sim = new Simulation(createWorld(seed, enemiesFor(seed, 6)));
  for (let i = 0; i < 20 * 30; i++) sim.update(1 / 30);
  return { v: SESSION_VERSION, savedAt: now, world: sim.world, scene: { seed, goal: null, battleStartedAt: 'x', log: ['a', 'b'], counts: { ballsFired: 3, hullHits: 1, enemyBalls: 0, enemyHullHits: 0, myDuelHullHits: 1, sunkBy: 0, capturedBy: 0 } } };
}

describe('session save (M4f-2)', () => {
  const now = 1_800_000_000_000;

  it('keeps a battle and gives it back', () => {
    const store = memory();
    expect(hasSession(store, now)).toBe(false);
    expect(saveSession(snapshot(now), store)).toBe(true);
    const back = loadSession(store, now + 1000);
    expect(back?.scene.seed).toBe(4242);
    expect(back?.world.ships.length).toBeGreaterThan(1);
    expect(hasSession(store, now + 1000)).toBe(true);
    clearSession(store);
    expect(loadSession(store, now)).toBeNull();
  });

  it('a battle read back runs on exactly as the one that was kept (no field lost in the JSON)', () => {
    const snap = snapshot(now);
    const copy = JSON.parse(JSON.stringify(snap)) as SessionSnapshot;
    const a = new Simulation(snap.world);
    const b = new Simulation(copy.world);
    for (let i = 0; i < 30 * 30; i++) {
      a.update(1 / 30);
      b.update(1 / 30);
    }
    expect(JSON.stringify(b.world)).toBe(JSON.stringify(a.world));
  });

  it('AUD-1a: writes the version itself, so what is saved can always be read; the chart comes back', () => {
    const store = memory();
    const { v: _old, ...battle } = snapshot(now); // the scene gives no version (it gave 1, and every battle was thrown away)
    battle.scene.charted = ['Isla Verde'];
    saveSession(battle, store);
    expect((JSON.parse(store.map.get(SESSION_KEY)!) as SessionSnapshot).v).toBe(SESSION_VERSION);
    expect(loadSession(store, now + 1000)?.scene.charted).toEqual(['Isla Verde']);
  });

  it('LOG-1: a kept career gets the villages the map has got since then, and keeps what happened to the old ones', () => {
    const store = memory();
    const snap = snapshot(now);
    const count = snap.world.villages!.length;
    snap.world.villages!.pop();
    snap.world.villages![0]!.treasury = 777;
    saveSession(snap, store);
    const back = loadSession(store, now + 1000)!.world.villages!;
    expect(back.map((v) => v.id)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    expect(back[0]!.treasury).toBe(777);
  });

  it('the size stays far below the browser limit', () => {
    const text = JSON.stringify(snapshot(now));
    expect(text.length).toBeLessThan(1_500_000);
  });

  it('throws away old, damaged and arena saves', () => {
    const store = memory();
    saveSession(snapshot(now), store);
    expect(loadSession(store, now + MAX_AGE_MS + 1)).toBeNull();
    expect(store.map.has(SESSION_KEY)).toBe(false);
    store.setItem(SESSION_KEY, '{not json');
    expect(loadSession(store, now)).toBeNull();
    expect(store.map.has(SESSION_KEY)).toBe(false);
    const arena = snapshot(now);
    arena.world.arena = { pilots: [] } as unknown as NonNullable<typeof arena.world.arena>;
    saveSession(arena, store);
    expect(loadSession(store, now)).toBeNull();
  });

  it('works with no storage at all', () => {
    expect(saveSession(snapshot(now), null)).toBe(false);
    expect(loadSession(null, now)).toBeNull();
    expect(() => clearSession(null)).not.toThrow();
  });

  it('VB-1f: the last battle outlives the tab (an iPad closes the browser in its sleep), for two weeks', () => {
    const tab = memory();
    const lasting = memory();
    const snap = snapshot(now);
    saveSession(snap, tab);
    saveSession(snap, lastBattleStore(lasting));
    const newTab = memory(); // the browser was closed: the memory of the tab is empty
    expect(loadSession(newTab, now)).toBeNull();
    expect(loadLast(lasting, now + 3 * 24 * 3600 * 1000)?.scene.seed).toBe(4242);
    expect(loadLast(lasting, now + 15 * 24 * 3600 * 1000)).toBeNull();
    saveSession(snap, lastBattleStore(lasting));
    expect(lastBattleWords(snap, now + 30 * 60000)).toBe('0 MIN AT SEA, LEFT 30 MIN AGO');
    clearSession(lastBattleStore(lasting));
    expect(loadLast(lasting, now)).toBeNull();
  });
});
