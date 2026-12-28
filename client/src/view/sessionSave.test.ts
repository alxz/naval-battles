import { describe, expect, it } from 'vitest';
import { Simulation } from '../sim/simulation';
import { createWorld, enemiesFor } from '../sim/world';
import { CAREER_KEY, careerStore, careerUnread, loadCareer } from './careerView';
import { ARENA_LOG_KEY, BATTLE_LOG_KEY, KEPT_FIGHTS, KEPT_LOG_LINES, LAST_KEY, battleText, clearSession, hasSession, keepLasting, lastBattleStore, lastBattleWords, loadLast, loadSession, MAX_AGE_MS, saveSession, SESSION_KEY, SESSION_VERSION } from './sessionSave';
import type { SessionSnapshot, StorageLike } from './sessionSave';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

/** A browser that holds so many characters in all and refuses more, like the real one. */
function small(chars: number): ReturnType<typeof memory> {
  const m = memory();
  return { ...m, setItem: (k, v) => {
    const others = [...m.map].reduce((n, [key, text]) => n + (key === k ? 0 : text.length), 0);
    if (others + v.length > chars) throw new Error('QuotaExceededError');
    m.map.set(k, v);
  } };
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

describe('AU2-1a: a career is not lost without a word', () => {
  const now = 1_800_000_000_000;
  const career = (): SessionSnapshot => {
    const s = snapshot(now);
    s.world.career = { shipId: 1 } as unknown as NonNullable<typeof s.world.career>;
    return s;
  };

  it('A1: only the end of the log and the last fights go into the save', () => {
    const s = career();
    s.scene.log = Array.from({ length: 12000 }, (_, i) => `line ${i}`);
    s.scene.fights = Array.from({ length: 150 }, (_, i) => `fight ${i}`);
    const back = JSON.parse(battleText(s)) as SessionSnapshot;
    expect(back.scene.log).toHaveLength(KEPT_LOG_LINES);
    expect(back.scene.log.at(-1)).toBe('line 11999');
    expect(back.scene.fights).toHaveLength(KEPT_FIGHTS);
    expect(back.scene.fights!.at(-1)).toBe('fight 149');
    expect(s.scene.log).toHaveLength(12000); // the game itself keeps all of it
  });

  it('A1: no room: the old text logs go, the last battle stays, the career is kept', () => {
    const text = battleText(career());
    const store = small(text.length + 60_000);
    store.setItem(ARENA_LOG_KEY, 'x'.repeat(30_000));
    store.setItem(BATTLE_LOG_KEY, 'x'.repeat(20_000));
    store.setItem(LAST_KEY, 'a battle'.repeat(2000));
    expect(keepLasting(text, careerStore, store)).toBe(true);
    expect([...store.map.keys()].sort()).toEqual([CAREER_KEY, LAST_KEY].sort());
    expect(loadCareer(store, now)).not.toBeNull();
  });

  it('A1: still no room: it says so, and the older save is untouched', () => {
    const store = small(5000);
    store.setItem(CAREER_KEY, 'the older one');
    expect(keepLasting(battleText(career()), careerStore, store)).toBe(false);
    expect(store.map.get(CAREER_KEY)).toBe('the older one');
    expect(keepLasting('x', careerStore, null)).toBe(false);
  });

  it('B3: a clock set back does not spoil a save', () => {
    const store = memory();
    keepLasting(battleText(career()), careerStore, store);
    keepLasting(battleText(snapshot(now)), lastBattleStore, store);
    expect(loadCareer(store, now - 3 * 24 * 3600 * 1000)).not.toBeNull();
    expect(loadLast(store, now - 3600 * 1000)).not.toBeNull();
  });

  it('B3: a career this version cannot read is never thrown away by reading', () => {
    const store = memory();
    expect(careerUnread(store)).toBe(false);
    const other = JSON.stringify({ ...career(), v: SESSION_VERSION + 1 });
    for (const text of [other, '{damaged']) {
      store.setItem(CAREER_KEY, text);
      expect(loadCareer(store, now)).toBeNull();
      expect(store.map.get(CAREER_KEY)).toBe(text);
      expect(careerUnread(store)).toBe(true);
    }
  });
});
