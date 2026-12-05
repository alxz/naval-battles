// Audit and calibration of 5 Dec: boarding v2 outcomes by the strength of the two crews (bot planner on both sides).
// Before it a sloop with 60 men never took a caravel with 45, and equal crews were always thrown back; the curve is now
// "equal crews: a gamble, a clear edge: usually taken, outnumbered: thrown back".
import { describe, expect, it } from 'vitest';
import { startBoarding, stepBoarding } from './boarding';
import { newBot } from './bot';
import { SHIP_CLASSES } from './data';
import type { ShipState, World } from './types';

const Y = 3500;

function shipOf(id: number, c: string, crew: number, y = Y): ShipState {
  return { id, shipClass: c, x: 0, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[c]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false, crew };
}

type Outcome = 'capture' | 'repel' | 'part' | 'ransom' | 'none';

function fight(a: string, ca: number, d: string, cd: number, seed: number): { out: Outcome; eventsAfterEnd: number } {
  const pa = SHIP_CLASSES[a]!;
  const pd = SHIP_CLASSES[d]!;
  const w: World = { tick: 1, rngState: seed, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [shipOf(1, a, ca), shipOf(2, d, cd, Y + pa.beam / 2 + pd.beam / 2 + 5)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  startBoarding(w, w.ships[0]!, w.ships[1]!);
  let out: Outcome = 'none';
  let after = 0;
  for (let t = 0; t < 40 * 30; t++) {
    w.tick++;
    stepBoarding(w, 1 / 30);
    for (const e of w.events) {
      if (out !== 'none' && e.type === 'boardWave') after++;
      if (e.type === 'captured') out = 'capture';
      else if (e.type === 'repelled') out = 'repel';
      else if (e.type === 'parted') out = 'part';
      else if (e.type === 'ransom') out = 'ransom';
    }
    w.events.length = 0;
  }
  return { out, eventsAfterEnd: after };
}

function shares(a: string, ca: number, d: string, cd: number, n = 160): Record<Outcome, number> {
  const r: Record<Outcome, number> = { capture: 0, repel: 0, part: 0, ransom: 0, none: 0 };
  for (let s = 1; s <= n; s++) r[fight(a, ca, d, cd, s * 7919).out] += 1 / n;
  return r;
}

describe('boarding v2 calibration (5 Dec)', () => {
  it('a clear edge usually takes the ship: sloop 60 v caravel 45, brigantine 90 v sloop 32, frigate 180 v brigantine 90', () => {
    expect(shares('sloop', 60, 'caravel', 45).capture).toBeGreaterThan(0.6);
    expect(shares('brigantine', 90, 'sloop', 32).capture).toBeGreaterThan(0.85);
    expect(shares('frigate', 180, 'brigantine', 90).capture).toBeGreaterThan(0.75);
  });
  it('equal crews are a gamble: some captures, mostly thrown back', () => {
    const r = shares('sloop', 45, 'sloop', 45);
    expect(r.capture).toBeGreaterThan(0.05);
    expect(r.capture).toBeLessThan(0.4);
  });
  it('outnumbered attackers are thrown back', () => {
    expect(shares('sloop', 60, 'brigantine', 90).capture).toBeLessThan(0.1);
  });
  it('every boarding ends within the wave limit, and no wave comes after the end (the ransom bug)', () => {
    for (let s = 1; s <= 120; s++) {
      const f = fight('frigate', 180, 'brigantine', 90, s * 31);
      expect(f.out).not.toBe('none');
      expect(f.eventsAfterEnd).toBe(0);
    }
  });
});
