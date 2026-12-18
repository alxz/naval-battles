// LS-3b (your remarks of 18 Dec): lanterns by class, the lamps of ports and lighthouses, the night sight of the gunners, and the
// night storm. On the real map (ports and lighthouses are there).
import { describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  vi.stubEnv('VITE_SEA', 'map');
  const daylight = await import('./daylight');
  const port = await import('./port');
  const world = await import('./world');
  const economy = await import('./economy');
  const shore = await import('./shore');
  return { ...daylight, PORTS: port.PORTS, createWorld: world.createWorld, newEconomy: economy.newEconomy, portSees: shore.portSees };
}
const done = (): void => {
  vi.unstubAllEnvs();
  vi.resetModules();
};

describe('LS-3b: lanterns by class', () => {
  it('2 lanterns on a sloop, 3 on middle ships, 4 on a frigate; more lanterns are seen farther', async () => {
    const m = await load();
    expect(m.lanternCount('sloop')).toBe(2);
    expect(m.lanternCount('brigantine')).toBe(3);
    expect(m.lanternCount('fluyt')).toBe(3);
    expect(m.lanternCount('frigate')).toBe(4);
    expect(m.lanternFactor('sloop')).toBeCloseTo(1, 5);
    expect(m.lanternFactor('frigate')).toBeCloseTo(1.4, 5);
    const n = m.DAYLIGHT.nightLight;
    expect(m.lanternLevel(900, n, 1, m.lanternFactor('sloop'))).toBe(1);
    expect(m.lanternLevel(900, n, 1, m.lanternFactor('frigate'))).toBe(2); // a frigate's four lights show her deck from farther
    done();
  });
  it('a ship with her lanterns out is seen less at night, not by day', async () => {
    const m = await load();
    expect(m.darkShipMultiplier(1)).toBe(1);
    expect(m.darkShipMultiplier(m.DAYLIGHT.nightLight)).toBeCloseTo(m.DAYLIGHT.darkShipFactor, 5);
    done();
  });
});

describe('LS-3b: the lamps of the coast', () => {
  const NIGHT = (): number => 720 * 0.8;
  function atNight(w: { daylight?: { startS: number }; tick: number }, clock = NIGHT()): void {
    w.daylight = { startS: 0 };
    w.tick = Math.round(clock * 30);
  }
  it('big towns burn at night, small towns and villages never, by day nobody', async () => {
    const m = await load();
    const w = m.createWorld(1);
    atNight(w);
    const lamps = m.computeLamps(w);
    m.PORTS.forEach((p, i) => {
      const size = m.portSize(i);
      if (size === 'large') expect(lamps.ports[i], p.name).toBe(1);
      if (size === 'small') expect(lamps.ports[i], p.name).toBe(0);
    });
    expect(m.PORTS.some((_, i) => m.portSize(i) === 'large')).toBe(true);
    expect(lamps.houses.every((l) => l === 1)).toBe(true);
    w.tick = Math.round(720 * 0.3 * 30); // noon
    const day = m.computeLamps(w);
    expect(day.ports.every((l) => l === 0) && day.houses.every((l) => l === 0)).toBe(true);
    done();
  });
  it('a poor port puts its lamp out; a middle town short of gold burns only at the deep night', async () => {
    const m = await load();
    const w = m.createWorld(1);
    w.economy = m.newEconomy(m.PORTS.length);
    const big = m.PORTS.findIndex((_, i) => m.portSize(i) === 'large');
    const mid = m.PORTS.findIndex((_, i) => m.portSize(i) === 'medium');
    w.economy.ports[big]!.treasury = 100; // poor
    w.economy.ports[mid]!.treasury = 600; // short
    atNight(w);
    expect(m.computeLamps(w).ports[big]).toBe(0);
    expect(m.computeLamps(w).ports[mid]).toBe(m.DAYLIGHT.dimLampLevel);
    atNight(w, 720 * 0.6); // the evening: the dim lamp is not lit yet
    expect(m.computeLamps(w).ports[mid]).toBe(0);
    w.economy.ports[mid]!.treasury = 3000;
    expect(m.computeLamps(w).ports[mid]).toBe(1);
    done();
  });
  it('a lit lamp keeps the sight of its water; an unlit port is dark water', async () => {
    const m = await load();
    const w = m.createWorld(1);
    atNight(w);
    const big = m.PORTS.findIndex((_, i) => m.portSize(i) === 'large');
    const p = m.PORTS[big]!;
    const lamps = m.computeLamps(w);
    expect(m.visibilityAt(m.DAYLIGHT.nightLight, p.x, p.y, lamps)).toBeCloseTo(m.DAYLIGHT.litPlaceVisibility, 5);
    const out = { ports: lamps.ports.map(() => 0), houses: lamps.houses.map(() => 0) };
    expect(m.visibilityAt(m.DAYLIGHT.nightLight, p.x, p.y, out)).toBeCloseTo(m.DAYLIGHT.nightVisibility, 5);
    done();
  });
});

