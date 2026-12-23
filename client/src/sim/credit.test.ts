import { ABANDONED } from './causes';
import { describe, expect, it } from 'vitest';
import { createArenaWorld, stepArena } from './arena';
import { CREDIT, hitWeight, sinkShares, stepCredit } from './credit';
import { SHIP_CLASSES } from './data';
import { STEP_SECONDS } from './step';

const sum = (a: { share: number }[]): number => a.reduce((t, x) => t + x.share, 0);

describe('sinkShares', () => {
  it('shares by contribution; the last ball adds its bonus; the total is one point', () => {
    const r = sinkShares({ 1: 3, 2: 1 }, 2);
    expect(sum(r)).toBeCloseTo(1, 9);
    expect(r[0]!.id).toBe(1);
    expect(r[0]!.share).toBeCloseTo(0.75 * (1 - CREDIT.lastBallShare), 9);
    expect(r[1]!.share).toBeCloseTo(0.25 * (1 - CREDIT.lastBallShare) + CREDIT.lastBallShare, 9);
  });
  it('the last ball can make the killer the top share when contributions are close', () => {
    const r = sinkShares({ 1: 1.05, 2: 1 }, 2);
    expect(r[0]!.id).toBe(2);
  });
  it('a killer with no damage in the ledger takes the whole point; no killer shares it all', () => {
    expect(sinkShares({}, 7)).toEqual([{ id: 7, share: 1 }]);
    const r = sinkShares({ 1: 2, 2: 2 }, undefined);
    expect(sum(r)).toBeCloseTo(1, 9);
    expect(r[0]!.share).toBeCloseTo(0.5, 9);
    expect(sinkShares({}, undefined)).toEqual([]);
  });
});

describe('hitWeight', () => {
  it('hull, sails and crew each count as a share of what the ship had', () => {
    const w = createArenaWorld(3);
    const ship = w.ships[0]!;
    const c = SHIP_CLASSES[ship.shipClass]!;
    expect(hitWeight(ship, c.hullPoints, 0, 0)).toBeCloseTo(CREDIT.hullWeight, 9);
    expect(hitWeight(ship, 0, c.sailPoints, 0)).toBeCloseTo(CREDIT.sailWeight, 9);
    expect(hitWeight(ship, 0, 0, c.crew)).toBeCloseTo(CREDIT.crewWeight, 9);
  });
});

describe('stepCredit', () => {
  const hit = (victim: number, by: number, hullLost: number) =>
    ({ type: 'hit', shipId: victim, byShipId: by, zone: 'hull', x: 0, y: 0, z: 1, ammo: 'round', hullLost, sailsLost: 0, crewLost: 0 }) as const;

  it('a sinking is shared by damage among enemies; a friend and the victim itself get nothing; the ledger is cleared', () => {
    const w = createArenaWorld(4);
    const [a, b, f, v] = [w.ships[0]!, w.ships[1]!, w.ships[2]!, w.ships[3]!];
    a.team = 101; b.team = 102; f.team = 101; v.team = 103;
    a.nation = 'england'; b.nation = 'spain'; f.nation = 'england'; v.nation = 'france';
    w.events = [hit(v.id, a.id, 30), hit(v.id, b.id, 10), hit(v.id, v.id, 99), hit(v.id, f.id, 20)];
    stepCredit(w);
    w.events = [{ type: 'sunk', shipId: v.id, byShipId: b.id, x: 0, y: 0 }];
    stepCredit(w);
    const ev = w.events.find((e) => e.type === 'credit');
    expect(ev && ev.type === 'credit' ? ev.shares.map((s) => s.id).sort() : []).toEqual([a.id, f.id, b.id].sort());
    expect(w.credit!.damage[v.id]).toBeUndefined();
    const total = Object.values(w.credit!.points).reduce((t, x) => t + x, 0);
    expect(total).toBeCloseTo(CREDIT.sinkPoints, 9);
  });

  it('a kill by a friend with nothing in the ledger gives no points; an abandoned hull gives none either', () => {
    const w = createArenaWorld(4);
    const [a, b, v] = [w.ships[0]!, w.ships[1]!, w.ships[2]!];
    a.team = 101; b.team = 103; v.team = 103;
    w.events = [{ type: 'sunk', shipId: v.id, byShipId: b.id, x: 0, y: 0 }];
    stepCredit(w);
    expect(w.events.some((e) => e.type === 'credit')).toBe(false);
    w.events = [{ type: 'sunk', shipId: v.id, byShipId: ABANDONED, x: 0, y: 0 }];
    stepCredit(w);
    expect(w.events.some((e) => e.type === 'credit')).toBe(false);
  });

  it('a capture by boarding is a whole point to the boarder', () => {
    const w = createArenaWorld(4);
    w.events = [{ type: 'captured', shipId: 2, byShipId: 1, retaken: false, rounds: 3, lostAttackers: 1, lostDefenders: 4, gold: 10 } as never];
    stepCredit(w);
    expect(w.credit!.points[1]).toBe(CREDIT.capturePoints);
  });

  it('the arena gives the win to the biggest contributor and a share of the points to every pilot that hurt the ship', () => {
    const w = createArenaWorld(5);
    const [a, b, v] = [w.ships[0]!, w.ships[1]!, w.ships[2]!];
    [a.nation, b.nation, v.nation] = ['england', 'france', 'spain']; // three flags: the seed may give two ships one
    a.team = 101; b.team = 102; v.team = 103;
    w.events = [hit(v.id, a.id, 60), hit(v.id, b.id, 5)];
    stepCredit(w);
    v.sunk = true;
    v.hull = 0;
    w.events = [{ type: 'sunk', shipId: v.id, byShipId: b.id, x: 0, y: 0 }];
    stepCredit(w);
    stepArena(w, STEP_SECONDS);
    const pa = w.arena!.pilots.find((p) => p.shipId === a.id)!;
    const pb = w.arena!.pilots.find((p) => p.shipId === b.id)!;
    expect(pa.wins).toBe(1);
    expect(pb.wins).toBe(0);
    expect((pa.points ?? 0) + (pb.points ?? 0)).toBeCloseTo(1, 9);
    expect(pb.points ?? 0).toBeGreaterThan(CREDIT.lastBallShare);
  });
});
