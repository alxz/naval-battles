import { describe, expect, it } from 'vitest';
import { addCaptain } from '../sim/captains';
import { startCareer } from '../sim/career';
import { createWorld } from '../sim/world';
import { CAREER_INTRO, careerPanel, careerSection, careerStore, careerWords, forgetCareer, loadCareer, readCareerFile, standingMessage } from './careerView';
import { loadLast, saveSession, type StorageLike } from './sessionSave';

function memory(): StorageLike {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
}
function battle(career: boolean): Parameters<typeof saveSession>[0] {
  const world = createWorld(5, 2);
  addCaptain(world, 1, 'YOU', true);
  if (career) startCareer(world, world.ships[0]!);
  return { savedAt: Date.now(), world, scene: { seed: 5, goal: null, battleStartedAt: '', log: [], counts: { ballsFired: 0, hullHits: 0, enemyBalls: 0, enemyHullHits: 0, myDuelHullHits: 0, sunkBy: 0, capturedBy: 0 } } };
}

describe('CR-0: the career in the browser', () => {
  it('has a place of its own beside the last battle, and lives longer than two weeks', () => {
    const store = memory();
    expect(loadCareer(store)).toBeNull();
    expect(saveSession(battle(true), careerStore(store))).toBe(true);
    expect(loadLast(store)).toBeNull();
    expect(loadCareer(store, Date.now() + 200 * 24 * 3600 * 1000)!.world.career!.shipId).toBe(1);
    forgetCareer(store);
    expect(loadCareer(store)).toBeNull();
  });

  it('a file is taken only when it is a career of this game', () => {
    const store = memory();
    saveSession(battle(true), careerStore(store));
    expect(readCareerFile(careerStore(store)!.getItem('')!)).not.toBeNull();
    saveSession(battle(false), careerStore(store));
    expect(readCareerFile(careerStore(store)!.getItem('')!)).toBeNull();
    for (const bad of ['', 'x', '{}', '[]', 'null']) expect(readCareerFile(bad)).toBeNull();
  });

  it('says in words how things stand', () => {
    const b = battle(true);
    const me = b.world.ships[0]!;
    expect(careerWords({ ...b, v: 2 }).at(-1)).toBe('AT PEACE WITH ALL');
    me.foes = ['spain', 'pirates'];
    expect(careerWords({ ...b, v: 2 }).at(-1)).toBe('ENEMIES: SPAIN, THE BROTHERHOOD');
    expect(careerSection(b.world, me)!.cells.map((c) => c.value)).toEqual(['PEACE', 'ENEMY', 'PEACE', 'PEACE', 'ENEMY']);
    expect(careerSection(b.world, b.world.ships[1]!)).toBeNull();
    expect(standingMessage({ type: 'standing', shipId: 1, faction: 'spain', state: 'enemy' }, 1)!.title).toBe('SPAIN IS YOUR ENEMY');
    expect(standingMessage({ type: 'standing', shipId: 2, faction: 'spain', state: 'enemy' }, 1)).toBeNull();
  });

  it('the panel fits every screen and its buttons do not touch', () => {
    for (const [w, h] of [[640, 360], [520, 240], [590, 410], [450, 226]] as const)
      for (const kept of [true, false])
        for (const sure of [true, false]) {
          const p = careerPanel(w, h, kept ? 4 : CAREER_INTRO.length + 1, kept, sure);
          expect(p.plate.y + p.plate.h).toBeLessThanOrEqual(h);
          const all = [...(kept ? [p.go, p.save] : []), p.fresh, p.load, p.back];
          for (const r of all) {
            expect(r.x).toBeGreaterThanOrEqual(p.plate.x);
            expect(r.x + r.w).toBeLessThanOrEqual(p.plate.x + p.plate.w);
            expect(r.y + r.h).toBeLessThanOrEqual(p.plate.y + p.plate.h);
          }
          for (const a of all) for (const b of all) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
        }
  });
});
