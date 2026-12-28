// LS-7 (your note 18 Dec): the real Flying Dutchman (an empty black ship, a harbinger) and the curse of the hunt.
import { describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  vi.stubEnv('VITE_SEA', 'map');
  const w = await import('./world');
  const c = await import('./captains');
  const d = await import('./data');
  const lg = await import('./legends');
  const st = await import('./step');
  const ui = await import('../view/legendUi');
  const cd = await import('./condition');
  const bt = await import('./bot');
  return { ...lg, createWorld: w.createWorld, addCaptain: c.addCaptain, ISLANDS: d.ISLANDS, AMMO: d.AMMO, stepWorld: st.stepWorld, legendMessage: ui.legendMessage, legendMarks: ui.legendMarks, crewOf: cd.crewOf, newBot: bt.newBot };
}
const done = (): void => {
  vi.unstubAllEnvs();
  vi.resetModules();
};
type M = Awaited<ReturnType<typeof load>>;

function base(m: M): ReturnType<M['createWorld']> {
  const w = m.createWorld(5, 1);
  m.addCaptain(w, 1, 'ANNE', false);
  const me = w.ships[0]!;
  me.x = 0;
  me.y = -3000;
  me.speed = 0;
  w.ships[1]!.x = 40000;
  w.ships[1]!.y = 0;
  return w;
}

function put(m: M, w: ReturnType<M['createWorld']>, dx: number): NonNullable<ReturnType<typeof m.legendsOf>['dutchman']> {
  const me = w.ships[0]!;
  const lg = m.legendsOf(w);
  lg.dutchman = { id: 7, x: me.x + dx, y: me.y, headingRad: 0, speed: 0, bornTick: w.tick, untilTick: w.tick + 900 * 30, hull: 180, hullMax: 180, damage: {} };
  return lg.dutchman;
}

function shoot(m: M, w: ReturnType<M['createWorld']>, times: number): void {
  const lg = m.legendsOf(w);
  for (let i = 0; i < times && lg.dutchman; i++) {
    const d = lg.dutchman;
    m.strikeLegends(w, { id: i + 1, shipId: 1, x: d.x, y: d.y, z: 4, vx: 0, vy: 0, vz: 0, ageSeconds: 5 }, { x: d.x - 10, y: d.y, z: 4 }, { x: d.x + 1, y: d.y, z: 4 });
  }
}

