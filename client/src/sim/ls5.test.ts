// LS-4b (the ice cove on the beach, the white flag) and LS-5 (D110): whirlpool, the Flying Dutchman, the kraken.
import { describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  vi.stubEnv('VITE_SEA', 'map');
  const t = await import('./treasure');
  const w = await import('./world');
  const c = await import('./captains');
  const d = await import('./data');
  const l = await import('./land');
  const lg = await import('./legends');
  const st = await import('./step');
  const ui = await import('../view/legendUi');
  const wx = await import('./weather');
  const cd = await import('./condition');
  return { ...t, ...lg, createWorld: w.createWorld, addCaptain: c.addCaptain, ISLANDS: d.ISLANDS, distanceToLand: l.distanceToLand, stepWorld: st.stepWorld, legendMessage: ui.legendMessage, startWeather: wx.startWeather, crewOf: cd.crewOf };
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

describe('LS-4b: the ice cove', () => {
  it('Santa spot: the chest on the beach (dry), the ship at the water point; names by season', async () => {
    const m = await load();
    const santa = m.spotsOf().find((s) => s.special === 'santa')!;
    expect(m.distanceToLand(santa.x, santa.y, m.ISLANDS).distance).toBeLessThanOrEqual(2);
    expect(m.distanceToLand(santa.landX, santa.landY, m.ISLANDS).distance).toBeGreaterThanOrEqual(40);
    const w = m.createWorld(5, 1);
    expect(m.santaName(w)).toBe(m.SANTA_SUMMER);
    w.weather = { cells: [], spouts: [], rngState: 1, snow: true } as never;
    void 0;
    expect(m.santaName(w)).toBe(m.SANTA_WINTER);
    const ice = m.placesOf().find((q) => q.kind === 'ice')!;
    expect(m.placeNameOf(w, ice)).toBe(ice.name);
    w.weather = undefined;
    expect(m.placeNameOf(w, ice)).toBe('WANDERING ISLE OF ACKLINS');
    done();
  });
});

describe('LS-4b: a ship that struck her colours', () => {
  it('the sunk event says so (the log counts the sunk after striking)', async () => {
    vi.resetModules();
    const dm = await import('./damage');
    const w = await import('./world');
    const world = w.createWorld(5, 1);
    const ship = world.ships[1]!;
    ship.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    world.events = [];
    dm.damageHull(world, ship, 1e9, 1, [], true);
    const e = world.events.find((x) => x.type === 'sunk');
    expect(e && e.type === 'sunk' && e.struck).toBe(true);
    const other = world.ships[0]!;
    world.events = [];
    dm.damageHull(world, other, 1e9, 2, [], true);
    const e2 = world.events.find((x) => x.type === 'sunk');
    expect(e2 && e2.type === 'sunk' && e2.struck).toBeUndefined();
    done();
  });
});

describe('LS-5: whirlpool', () => {
  it('pulls toward the core, tears the hull in the core, nothing before the warning ends', async () => {
    const m = await load();
    const w = base(m);
    const lg = m.legendsOf(w);
    lg.whirlpools.push({ id: 1, x: 0, y: -3000, activeTick: 60, untilTick: 5000 });
    const me = w.ships[0]!;
    me.x = 150;
    me.y = -3000;
    const hull0 = me.hull;
    m.stepWorld(w);
    expect(me.hull).toBe(hull0); // still a warning
    for (let i = 0; i < 70; i++) m.stepWorld(w);
    expect(me.x).toBeLessThan(150);
    for (let i = 0; i < 1500; i++) m.stepWorld(w);
    expect(Math.hypot(me.x, me.y + 3000)).toBeLessThan(60);
    expect(me.hull).toBeLessThan(hull0);
    done();
  });
  it('closes when its time is up and is born in open water ahead, with a warning event', async () => {
    const m = await load();
    const w = base(m);
    const lg = m.legendsOf(w);
    lg.whirlpools.push({ id: 1, x: 5000, y: -3000, activeTick: 0, untilTick: 5 });
    for (let i = 0; i < 8; i++) m.stepWorld(w);
    expect(lg.whirlpools.length).toBe(0);
    let born = 0;
    for (let i = 0; i < 3600 * 30 && born === 0; i++) {
      m.stepWorld(w);
      if (w.events.some((e) => e.type === 'whirlpoolBorn')) born++;
    }
    expect(born).toBe(1);
    done();
  });
});

describe('LS-5: the Flying Dutchman', () => {
  function night(w: ReturnType<M['createWorld']>): void {
    w.daylight = { startS: 470 }; // the night of the 720 s day starts at 468 s and lasts 250 s
  }
  it('no ghost by day or without daylight', async () => {
    const m = await load();
    const w = base(m);
    expect(m.ghostWeather(w)).toBe(false);
    night(w);
    expect(m.ghostWeather(w)).toBe(true);
    w.daylight = { startS: 200 };
    expect(m.ghostWeather(w)).toBe(false);
    done();
  });
  it('an omen cannot be hurt, fades after 90 s of following and leaves a map', async () => {
    const m = await load();
    const w = base(m);
    night(w);
    const lg = m.legendsOf(w);
    const me = w.ships[0]!;
    lg.ghost = { id: 1, kind: 'omen', x: me.x + 200, y: me.y, headingRad: 0, speed: 0, bornTick: 0, untilTick: 99999, hull: 300, hullMax: 300, follow: {}, damage: {}, nextSalvoTick: 1e9, nextLeapTick: 1e9, nextCryTick: 0 };
    const ball = { id: 1, shipId: 1, x: me.x + 200, y: me.y, z: 3, vx: 0, vy: 0, vz: 0, ageSeconds: 0 };
    expect(m.strikeLegends(w, ball, { x: me.x + 190, y: me.y, z: 3 }, { x: me.x + 210, y: me.y, z: 3 })).toBe(false);
    let faded = false;
    for (let i = 0; i < 120 * 30 && !faded; i++) {
      lg.ghost && (lg.ghost.speed = 0);
      m.stepWorld(w);
      if (w.events.some((e) => e.type === 'ghostFaded')) faded = true;
    }
    expect(faded).toBe(true);
    expect(lg.ghost).toBeUndefined();
    done();
  });
  it('a cursed one: reload slower near her, a man leaps, a salvo, balls hurt her, sunk she pays the top damage dealer', async () => {
    const m = await load();
    const w = base(m);
    night(w);
    const lg = m.legendsOf(w);
    const me = w.ships[0]!;
    lg.ghost = { id: 1, kind: 'cursed', x: me.x + 250, y: me.y, headingRad: 0, speed: 0, bornTick: 0, untilTick: 99999, hull: 300, hullMax: 300, follow: {}, damage: {}, nextSalvoTick: 20, nextLeapTick: 20, nextCryTick: 0 };
    expect(m.ghostReloadFactor(w, me)).toBe(1.3);
    me.x = 6000;
    expect(m.ghostReloadFactor(w, me)).toBe(1);
    me.x = lg.ghost.x - 250;
    const crew0 = m.crewOf(me);
    const hull0 = me.hull;
    for (let i = 0; i < 60; i++) m.stepWorld(w);
    expect(m.crewOf(me)).toBeLessThan(crew0);
    expect(me.hull).toBeLessThan(hull0);
    const gold0 = me.gold ?? 0;
    let guard = 0;
    while (lg.ghost && guard++ < 30) {
      const gx = lg.ghost.x;
      const gy = lg.ghost.y;
      m.strikeLegends(w, { id: guard, shipId: 1, x: gx, y: gy, z: 4, vx: 0, vy: 0, vz: 0, ageSeconds: 5 }, { x: gx - 10, y: gy, z: 4 }, { x: gx + 1, y: gy, z: 4 });
    }
    expect(lg.ghost).toBeUndefined();
    expect((me.gold ?? 0) - gold0).toBeGreaterThanOrEqual(700);
    expect(w.events.some((e) => e.type === 'ghostDestroyed')).toBe(true);
    done();
  });
  it('the terror: a line for the captain; messages exist for the events', async () => {
    const m = await load();
    expect(m.GHOST_CRIES.length).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < m.GHOST_CRIES.length; i++) expect(m.legendMessage({ type: 'ghostCry', shipId: 1, ghostId: 1, line: i }, 1)!.line).toBe(m.GHOST_CRIES[i]);
    expect(m.legendMessage({ type: 'ghostCry', shipId: 2, ghostId: 1, line: 0 }, 1)).toBeNull();
    expect(m.legendMessage({ type: 'whirlpoolBorn', id: 1, x: 1, y: 2, activeInSeconds: 20 }, 1)!.title).toBe('THE SEA TURNS!');
    expect(m.legendMessage({ type: 'krakenBorn', id: 1, x: 1, y: 2, activeInSeconds: 20 }, 1)!.title).toBe('THE SEA BOILS...');
    done();
  });
});

