// AU2-1b: the two errors of the second audit that change the course of a battle (docs/audit-2-aud-0-2026-12-27-en.md): B2 and C7.
import { describe, expect, it } from 'vitest';
import { addCaptain } from './captains';
import { boardingOf, startBoarding } from './boarding';
import { ISLANDS, PRIZE, SHIP_CLASSES } from './data';
import { touchesLand } from './land';
import { salvage } from './prize';
import { addGold, goldOf } from './purse';
import { Simulation } from './simulation';
import type { ShipState, World } from './types';
import { createWorld } from './world';

const STEP = 1 / 30 + 1e-9;
const ashore = (s: ShipState): boolean => touchesLand(s, SHIP_CLASSES[s.shipClass]!, ISLANDS);

/** Two ships side by side under way, `off` metres from a point of a shore; null when one of them would begin on land. */
function pair(k: number, off: number): { w: World; a: ShipState; b: ShipState } | null {
  const w = createWorld(5, 1);
  const [a, b] = [w.ships[0]!, w.ships[1]!];
  const isle = ISLANDS[(k * 7) % ISLANDS.length]!;
  const p = isle.points[(k * 13) % isle.points.length]!;
  const angle = k * 2.399;
  Object.assign(a, { x: p.x + Math.cos(angle) * off, y: p.y + Math.sin(angle) * off, headingRad: k, speed: 2.5, team: 0, crew: 60 });
  Object.assign(b, { x: a.x + Math.cos(angle + 1.6) * 16, y: a.y + Math.sin(angle + 1.6) * 16, headingRad: k, speed: 2.5, team: 1, crew: 60 });
  if (ashore(a) || ashore(b)) return null;
  addCaptain(w, a.id, 'A', true); // both wait for their plans: the ropes hold all the time
  addCaptain(w, b.id, 'B', true);
  return startBoarding(w, a, b) ? { w, a, b } : null;
}

describe('B2: a boarding by the shore', () => {
  it('puts nobody on land; a pair that meets the shore stops there and stays together', () => {
    let fights = 0;
    let stopped = 0;
    for (let k = 0; k < 900 && fights < 60; k++) {
      const p = pair(k, 45);
      if (!p) continue;
      fights++;
      const sim = new Simulation(p.w);
      const gap = Math.hypot(p.a.x - p.b.x, p.a.y - p.b.y);
      let early = false;
      for (let i = 0; i < 20 * 30; i++) {
        sim.update(STEP);
        expect(ashore(p.a) || ashore(p.b), `pair ${k}, step ${i}`).toBe(false);
        if (i < 15 && p.a.speed === 0) early = true;
      }
      expect(boardingOf(p.w, p.a.id)).toBeDefined();
      expect(Math.abs(Math.hypot(p.a.x - p.b.x, p.a.y - p.b.y) - gap)).toBeLessThan(6);
      if (early) stopped++;
    }
    expect(fights).toBe(60);
    expect(stopped).toBeGreaterThan(0);
  });
});

describe('C7: the purse', () => {
  it('gold that comes before the first look is added to what she was born with', () => {
    const w = createWorld(5, 1);
    const twin = JSON.parse(JSON.stringify(w)) as World;
    const s = w.ships[1]!;
    delete s.gold;
    delete twin.ships[1]!.gold;
    const born = goldOf(twin, twin.ships[1]!);
    expect(born).toBeGreaterThan(0);
    addGold(w, s, 100);
    expect(s.gold).toBe(born + 100);
    addGold(w, s, 7);
    expect(s.gold).toBe(born + 107);
  });

  it('salvage of a sunk prize does not empty the purse of the winner', () => {
    const w = createWorld(5, 1);
    const [me, prize] = [w.ships[0]!, w.ships[1]!];
    delete me.gold;
    const twin = JSON.parse(JSON.stringify(w)) as World;
    const born = goldOf(twin, twin.ships[0]!);
    const got = salvage(w, me, prize).gold;
    expect(got).toBe(Math.round(SHIP_CLASSES[prize.shipClass]!.valueGold! * PRIZE.salvageGoldShare));
    expect(me.gold).toBe(born + got);
  });
});
