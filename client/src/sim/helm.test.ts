// M4g (D106): the helmsman who goes round the land he knows.
import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { thinkAutopilot } from './autopilot';
import { AUTOPILOT, BOTS } from './data';
import { enemyNear, helmGrids, helmStep, knownIslands, lookout, maskedGrid } from './helm';
import { buildWaterGrid, lineIsOpen } from './path';
import { stepWorld } from './step';
import { STEP_SECONDS } from './time';
import { createWorld } from './world';
import type { AutoRoute, Island, World } from './types';

const square = (name: string, cx: number, cy: number, half: number, kind?: string): Island => ({
  name,
  ...(kind ? { kind } : {}),
  points: [
    { x: cx - half, y: cy - half },
    { x: cx + half, y: cy - half },
    { x: cx + half, y: cy + half },
    { x: cx - half, y: cy + half },
  ],
});

const rock = square('Rock', 0, 0, 150, 'small');
const reef = square('Edge', 2600, 0, 50, 'reef');

/** You alone at (x, y), heading east, full sail, the wind from the north (a beam reach both ways). */
function lone(x: number, y: number): World {
  const w = createWorld(7, 1);
  w.ships = w.ships.slice(0, 1);
  w.bots = [];
  const me = w.ships[0]!;
  me.x = x;
  me.y = y;
  me.headingRad = 0;
  me.sailLevel = 1;
  applyCommand(w, { type: 'setWind', fromRad: -Math.PI / 2, strength: 8 });
  return w;
}

function route(w: World, points: { x: number; y: number }[], known: string[] = []): AutoRoute {
  applyCommand(w, { type: 'setRoute', shipId: 1, points, known });
  return w.routes![0]!;
}

describe('what the helmsman knows (M4g)', () => {
  it('the reef and the port works always, other islands by name', () => {
    const pier = square('Pier', 500, 500, 10, 'structure');
    expect(knownIslands([rock, reef, pier], []).map((i) => i.name)).toEqual(['Edge', 'Pier']);
    expect(knownIslands([rock, reef, pier], ['Rock']).map((i) => i.name)).toEqual(['Rock', 'Edge', 'Pier']);
  });

  it('a grid made from island masks is the same as the bots grid of the same islands', () => {
    const isles = [rock, square('Other', 700, -400, 60)];
    const a = maskedGrid(isles, 10, 20);
    const b = buildWaterGrid(isles, 10, 20);
    expect(a.cols).toBe(b.cols);
    expect(a.rows).toBe(b.rows);
    // The same cells round the islands (the storm band at the edge of the sea is drawn a little differently: not compared).
    let diff = 0;
    let closed = 0;
    for (let r = 0; r < a.rows; r++)
      for (let c = 0; c < a.cols; c++) {
        const x = a.minX + (c + 0.5) * 10;
        const y = a.minY + (r + 0.5) * 10;
        if (Math.abs(x) > 1200 || Math.abs(y) > 1000) continue;
        const i = r * a.cols + c;
        if (a.open[i] !== b.open[i]) diff++;
        if (!a.open[i]) closed++;
      }
    expect(closed).toBeGreaterThan(900);
    expect(diff).toBe(0);
  });

  it('the lookout sees land within lookoutM, not farther', () => {
    const w = lone(-AUTOPILOT.helm.lookoutM - 150 + 100, 0); // 100 m inside the range from the rock's edge
    expect(lookout(w, w.ships[0]!, [], [rock])).toEqual(['Rock']);
    w.ships[0]!.x = -AUTOPILOT.helm.lookoutM - 150 - 100;
    expect(lookout(w, w.ships[0]!, [], [rock])).toEqual([]);
    expect(lookout(w, w.ships[0]!, ['Rock'], [rock])).toEqual([]);
  });
});

describe('the way round (M4g)', () => {
  it('round a known island: legs on open water of the real grid, ending at your point', () => {
    const w = lone(-600, 0);
    const r = route(w, [{ x: 600, y: 0 }], ['Rock']);
    const h = helmStep(w, r, w.ships[0]!, r.points[0]!, [rock], 0.1);
    expect('target' in h).toBe(true);
    expect(r.legs!.length).toBeGreaterThanOrEqual(2);
    expect(r.legs![r.legs!.length - 1]).toEqual({ x: 600, y: 0 });
    const real = helmGrids([rock], ['Rock'], 20).fine;
    let from = { x: -600, y: 0 };
    for (const pt of r.legs!) {
      expect(lineIsOpen(real, from, pt, AUTOPILOT.helm.skipM)).toBe(true);
      from = pt;
    }
  });

  it('an island he does not know: straight on, until the lookout sees it; then LAND AHEAD and a way round', () => {
    const w = lone(-2000, 0);
    const r = route(w, [{ x: 600, y: 0 }]);
    helmStep(w, r, w.ships[0]!, r.points[0]!, [rock], 0.1);
    expect(r.legs).toEqual([{ x: 600, y: 0 }]); // he does not know the rock: the straight line
    w.ships[0]!.x = -700; // the rock is now 550 m off
    w.events = [];
    helmStep(w, r, w.ships[0]!, r.points[0]!, [rock], 1);
    expect(r.known).toContain('Rock');
    expect(w.events).toContainEqual({ type: 'helm', shipId: 1, what: 'land', island: 'Rock' });
    expect(r.legs!.length).toBeGreaterThanOrEqual(2);
  });

  it('a point he cannot reach (deep in a known island): NO WAY, the helm is yours', () => {
    const big = square('Big', 0, 0, 450);
    const w = lone(-650, 0);
    const r = route(w, [{ x: 0, y: 0 }], ['Big']);
    w.events = [];
    expect(helmStep(w, r, w.ships[0]!, r.points[0]!, [big], 0.1)).toEqual({ abort: 'noWay' });
    expect(w.events).toContainEqual({ type: 'helm', shipId: 1, what: 'noWay' });
  });
});