describe('LS-7: the Flying Dutchman', () => {
  it('is born ahead of a human captain, never in a world without one', async () => {
    const m = await load();
    const p = { ...m.LEGENDS, dutchman: { ...m.LEGENDS.dutchman, perHour: 1e9 } };
    const w = base(m);
    w.tick = 30 * 30;
    m.stepLegends(w, m.ISLANDS, p);
    const d = m.legendsOf(w).dutchman;
    expect(d).toBeDefined();
    expect(w.events.some((e) => e.type === 'dutchmanBorn')).toBe(true);
    const me = w.ships[0]!;
    expect(Math.hypot(d!.x - me.x, d!.y - me.y)).toBeGreaterThan(800);
    const none = m.createWorld(5, 1); // no captain
    none.tick = 30 * 30;
    m.stepLegends(none, m.ISLANDS, p);
    expect(m.legendsOf(none).dutchman).toBeUndefined();
    done();
  });

  it('a lookout who sees her starts the clock; unmet she melts away without a curse', async () => {
    const m = await load();
    const w = base(m);
    const d = put(m, w, 2000);
    m.stepWorld(w);
    expect(d.metTick).toBeUndefined();
    d.x = w.ships[0]!.x + 500;
    while (w.tick % 30 !== 0) m.stepWorld(w);
    m.stepWorld(w);
    expect(d.metTick).toBeDefined();
    expect(w.events.some((e) => e.type === 'dutchmanMet')).toBe(true);
    const w2 = base(m);
    const d2 = put(m, w2, 3000);
    d2.untilTick = w2.tick + 60;
    for (let i = 0; i < 120; i++) m.stepWorld(w2);
    expect(m.legendsOf(w2).dutchman).toBeUndefined();
    expect(m.legendsOf(w2).curses ?? []).toHaveLength(0);
    done();
  });

  it('sunk in time: a map, grape x2, chain x1 and gold; twice the gold when fast', async () => {
    const m = await load();
    const w = base(m);
    const me = w.ships[0]!;
    const d = put(m, w, 300);
    d.metTick = w.tick;
    d.metBy = 1;
    const gold0 = (me.gold = 0);
    shoot(m, w, 40);
    expect(m.legendsOf(w).dutchman).toBeUndefined();
    const ev = w.events.find((e) => e.type === 'dutchmanSunk');
    expect(ev).toBeDefined();
    if (ev?.type === 'dutchmanSunk') {
      expect(ev.fast).toBe(true);
      expect(ev.gold).toBeGreaterThanOrEqual(600);
      expect(ev.grape).toBe(m.AMMO.startBroadsides.grape * 2);
      expect(me.gold! - gold0).toBe(ev.gold);
    }
    expect(me.ammoLeft!.grape).toBe(m.AMMO.startBroadsides.grape * 3);
    expect(me.ammoLeft!.chain).toBe(m.AMMO.startBroadsides.chain * 2);
    // slow: later than fastS, still in time: the plain chest
    const w2 = base(m);
    const d2 = put(m, w2, 300);
    d2.metTick = w2.tick - 100 * 30;
    d2.metBy = 1;
    shoot(m, w2, 40);
    const ev2 = w2.events.find((e) => e.type === 'dutchmanSunk');
    expect(ev2?.type === 'dutchmanSunk' && ev2.fast === false && ev2.gold <= 500).toBe(true);
    done();
  });

  it('too slow: she melts, the curse starts and outlaw warships of the other side are told where you are', async () => {
    const m = await load();
    const w = base(m);
    const me = w.ships[0]!;
    const hunter = w.ships[1]!;
    hunter.team = 1;
    me.team = 0;
    hunter.x = me.x + 5000;
    hunter.y = me.y;
    w.bots.push(m.newBot(hunter.id, -1, w));
    const bot = w.bots.find((b) => b.shipId === hunter.id)!;
    bot.renegade = true;
    bot.enemyId = -1;
    const d = put(m, w, 400);
    d.metTick = w.tick;
    d.metBy = 1;
    d.untilTick = w.tick + 1e6;
    const seen = new Set<string>();
    for (let i = 0; i < (m.LEGENDS.dutchman.graceS + 3) * 30; i++) {
      m.stepWorld(w);
      for (const e of w.events) seen.add(e.type);
      d.x = me.x + 400; // she keeps within sight (a stand-in: the sim steps her away)
    }
    expect(m.legendsOf(w).dutchman).toBeUndefined();
    expect(m.cursedBy(w, 1)).toBe(true);
    expect(seen.has('dutchmanCurse')).toBe(true);
    for (let i = 0; i < 6 * 30; i++) m.stepWorld(w);
    expect(bot.enemyId).toBe(1);
    // far away: not told
    bot.enemyId = -1;
    hunter.x = me.x + 60000;
    for (let i = 0; i < 6 * 30; i++) m.stepWorld(w);
    expect(bot.enemyId).toBe(-1);
    // the end: by time
    const c = m.legendsOf(w).curses![0]!;
    c.untilTick = w.tick + 1;
    let ended = false;
    for (let i = 0; i < 3; i++) {
      m.stepWorld(w);
      if (w.events.some((e) => e.type === 'curseEnded' && e.why === 'time')) ended = true;
    }
    expect(m.cursedBy(w, 1)).toBe(false);
    expect(ended).toBe(true);
    done();
  });

  it('the screen: the lookout, the bosun, the curse; a mark on the chart when seen', async () => {
    const m = await load();
    const w = base(m);
    const me = w.ships[0]!;
    const born = m.legendMessage({ type: 'dutchmanBorn', id: 1, x: 10, y: 10 }, 1, me);
    expect(born?.title).toBe('UNKNOWN SHIP AHEAD');
    const met = m.legendMessage({ type: 'dutchmanMet', id: 1, shipId: 1, graceSeconds: 180 }, 1, me);
    expect(met?.title).toBe('THE FLYING DUTCHMAN!');
    expect(met?.line).toContain('3 MINUTES');
    expect(m.legendMessage({ type: 'dutchmanMet', id: 1, shipId: 2, graceSeconds: 180 }, 1, me)).toBeNull();
    expect(m.legendMessage({ type: 'dutchmanCurse', shipId: 1, minutes: 10, hunters: 2 }, 1, me)?.title).toBe('THE CURSE IS ON US');
    put(m, w, 600);
    expect(m.legendMarks(w, me, false).some((k) => k.kind === 'dutchman')).toBe(true);
    expect(m.legendMarks(w, { x: 90000, y: 90000 }, false).some((k) => k.kind === 'dutchman')).toBe(false);
    // the old pale ghost is called the Drowned now
    expect(m.legendMessage({ type: 'ghostBorn', id: 1, kind: 'omen', x: 5, y: 5 }, 1, me)?.line).toContain('THE DROWNED');
    done();
  });
});