describe('LS-3b: the guns of a port at night', () => {
  it('a big town reaches farther by day and less at night; with its lamp out it reaches least', async () => {
    const m = await load();
    const w = m.createWorld(1);
    const big = m.PORTS.findIndex((_, i) => m.portSize(i) === 'large');
    expect(m.shoreReachFactor(w, big)).toBe(1); // no daylight in the world: the plain law range
    w.daylight = { startS: 0 };
    w.tick = Math.round(720 * 0.8 * 30);
    w.lamps = m.computeLamps(w);
    const lit = m.shoreReachFactor(w, big);
    expect(lit).toBeCloseTo(m.DAYLIGHT.shoreReachNight.full!, 5);
    w.lamps = { ports: w.lamps.ports.map(() => 0), houses: w.lamps.houses };
    expect(m.shoreReachFactor(w, big)).toBeLessThan(lit);
    w.tick = Math.round(720 * 0.3 * 30);
    w.lamps = m.computeLamps(w);
    expect(m.shoreReachFactor(w, big)).toBeGreaterThan(1);
    done();
  });
  it('a ship that put her lanterns out passes a town unseen where a lit one is seen', async () => {
    const m = await load();
    const w = m.createWorld(1);
    const big = m.PORTS.findIndex((_, i) => m.portSize(i) === 'large');
    const port = m.PORTS[big]!;
    w.daylight = { startS: 0 };
    w.tick = Math.round(720 * 0.8 * 30);
    w.lamps = { ports: m.PORTS.map(() => 0), houses: [] }; // the town is dark
    const ship = w.ships[0]!;
    ship.shipClass = 'sloop';
    ship.x = port.x + 380;
    ship.y = port.y;
    ship.lanterns = false;
    expect(m.portSees(w, port, ship)).toBe(false); // dark ship, dark town, 380 m: she passes
    ship.lanterns = true;
    expect(m.portSees(w, port, ship)).toBe(true); // lit: her deck shows at 650 m
    w.tick = Math.round(720 * 0.3 * 30); // by day both are seen
    ship.lanterns = false;
    expect(m.portSees(w, port, ship)).toBe(true);
    done();
  });
});

describe('LS-3b: a landing at night', () => {
  it('the garrison is worth less at night, as usual by day', async () => {
    const m = await load();
    const w = m.createWorld(1);
    expect(m.nightStormFactor(w)).toBe(1);
    w.daylight = { startS: 0 };
    w.tick = Math.round(720 * 0.8 * 30);
    expect(m.nightStormFactor(w)).toBeCloseTo(m.DAYLIGHT.nightStormDefence, 5);
    w.tick = Math.round(720 * 0.3 * 30);
    expect(m.nightStormFactor(w)).toBe(1);
    done();
  });
});