describe('enemies (M4g)', () => {
  function withEnemy(dist: number): World {
    const w = createWorld(7, 1);
    const [me, foe] = [w.ships[0]!, w.ships[1]!];
    me.x = 0; me.y = 0; me.team = 0;
    foe.x = dist; foe.y = 0; foe.team = 1; foe.shipClass = 'brigantine';
    w.bots = [];
    delete w.sight;
    return w;
  }
  it('an enemy warship within enemyM is near; a trader, a struck ship or a friend is not', () => {
    expect(enemyNear(withEnemy(500), withEnemy(500).ships[0]!)).toBe(true);
    const far = withEnemy(AUTOPILOT.helm.enemyM + 50);
    expect(enemyNear(far, far.ships[0]!)).toBe(false);
    const t = withEnemy(300);
    t.ships[1]!.shipClass = 'fluyt';
    expect(enemyNear(t, t.ships[0]!)).toBe(false);
    const s = withEnemy(300);
    s.ships[1]!.struck = { seconds: 0 } as never;
    expect(enemyNear(s, s.ships[0]!)).toBe(false);
  });
  it('an enemy coming close does not switch the autopilot off: one note, the route stays, the sails go to enemySailsFactor (F13)', () => {
    const w = withEnemy(2000);
    const r = route(w, [{ x: -1500, y: 0 }]);
    w.routes = [r];
    w.ships[0]!.sailLevel = 1;
    expect(thinkAutopilot(w, AUTOPILOT, BOTS, []).some((c) => c.type === 'setSails')).toBe(false);
    w.ships[1]!.x = 500;
    w.events = [];
    const cmds = thinkAutopilot(w, AUTOPILOT, BOTS, []);
    expect(w.events.filter((e) => e.type === 'helm' && e.what === 'enemy')).toHaveLength(1);
    expect(w.routes).toHaveLength(1);
    const sails = cmds.find((c) => c.type === 'setSails');
    expect(sails && sails.type === 'setSails' ? sails.value : -1).toBeCloseTo(AUTOPILOT.sails * AUTOPILOT.helm.enemySailsFactor, 5);
  });
  it('the helm comes back for no way / aground only; an enemy gives a target as before', () => {
    const w = withEnemy(2000);
    const r = route(w, [{ x: -1500, y: 0 }]);
    expect('target' in helmStep(w, r, w.ships[0]!, r.points[0]!, [], 0.1)).toBe(true);
    w.ships[1]!.x = 500;
    expect('target' in helmStep(w, r, w.ships[0]!, r.points[0]!, [], 0.1)).toBe(true);
    const w2 = withEnemy(500);
    const r2 = route(w2, [{ x: -1500, y: 0 }]);
    expect('target' in helmStep(w2, r2, w2.ships[0]!, r2.points[0]!, [], 0.1)).toBe(true);
  });
});

describe('a voyage (M4g)', () => {
  it('with an island he has never seen on the straight line, the ship reaches the point without touching land', () => {
    const w = lone(-1400, 0);
    applyCommand(w, { type: 'setRoute', shipId: 1, points: [{ x: 1200, y: 0 }], known: [] });
    const tuning = { speedScale: 1, windDrift: false };
    let touched = false;
    let reached = false;
    const events: string[] = [];
    const isles = [rock]; // one array: the grids are kept per array
    for (let i = 0; i < 30 * 300 && !reached; i++) {
      w.events = [];
      for (const c of thinkAutopilot(w, AUTOPILOT, BOTS, isles)) applyCommand(w, c);
      for (const e of w.events) if (e.type === 'helm' || e.type === 'routePoint') events.push(e.type === 'helm' ? `helm ${e.what}` : 'point');
      stepWorld(w, STEP_SECONDS, tuning, isles);
      if (w.ships[0]!.aground) touched = true;
      reached = !w.routes || w.routes.length === 0;
    }
    expect(events).toContain('helm land');
    expect(events).toContain('point');
    expect(touched).toBe(false);
  });
});
