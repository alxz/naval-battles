import { describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  vi.stubEnv('VITE_SEA', 'map');
  const ui = await import('./treasureUi');
  const t = await import('../sim/treasure');
  const w = await import('../sim/world');
  const c = await import('../sim/captains');
  return { ...ui, ...t, createWorld: w.createWorld, addCaptain: c.addCaptain };
}
const done = (): void => {
  vi.unstubAllEnvs();
  vi.resetModules();
};

describe('LS-4: what the screen says', () => {
  it('the dig hint reads DIG at the landing, SLOW DOWN when moving, nothing without a map', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    m.addCaptain(w, 1, 'ANNE', false);
    const me = w.ships[0]!;
    expect(m.digBoardHint(w, me, false)).toBeNull();
    const sp = m.spotsOf()[0]!;
    m.treasureOf(w).maps.push({ id: 1, shipId: 1, spot: 0, cx: sp.x, cy: sp.y, fuzzM: 300 });
    me.x = sp.landX;
    me.y = sp.landY;
    me.speed = 0;
    w.ships[1]!.x = me.x + 20000;
    expect(m.digBoardHint(w, me, false)?.label).toBe(`G: DIG AT ${sp.island}`);
    expect(m.digBoardHint(w, me, true)?.label).toBe(`THE DIG BUTTON: DIG AT ${sp.island}`);
    me.speed = 4;
    expect(m.digBoardHint(w, me, false)?.reason).toBe('fast');
    done();
  });
  it('the chart marks show your circles (the X once seen), not the maps of others; places only once found', async () => {
    const m = await load();
    const w = m.createWorld(5, 2);
    const t = m.treasureOf(w);
    const sp = m.spotsOf();
    t.maps.push({ id: 1, shipId: 1, spot: 0, cx: sp[0]!.x, cy: sp[0]!.y, fuzzM: 300, revealed: true });
    t.maps.push({ id: 2, shipId: 2, spot: 1, cx: sp[1]!.x, cy: sp[1]!.y, fuzzM: 300 });
    const mine = m.treasureMarks(w, 1);
    expect(mine.circles.length).toBe(1);
    expect(mine.circles[0]!.x).toBeCloseTo(sp[0]!.x, 3);
    expect(m.treasureMarks(w, 1, true).circles.length).toBe(2);
    expect(mine.places.length).toBe(0);
    t.known.push([1, 0]);
    expect(m.treasureMarks(w, 1).places.length).toBe(1);
    expect(m.treasureMarks(w, 2).places.length).toBe(0);
    done();
  });
  it('messages for your own events only', async () => {
    const m = await load();
    const w = m.createWorld(5, 1);
    const me = w.ships[0]!;
    const dug = { type: 'treasureDug' as const, shipId: 1, spot: 0, name: 'X', gold: 700, item: 'chain', empty: false, clue: false, ambushId: 3 };
    expect(m.treasureMessage(dug, me)?.line).toContain('700 GOLD AND A CASK OF CHAIN SHOT');
    expect(m.treasureMessage(dug, me)?.line).toContain('HEARD THE SPADES');
    expect(m.treasureMessage({ ...dug, shipId: 2 }, me)).toBeNull();
    expect(m.treasureMessage({ ...dug, empty: true, gold: 0, clue: true }, me)?.title).toBe('AN EMPTY HOLE');
    expect(m.treasureMessage({ type: 'digStop', shipId: 1, what: 'dig', why: 'enemy' }, me)?.line).toContain('ENEMY');
    done();
  });
});
