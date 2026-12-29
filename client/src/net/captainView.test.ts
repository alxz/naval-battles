import { beforeAll, describe, expect, it, vi } from 'vitest';
import { offersFor } from '../sim/contracts';
import { PORTS } from '../sim/port';
import { sellable, tavernOffers } from '../sim/tavern';
import { beliefOf, defendersSeen } from '../sim/villageBelief';
import { landingOf, sideKey } from '../sim/villages';
import type { ShipState, SimEvent, World } from '../sim/types';
import { flagSeen, knownShips } from '../view/knownShips';
import { chartVillages } from '../view/villageUi';
import { createWorld } from '../sim/world';
import { EARS, heardBy } from './captainEars';
import { fromClocks, NOWHERE, toClocks, UNKNOWN_TEAM } from './captainView';
import { HostCore } from './lanBattle';
import { parseClientMessage } from './protocol';
import type { HostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';

vi.hoisted(() => vi.stubEnv('VITE_SEA', 'caribbean'));
beforeAll(() => void (RemoteSimulation.watchWrites = true));

/** Anna (england) and Ben (spain) with their pages. */
function sea(bots = 25, seed = 171620) {
  const core = new HostCore({ seed, side: 'renegade', bots });
  const page = (conn: number, name: string, side: 'england' | 'spain' | 'pirate') => {
    const r = core.join(conn, name, side);
    if (!r.ok) throw new Error(r.reason);
    const screen = new RemoteSimulation(createWorld(), () => undefined);
    const p = { conn, id: r.shipId, screen, text: '', events: [] as SimEvent[], take(): void {
      const text = core.snapshotFor(conn);
      if (text === null) return;
      p.text = text;
      const m = JSON.parse(text) as HostMessage;
      if (m.t === 'snap') {
        core.got(conn, m.tick);
        p.events.push(...m.events);
      }
      screen.receive(m);
    } };
    return p;
  };
  const a = page(1, 'ANNA', 'england');
  const b = page(2, 'BEN', 'spain');
  const play = (steps: number, each: () => void = () => undefined): void => {
    for (let i = 0; i < steps; i++) {
      core.step();
      a.take();
      b.take();
      each();
    }
  };
  const ship = (w: World, id: number): ShipState => w.ships.find((s) => s.id === id)!;
  return { core, w: core.world, a, b, play, ship };
}

describe('NET-1: the page of a captain holds what he sees', () => {
  it('for four minutes: the picture is the one of the whole world, and a ship out of sight is only an empty place in the list', () => {
    const { core, w, a, b, play } = sea();
    let hidden = 0;
    let seen = 0;
    play(30 * 240, () => {
      if (w.tick % 30 !== 7) return;
      for (const p of [a, b]) {
        const page = p.screen.world;
        expect(page.ships.map((s) => s.id)).toEqual(w.ships.map((s) => s.id));
        const truth = knownShips(w, p.id, false);
        const known = knownShips(page, p.id, false);
        page.ships.forEach((s, i) => {
          const real = w.ships[i]!;
          expect({ id: s.id, ...known[i]! }).toEqual({ id: real.id, ...truth[i]! });
          if (s.unseen) {
            hidden += 1;
            expect([s.x, s.gold, s.crew, s.falseFlag, s.cargo, s.homeNation]).toEqual([NOWHERE, undefined, undefined, undefined, undefined, undefined]);
          } else {
            seen += 1;
            expect(Math.hypot(s.x - real.x, s.y - real.y)).toBeLessThan(0.1);
            expect(s.falseFlag).toBeUndefined();
            if (known[i]!.level >= 3) expect(flagSeen(page, p.id, s, false)).toBe(flagSeen(w, p.id, real, false));
          }
        });
        expect(page.rngState).toBe(0);
        expect(page.sight?.every((x) => x.shipId === p.id)).toBe(true);
        expect(page.bots.every((x) => page.ships.some((s) => s.id === x.shipId && !s.unseen))).toBe(true);
        expect(chartVillages(page, page.ships.find((s) => s.id === p.id)).map((v) => [v.id, v.shown, v.men, v.guns?.length])).toEqual(chartVillages(w, w.ships.find((s) => s.id === p.id)).map((v) => [v.id, v.shown, v.men, v.guns?.length]));
      }
    });
    expect(hidden).toBeGreaterThan(seen);
    expect(seen).toBeGreaterThan(400);
    expect(core.stats.keySnapshots).toBeLessThan(40);
    expect([a.screen.resyncs, b.screen.resyncs]).toEqual([0, 0]);
  }, 300000);

  it('a false flag is the flag, and the side it says; the black one shows close by', () => {
    const { w, a, play, ship } = sea(6);
    const liar = w.ships.find((s) => s.id !== a.id && s.id !== a.screen.world.ships[0]?.id && w.bots.some((x) => x.shipId === s.id))!;
    w.bots = w.bots.filter((x) => x.shipId !== liar.id);
    Object.assign(liar, { nation: 'pirates', falseFlag: 'england', team: 5, sailLevel: 0, speed: 0, gold: 777, sunk: false });
    const me = ship(w, a.id);
    const put = (m: number): void => {
      Object.assign(me, { x: 0, y: -1500, speed: 0, sailLevel: 0 });
      Object.assign(liar, { x: m, y: -1500 });
    };
    w.sight = [];
    put(350);
    play(15, () => put(350));
    const seen = ship(a.screen.world, liar.id);
    expect([seen.nation, seen.falseFlag, seen.gold]).toEqual(['england', undefined, undefined]);
    expect(seen.team).toBe(ship(a.screen.world, a.id).team);
    expect(a.text).not.toContain('777');
    play(25, () => put(150));
    expect(ship(a.screen.world, liar.id)).toMatchObject({ nation: 'pirates', team: 5 });
  });

  it('a ship too far off to read has no flag and is nobody\'s friend', () => {
    const { w, a, play, ship } = sea(6);
    const far = w.ships.find((s) => w.bots.some((x) => x.shipId === s.id) && s.team !== ship(w, a.id).team)!;
    w.bots = [];
    const put = (): void => {
      Object.assign(ship(w, a.id), { x: 0, y: -1500, speed: 0, sailLevel: 0 });
      Object.assign(far, { x: 550, y: -1500, sunk: false, speed: 0, sailLevel: 0 });
    };
    w.sight = [];
    put();
    play(15, put);
    expect(ship(a.screen.world, far.id)).toMatchObject({ team: UNKNOWN_TEAM });
    expect(ship(a.screen.world, far.id).nation).toBeUndefined();
    expect(ship(a.screen.world, far.id).name).toBeUndefined();
  });

  it('the host reads him the boards of the port he lies in: the same as in the real world', () => {
    const { w, a, play, ship } = sea();
    const port = PORTS.findIndex((p) => p.name === 'Port Royal');
    const at = PORTS[port]!;
    let jobs = 0;
    for (let day = 0; day < 6; day++) {
      const put = (): void => void Object.assign(ship(w, a.id), { x: at.x, y: at.y, speed: 0, sailLevel: 0, sunk: false });
      w.tick += 9000;
      put();
      play(11, put);
      const page = a.screen.world;
      const me = ship(page, a.id);
      const real = ship(w, a.id);
      expect(offersFor(page, me, port)).toEqual(offersFor(w, real, port));
      expect(tavernOffers(page, port, me)).toEqual(tavernOffers(w, port, real));
      expect(sellable(page, me, at)).toEqual(sellable(w, real, at));
      jobs += offersFor(page, me, port).length;
    }
    expect(jobs).toBeGreaterThan(5);
    expect(offersFor(a.screen.world, ship(a.screen.world, a.id), (port + 1) % PORTS.length)).toEqual([]); // the board of a port far away hangs there
  });

  it('boats at a village: he knows what the landing party guesses, not how many men wait and where', () => {
    const { core, w, a, play, ship } = sea();
    const v = w.villages!.find((x) => x.owner === 'pirates' && !x.flagUp)!;
    Object.assign(v, { men: 37, treasury: 432 });
    Object.assign(ship(w, a.id), { x: v.pierX, y: v.pierY, speed: 0, sailLevel: 0, crew: 60, shipClass: 'brigantine', gold: 5 });
    core.command(1, { type: 'villageLand', shipId: a.id, villageId: v.id });
    play(3);
    const page = a.screen.world;
    const shown = page.villages!.find((x) => x.id === v.id)!;
    expect(shown).toMatchObject({ owner: 'locals', treasury: 0, men: landingOf(w, a.id)!.estimate });
    expect(shown.watch).toBeUndefined();
    const real = beliefOf(w, ship(w, a.id))!;
    expect(beliefOf(page, ship(page, a.id))).toMatchObject({ kind: real.kind, men: real.men, seen: real.seen });
    expect(page.told!.theirs).toEqual(defendersSeen(landingOf(w, a.id)!, v, real.fireAt));
  });

  it('his own village and his own papers are whole; the papers of the other captain are not there', () => {
    const { w, a, b, play, ship } = sea();
    const v = w.villages![0]!;
    Object.assign(v, { owner: sideKey(w, ship(w, a.id)), men: 21, treasury: 99, flagUp: true });
    w.tavern = { seq: 1, bought: [`${b.id}:0:0:0:treasure`], rumours: [] };
    play(2);
    expect(a.screen.world.villages![0]).toMatchObject({ men: 21, owner: v.owner });
    expect(b.screen.world.villages![0]!.men).not.toBe(21);
    expect(a.screen.world.tavern!.bought).toEqual([]);
    expect(b.screen.world.tavern!.bought).toHaveLength(1);
  });
});

describe('NET-1: what a captain hears', () => {
  it('his own news and what happens in sight; not what the bots think, nor who has seen him', () => {
    const { w, a, b } = sea(4);
    const news: SimEvent[] = [
      { type: 'sighted', shipId: b.id, otherId: a.id, level: 2, distance: 500, first: true },
      { type: 'sighted', shipId: a.id, otherId: b.id, level: 2, distance: 500, first: true },
      { type: 'targetChosen', shipId: 3, targetId: a.id, distance: 10 },
      { type: 'gunFired', shipId: 3, side: 'port', x: 9e4, y: 9e4 },
      { type: 'sunk', shipId: a.id, byShipId: 3, x: 0, y: 0 },
      { type: 'respawn', shipId: 3, x: 123, y: 456, port: 'Havana' },
      { type: 'daylight', phase: 'night' },
    ];
    w.sight = [];
    expect(heardBy(w, a.id, news)).toEqual([news[1], news[4], { type: 'respawn', shipId: 3, x: 0, y: 0 }, news[6]]);
    expect(Object.keys(EARS).length).toBeGreaterThan(150);
  });
});

describe('NET-2: small and light', () => {
  it('the wire says when a gun is loaded, the page counts the seconds', () => {
    const s = { ...createWorld().ships[0]!, reloadPort: 3.21, reloadStarboard: 0, gunReload: { port: [0, 1.5, 3.21] } };
    const back = fromClocks(toClocks(s, 1000), 1000);
    expect(back.reloadPort).toBeCloseTo(3.21, 1);
    expect(back.reloadStarboard).toBe(0);
    expect(back.gunReload!.port!.map((x) => Math.round(x * 10) / 10)).toEqual([0, 1.5, 3.2]);
    expect(fromClocks(toClocks(s, 1000), 1090).reloadPort).toBeCloseTo(0.23, 1);
    expect(JSON.stringify(toClocks({ ...s, reloadPort: 3.21 - 1 / 30 }, 1001))).toContain('"reloadPort":1097');
    expect(JSON.stringify(toClocks(s, 1000))).toContain('"reloadPort":1097');
  });

  it('less than half of what it was: under 25 KB a second for a captain in a full sea', () => {
    const { a, b, play } = sea();
    let bytes = 0;
    play(30 * 60, () => void (bytes += a.text.length + b.text.length));
    expect(bytes / 2 / 60 / 1024).toBeLessThan(25);
  });
});

describe('NET-1: the host counts how far the guns have settled', () => {
  const shot = (aimSteps: number, claim: number): number => {
    const { core, w, a, play, ship } = sea(0);
    const me = ship(w, a.id);
    Object.assign(me, { x: 0, y: -1500, headingRad: 0, speed: 0, sailLevel: 0 });
    const at = { x: 0, y: -1420 };
    if (aimSteps > 0) core.aim(1, at);
    play(aimSteps);
    core.command(1, { type: 'fireAt', shipId: a.id, ...at, settle: claim });
    core.step();
    return Math.max(...[...w.pendingShots.map((p) => p.scatterMul ?? 1)]);
  };
  it('a page that says "settled" at the first moment gets a hasty shot; who has aimed gets what he waited for', () => {
    const hasty = shot(0, 0);
    expect(shot(0, 1)).toBeGreaterThan(1 + (hasty - 1) * 0.85);
    expect(shot(90, 1)).toBeCloseTo(1, 5);
    expect(shot(90, 0)).toBeCloseTo(hasty, 5); // a hasty click stays one
  });

  it('an aim comes with a place or without one, never with half of one', () => {
    const ask = (m: object) => parseClientMessage(JSON.stringify({ t: 'aim', ...m }));
    expect(ask({})).toEqual({ ok: true, message: { t: 'aim' } });
    expect(ask({ x: 1, y: 2, targetId: 7 })).toEqual({ ok: true, message: { t: 'aim', x: 1, y: 2, targetId: 7 } });
    for (const bad of [{ x: 1 }, { x: 'a', y: 2 }, { x: 1e9, y: 0 }, { x: null, y: 1 }]) expect(ask(bad).ok).toBe(false);
  });
});