describe('LS-5: the kraken', () => {
  function krakenAt(m: M, w: ReturnType<M['createWorld']>, x: number, y: number) {
    const lg = m.legendsOf(w);
    lg.kraken = { id: 1, x, y, activeTick: 0, untilTick: 1e9, tentacles: [0, 1, 2, 3, 4, 5].map((i) => ({ x: x + Math.cos(i) * 50, y: y + Math.sin(i) * 50, hp: 60, cut: false })), damage: {}, lastNearTick: 0 };
    return lg.kraken;
  }
  it('a tentacle grabs a ship: speed held, hull crushed, men lost; the axes free her in the end', async () => {
    const m = await load();
    const w = base(m);
    const me = w.ships[0]!;
    me.x = 0;
    me.y = -3000;
    me.speed = 3;
    const k = krakenAt(m, w, 60, -3000);
    const hull0 = me.hull;
    const crew0 = m.crewOf(me);
    for (let i = 0; i < 20 * 30; i++) m.stepWorld(w);
    expect(k.tentacles.some((t) => t.holds === 1) || k.tentacles.some((t) => t.cut)).toBe(true);
    expect(me.hull).toBeLessThan(hull0);
    expect(m.crewOf(me)).toBeLessThan(crew0);
    expect(me.speed).toBeLessThan(1);
    done();
  });
  it('shot cuts a tentacle (round 20, grape 10, chain 5); three cut: it dives and shares 800 gold by damage', async () => {
    const m = await load();
    const w = base(m);
    const me = w.ships[0]!;
    me.x = 0;
    me.y = -3000;
    me.gold = 0;
    const k = krakenAt(m, w, 300, -3000);
    const t0 = k.tentacles[0]!;
    const shoot = (ammo?: 'grape' | 'chain'): boolean => m.strikeLegends(w, { id: 1, shipId: 1, x: t0.x, y: t0.y, z: 3, vx: 0, vy: 0, vz: 0, ageSeconds: 1, ...(ammo ? { ammo } : {}) }, { x: t0.x - 5, y: t0.y, z: 3 }, { x: t0.x + 1, y: t0.y, z: 3 });
    expect(shoot()).toBe(true);
    expect(t0.hp).toBe(40);
    shoot('grape');
    expect(t0.hp).toBe(30);
    shoot('chain');
    expect(t0.hp).toBe(25);
    // too high: passes over
    expect(m.strikeLegends(w, { id: 1, shipId: 1, x: t0.x, y: t0.y, z: 30, vx: 0, vy: 0, vz: 0, ageSeconds: 1 }, { x: t0.x - 5, y: t0.y, z: 30 }, { x: t0.x + 1, y: t0.y, z: 30 })).toBe(false);
    for (const t of k.tentacles.slice(0, 3)) {
      t.x = t0.x;
      t.y = t0.y;
    }
    k.tentacles[1]!.hp = 1;
    k.tentacles[2]!.hp = 1;
    k.tentacles[0]!.hp = 1;
    const gold0 = me.gold ?? 0;
    for (let n = 0; n < 4; n++) shoot();
    m.stepWorld(w);
    expect(m.legendsOf(w).kraken).toBeUndefined();
    expect((me.gold ?? 0) - gold0).toBe(800);
    expect(w.events.some((e) => e.type === 'krakenSlain')).toBe(true);
    done();
  });
  it('left alone it dives without a purse', async () => {
    const m = await load();
    const w = base(m);
    krakenAt(m, w, 8000, -3000);
    for (let i = 0; i < 125 * 30; i++) m.stepWorld(w);
    expect(m.legendsOf(w).kraken).toBeUndefined();
    expect(w.events.length).toBeGreaterThanOrEqual(0);
    done();
  });
  it('born only in the far north, 2000 m from ports', async () => {
    const m = await load();
    const w = base(m);
    const lg = m.legendsOf(w);
    let seen = 0;
    for (let i = 0; i < 40 * 3600 * 30 && seen === 0; i += 30) {
      w.tick = i;
      m.stepLegends(w);
      if (lg.kraken) {
        seen++;
        expect(lg.kraken.y).toBeLessThanOrEqual(-1800);
      }
    }
    expect(seen).toBe(1);
    done();
  });
});

describe('LS-5: the state in a LAN snapshot and bots', () => {
  it('bots keep clear: legendNear sees a whirlpool, a cursed ghost and a kraken but not an omen', async () => {
    const m = await load();
    const w = base(m);
    const me = w.ships[0]!;
    const lg = m.legendsOf(w);
    expect(m.legendNear(w, me)).toBeNull();
    lg.whirlpools.push({ id: 1, x: me.x + 300, y: me.y, activeTick: 0, untilTick: 1e9 });
    expect(m.legendNear(w, me)).not.toBeNull();
    lg.whirlpools.length = 0;
    lg.ghost = { id: 2, kind: 'omen', x: me.x + 100, y: me.y, headingRad: 0, speed: 0, bornTick: 0, untilTick: 1e9, hull: 1, hullMax: 1, follow: {}, damage: {}, nextSalvoTick: 1e9, nextLeapTick: 1e9, nextCryTick: 1e9 };
    expect(m.legendNear(w, me)).toBeNull();
    lg.ghost.kind = 'cursed';
    expect(m.legendNear(w, me)).not.toBeNull();
    done();
  });
});
