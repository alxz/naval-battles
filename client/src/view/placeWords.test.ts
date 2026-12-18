// LS-5b: messages tell the place by names and distances, not by coordinates.
import { describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  vi.stubEnv('VITE_SEA', 'map');
  const p = await import('./placeWords');
  const port = await import('../sim/port');
  const ui = await import('./legendUi');
  const w = await import('../sim/world');
  return { ...p, PORTS: port.PORTS, legendMarks: ui.legendMarks, createWorld: w.createWorld };
}

describe('LS-5b place words', () => {
  it('compass words: north is up the chart (-y), east is +x', async () => {
    const m = await load();
    expect(m.compassWords({ x: 0, y: 0 }, { x: 0, y: -100 })).toBe('NORTH');
    expect(m.compassWords({ x: 0, y: 0 }, { x: 100, y: 0 })).toBe('EAST');
    expect(m.compassWords({ x: 0, y: 0 }, { x: -100, y: 100 })).toBe('SOUTH-WEST');
    vi.unstubAllEnvs();
  });
  it('a point at a port is NEAR it, a point 2 km east of it says so; no coordinates in the words', async () => {
    const m = await load();
    const p = m.PORTS[0]!;
    expect(m.nearName({ x: p.x + 100, y: p.y })).toBe(`NEAR ${p.name.toUpperCase()}`);
    const far = m.nearName({ x: p.x + 2000, y: p.y });
    expect(far).toContain(p.name.toUpperCase());
    expect(far).toMatch(/EAST|NORTH|SOUTH/);
    expect(far).not.toMatch(/\d{4}/);
    vi.unstubAllEnvs();
  });
  it('whereWords from a ship: distance, side and the near name', async () => {
    const m = await load();
    const p = m.PORTS[0]!;
    const words = m.whereWords({ x: p.x - 1500, y: p.y, headingRad: 0 }, { x: p.x + 100, y: p.y });
    expect(words).toMatch(/^ABOUT 1600 M /);
    expect(words).toContain(p.name.toUpperCase());
    vi.unstubAllEnvs();
  });
  it('legend marks: a whirlpool is on the chart whatever the distance', async () => {
    const m = await load();
    const w = m.createWorld(5);
    w.legends = { whirlpools: [{ id: 1, x: 5000, y: 5000, radiusM: 100, coreM: 30, bornTick: 0, startTick: 0, untilTick: 99999 }], bornWhirl: 0, bornGhost: 0, bornKraken: 0, rngState: 1 } as never;
    const marks = m.legendMarks(w, { x: 0, y: 0 }, false);
    expect(marks.some((k) => k.x === 5000 && k.y === 5000)).toBe(true);
    vi.unstubAllEnvs();
  });
});
