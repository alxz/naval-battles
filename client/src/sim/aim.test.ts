import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { aimBearingRel, aimSpread, arcDegOf, elevationFor, settleStep, flightTable, gunReloadLeft, leadShareOf, maxRangeM, orderAimedFire, planAimedFire, readyGuns , scatterMulOf, settleSecondsOf } from './aim';
import { ammoLeftOf } from './ammo';
import { GUNS, SHIP_CLASSES } from './data';
import { stepWorld } from './step';
import { STEP_SECONDS } from './time';
import { withPerfectGuns } from './testing';
import type { ShipState, SimEvent, World } from './types';

const sloop = SHIP_CLASSES['sloop']!;
const calm = { speedScale: 1, windDrift: false };

function ship(over: Partial<ShipState> = {}): ShipState {
  return {
    id: 1, shipClass: 'sloop', x: 0, y: 0, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0,
    aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: 264, sunk: false, battleSkill: 4, team: 1, repairing: false,
    ...over,
  };
}
function target(x: number, y: number, over: Partial<ShipState> = {}): ShipState {
  return ship({ id: 2, x, y, team: 2, headingRad: Math.PI / 2, ...over });
}
function worldWith(...ships: ShipState[]): World {
  return { tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}
function run(w: World, seconds: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    stepWorld(w, STEP_SECONDS, calm, []);
    events.push(...w.events);
  }
  return events;
}

describe('the range table', () => {
  it('grows with the elevation and its longest shot is about 200 m', () => {
    const t = flightTable(GUNS);
    expect(t.range[0]).toBeLessThan(t.range[100]!);
    expect(t.range[100]).toBeLessThan(t.range[200]!);
    expect(maxRangeM(GUNS)).toBeGreaterThan(190);
    expect(maxRangeM(GUNS)).toBeLessThan(230);
  });
  it('elevationFor and the table agree, and refuse what is out of reach', () => {
    const e = elevationFor(150, GUNS)!;
    expect(e.elevDeg).toBeGreaterThan(0);
    expect(e.elevDeg).toBeLessThan(GUNS.maxElevationDeg);
    expect(e.seconds).toBeGreaterThan(1.5);
    expect(elevationFor(maxRangeM(GUNS) + 5, GUNS)).toBeNull();
    expect(elevationFor(0, GUNS)!.elevDeg).toBe(0);
  });
});

describe('arcs and lead', () => {
  it('the arc grows with the Battle skill: broadside 30 + 1 per level, chasers 20 + 0.75', () => {
    expect(arcDegOf(ship({ battleSkill: 0 }), 'port')).toBe(30);
    expect(arcDegOf(ship({ battleSkill: 8 }), 'starboard')).toBe(38);
    expect(arcDegOf(ship({ battleSkill: 0 }), 'bow')).toBe(20);
    expect(arcDegOf(ship({ battleSkill: 8 }), 'stern')).toBe(26);
    expect(arcDegOf(ship({ battleSkill: 99 }), 'port')).toBe(38); // skill is capped at 8
  });
  it('the lead share is 0.5 + 0.05 x Battle, never above 0.9', () => {
    expect(leadShareOf(ship({ battleSkill: 0 }))).toBeCloseTo(0.5);
    expect(leadShareOf(ship({ battleSkill: 4 }))).toBeCloseTo(0.7);
    expect(leadShareOf(ship({ battleSkill: 20 }))).toBe(0.9);
  });
});

describe('planAimedFire: who can fire at a point', () => {
  it('a point abeam to starboard: only the starboard guns bear, all of them, firing parallel (GN-2)', () => {
    const plan = planAimedFire(ship(), 0, 120);
    expect(plan.side).toBe('starboard');
    expect(plan.reason).toBe('ok');
    expect(plan.guns.length).toBe(sloop.gunsPerSide);
    // GN-2: parallel fire: one direction and one elevation for every gun of the side.
    const dirs = plan.guns.map((a) => a.dirRad);
    expect(Math.max(...dirs) - Math.min(...dirs)).toBeLessThan(1e-9);
    expect(new Set(plan.guns.map((a) => a.elevDeg)).size).toBe(1);
  });
  it('a point to port never uses the starboard guns, and vice versa', () => {
    expect(planAimedFire(ship(), 0, -120).side).toBe('port');
    expect(planAimedFire(ship(), 0, 120).side).toBe('starboard');
  });
  it('a point ahead: the bow chaser fires; a point 45 deg off abeam: nobody bears (arc)', () => {
    const ahead = planAimedFire(ship(), 120, 0);
    expect(ahead.side).toBe('bow');
    expect(ahead.guns.length).toBe(sloop.bowGuns ?? 1);
    const off = planAimedFire(ship({ battleSkill: 0 }), 85, 85); // 45 deg between the bow and abeam
    expect(off.reason).toBe('arc');
    expect(off.guns.length).toBe(0);
  });
  it('a point inside the arc fires, just outside does not', () => {
    // 25 deg off abeam to starboard at 100 m: inside 30 + 4 = 34.
    const a = (65 * Math.PI) / 180; // bearing 65 deg from the bow = 25 deg from abeam
    expect(planAimedFire(ship(), 100 * Math.cos(a), 100 * Math.sin(a)).reason).toBe('ok');
    const b = (45 * Math.PI) / 180; // 45 deg off abeam
    expect(planAimedFire(ship(), 100 * Math.cos(b), 100 * Math.sin(b)).reason).not.toBe('ok');
  });
  it('out of reach: the side is found, but no gun is laid (range)', () => {
    const plan = planAimedFire(ship(), 0, 400);
    expect(plan.reason).toBe('range');
    expect(plan.guns.length).toBe(0);
  });
  it('a short crew mans fewer guns', () => {
    const plan = planAimedFire(ship({ crew: 8 }), 0, 120); // crewPerGun 4: two guns
    expect(plan.guns.length).toBe(2);
    expect(planAimedFire(ship({ crew: 2 }), 0, 120).reason).toBe('crew');
  });
  it('the ball keeps the ship speed: a ship sailing east aims the guns a little back (west of the straight line)', () => {
    const still = planAimedFire(ship(), 0, 120).guns[0]!;
    const moving = planAimedFire(ship({ speed: 10 }), 0, 120).guns[0]!;
    // Point abeam to starboard (south): direction is about +90 deg; with motion east the aim turns west (larger angle).
    expect(moving.dirRad).toBeGreaterThan(still.dirRad);
  });
  it('a moving target is led by the gunners share of its motion', () => {
    const t = target(0, 120, { speed: 8, headingRad: 0 }); // sailing east
    const led = planAimedFire(ship(), 0, 120, t).guns[0]!;
    const plain = planAimedFire(ship(), 0, 120).guns[0]!;
    expect(led.dirRad).toBeLessThan(plain.dirRad); // aimed ahead (east) of the target
  });
});

describe('orderAimedFire: per-gun reload and the shots', () => {
  it('a click fires the loaded guns; each then loads on its own, jittered', () => {
    const me = ship();
    const w = worldWith(me);
    const plan = orderAimedFire(w, me, 0, 120);
    expect(plan.guns.length).toBe(sloop.gunsPerSide);
    expect(w.pendingShots.length).toBe(sloop.gunsPerSide);
    const times = me.gunReload!.starboard!;
    expect(new Set(times.map((t) => t.toFixed(3))).size).toBeGreaterThan(1); // jitter: not all alike
    for (const t of times) {
      expect(t).toBeGreaterThan(sloop.reloadSeconds * 0.85);
      expect(t).toBeLessThan(sloop.reloadSeconds * 1.15);
    }
    expect(readyGuns(me, sloop, 'starboard')).toBe(0);
    expect(me.reloadStarboard).toBeGreaterThan(0);
  });
  it('a second click at once fires nothing (all are loading); the port side is still free', () => {
    const me = ship();
    const w = worldWith(me);
    orderAimedFire(w, me, 0, 120);
    const n = w.pendingShots.length;
    expect(orderAimedFire(w, me, 0, 120).reason).toBe('reload');
    expect(w.pendingShots.length).toBe(n);
    expect(orderAimedFire(w, me, 0, -120).reason).toBe('ok');
  });
  it('guns that are loaded again fire on the next click, the others stay silent ("when ready")', () => {
    const me = ship();
    const w = worldWith(me);
    orderAimedFire(w, me, 0, 120);
    const first = me.gunReload!.starboard!.slice();
    const earliest = Math.min(...first);
    run(w, earliest + 0.05); // only the fastest gun is loaded
    const ready = readyGuns(me, sloop, 'starboard');
    expect(ready).toBeGreaterThanOrEqual(1);
    expect(ready).toBeLessThan(sloop.gunsPerSide);
    const before = w.pendingShots.length;
    const again = orderAimedFire(w, me, 0, 120);
    expect(again.guns.length).toBe(ready);
    expect(w.pendingShots.length).toBe(before + ready);
  });
  it('a double click (volley) fires every gun in the same step; a single click ripples', () => {
    const a = ship();
    const wa = worldWith(a);
    orderAimedFire(wa, a, 0, 120, { volley: true });
    expect(new Set(wa.pendingShots.map((s) => s.tick)).size).toBe(1);
    const b = ship();
    const wb = worldWith(b);
    orderAimedFire(wb, b, 0, 120);
    expect(new Set(wb.pendingShots.map((s) => s.tick)).size).toBeGreaterThan(1);
  });
  it('the old broadside also starts every gun loading, so aimed fire cannot follow it at once', () => {
    const me = ship();
    const w = worldWith(me);
    applyCommand(w, { type: 'fire', shipId: 1, side: 'starboard' });
    expect(gunReloadLeft(me, 'starboard', 0)).toBeGreaterThan(0);
    expect(orderAimedFire(w, me, 0, 120).reason).toBe('reload');
  });
  it('the fireAt command works through applyCommand, and a sunk ship fires nothing', () => {
    const me = ship();
    const w = worldWith(me);
    applyCommand(w, { type: 'fireAt', shipId: 1, x: 0, y: 120 });
    expect(w.pendingShots.length).toBe(sloop.gunsPerSide);
    const dead = ship({ sunk: true });
    const w2 = worldWith(dead);
    applyCommand(w2, { type: 'fireAt', shipId: 1, x: 0, y: 120 });
    expect(w2.pendingShots.length).toBe(0);
  });
  it('chain shot is paid in whole broadsides: one gun clicked is a fraction', () => {
    const me = ship({ ammo: 'chain', crew: 4 }); // one gun manned
    const w = worldWith(me);
    orderAimedFire(w, me, 0, 120);
    expect(me.ammoLeft).toBeUndefined(); // 1 gun of 4: not yet a whole broadside
    expect(me.ammoCarry).toBeCloseTo(1 / SHIP_CLASSES.sloop!.gunsPerSide);
  });
  it('GN-3: round shot adds nothing to the chain owed, and a share is of the battery that fired', () => {
    const me = ship({ ammo: 'round' });
    const w = worldWith(me);
    orderAimedFire(w, me, 0, 120);
    expect(me.ammoCarry).toBeUndefined();
    me.ammo = 'chain';
    delete me.gunReload;
    const before = ammoLeftOf(me, 'chain');
    const fired = orderAimedFire(w, me, 0, 120).guns.length;
    expect(fired).toBe(SHIP_CLASSES.sloop!.gunsPerSide); // a whole broadside of chain: exactly one charge, nothing owed
    expect(ammoLeftOf(me, 'chain')).toBe(before - 1);
    expect(me.ammoCarry).toBeUndefined();
  });
});

describe('GN-2d: one gun, and less range error', () => {
  it('single fires only one gun, the one nearest the point', () => {
    const me = ship();
    const w = worldWith(me);
    const plan = orderAimedFire(w, me, 0, 120, { single: true });
    expect(plan.guns.length).toBe(1);
    expect(w.pendingShots.filter((p) => p.shipId === me.id).length).toBe(1);
    const all = planAimedFire(ship(), 0, 120);
    expect(plan.guns[0]!.seconds).toBe(Math.min(...all.guns.map((g) => g.seconds)));
  });
  it('only gunElevShare of a gun error goes into range, so the range spread shrinks', () => {
    const me = ship({ battleSkill: 4 });
    const half = aimSpread(me, 150, 1, 0.5);
    const full = aimSpread(me, 150, 1, 0.5, { ...GUNS, gunElevShare: 1 });
    expect(half.alongM).toBeLessThan(full.alongM * 0.8);
    expect(half.acrossM).toBeCloseTo(full.acrossM);
  });
});

describe('GN-3: settling and the honest scatter', () => {
  it('the guns settle in settleSecondsOf and the settling never leaves 0..1', () => {
    const me = ship({ battleSkill: 4 });
    const t = settleSecondsOf(me);
    expect(settleStep(0, t / 2, 0, me)).toBeCloseTo(0.5);
    expect(settleStep(0.9, t, 0, me)).toBe(1);
    expect(settleStep(0.1, 0, Math.PI / 2, me)).toBe(0);
    expect(settleStep(Number.NaN, t, 0, me)).toBe(1);
  });
  it('a swing of the aim costs settleLossPerDeg a degree: a slow drift little, a sweep everything', () => {
    const me = ship();
    expect(settleStep(1, 0, (1 * Math.PI) / 180, me)).toBeCloseTo(1 - GUNS.settleLossPerDeg);
    expect(settleStep(1, 0, (40 * Math.PI) / 180, me)).toBe(0);
    expect(settleStep(1, 0, -(1 * Math.PI) / 180, me)).toBeCloseTo(1 - GUNS.settleLossPerDeg); // either way
  });
  it('the bearing is measured from the bow, so a turn of the ship swings the guns', () => {
    const me = ship({ headingRad: 0 });
    const a = aimBearingRel(me, { x: 0, y: 0 }, 0, 100);
    me.headingRad = 0.2;
    expect(a - aimBearingRel(me, { x: 0, y: 0 }, 0, 100)).toBeCloseTo(0.2);
  });
  it('the scatter is long along the line of fire (range) and short across, and a hasty shot widens both', () => {
    const me = ship({ battleSkill: 0 });
    const settled = aimSpread(me, 150, 1, 0.5);
    const hasty = aimSpread(me, 150, 0, 0.5);
    expect(settled.alongM).toBeGreaterThan(settled.acrossM * 3);
    expect(hasty.alongM).toBeGreaterThan(settled.alongM * 1.5);
    expect(hasty.acrossM).toBeCloseTo(settled.acrossM * GUNS.hastyScatter, 0);
    expect(aimSpread(ship({ battleSkill: 8 }), 150, 1, 0.5).alongM).toBeLessThan(settled.alongM);
    expect(aimSpread(me, 40, 0, 0.5).alongM).toBeLessThanOrEqual(20); // point-blank: never back over the shooter
  });
  it('the shown scatter matches the balls: perfect-seed free, the spread of 400 landings is about the one sigma it shows', () => {
    const me = ship({ battleSkill: 0, crew: 200 });
    const along = aimSpread(me, 150, 1, 0).alongM;
    const w = worldWith(me);
    const ranges: number[] = [];
    for (let i = 0; i < 400; i++) {
      w.balls = [];
      w.pendingShots = [];
      delete me.gunReload;
      orderAimedFire(w, me, 0, 150, { volley: true });
      // fly the first gun's ball only
      stepWorld(w);
      const b = w.balls[0];
      if (!b) continue;
      const ball = { ...b };
      while (ball.z > 0) {
        ball.vz -= GUNS.gravity * STEP_SECONDS;
        ball.x += ball.vx * STEP_SECONDS;
        ball.y += ball.vy * STEP_SECONDS;
        ball.z += ball.vz * STEP_SECONDS;
      }
      ranges.push(ball.y);
    }
    const mean = ranges.reduce((a, b) => a + b, 0) / ranges.length;
    const sd = Math.sqrt(ranges.reduce((a, b) => a + (b - mean) ** 2, 0) / ranges.length);
    expect(ranges.length).toBeGreaterThan(300);
    expect(sd).toBeGreaterThan(along * 0.7);
    expect(sd).toBeLessThan(along * 1.3);
  });
});

describe('the shots really land on the point', () => {
  withPerfectGuns();
  it('perfect guns: the balls of a clicked salvo fall in a strip along the ship, centred on the clicked point, even while sailing (GN-2)', () => {
    for (const speed of [0, 8]) {
      const me = ship({ speed });
      const w = worldWith(me);
      orderAimedFire(w, me, 20, 110, { volley: true });
      const splashes = run(w, 4).filter((e) => e.type === 'splash') as { type: 'splash'; x: number; y: number }[];
      expect(splashes.length).toBe(sloop.gunsPerSide);
      const mx = splashes.reduce((a, s) => a + s.x, 0) / splashes.length;
      const my = splashes.reduce((a, s) => a + s.y, 0) / splashes.length;
      expect(Math.hypot(mx - 20, my - 110)).toBeLessThan(speed === 0 ? 4 : 8);
      for (const sp of splashes) {
        // The strip lies along the ship (here the x axis, the ship heads east): across it every ball is on the line of fire.
        expect(Math.abs(sp.y - my)).toBeLessThan(2.5);
        expect(Math.abs(sp.x - mx)).toBeLessThan(sloop.length);
      }
    }
  });
});

describe('GN-1: a double click calls the rippling shots in at once', () => {
  it('the volley pulls the waiting shots of the first click to this step', () => {
    const w = worldWith(ship({ shipClass: 'frigate' }));
    const me = w.ships[0]!;
    orderAimedFire(w, me, 0, 120, {});
    const waiting = w.pendingShots.filter((s) => s.tick > w.tick).length;
    expect(waiting).toBeGreaterThan(0);
    orderAimedFire(w, me, 0, 120, { volley: true });
    expect(w.pendingShots.every((s) => s.tick <= w.tick)).toBe(true);
  });
});

describe('GN-1: a bad fireAt is ignored', () => {
  it('NaN or a non-number as the point fires nothing and breaks nothing', () => {
    const w = worldWith(ship({ shipClass: 'frigate' }), target(0, 100));
    applyCommand(w, { type: 'fireAt', shipId: 1, x: Number.NaN, y: 100 });
    applyCommand(w, { type: 'fireAt', shipId: 1, x: 'a' as unknown as number, y: 100 });
    expect(w.pendingShots).toHaveLength(0);
    expect(Number.isFinite(w.ships[0]!.reloadStarboard)).toBe(true);
  });
});

describe('GN-2: hasty shots', () => {
  it('a hasty shot scatters wider than a settled one (GN-2)', () => {
    const spread = (settle: number): number => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const me = ship();
        const w = worldWith(me);
        w.rngState = seed * 977;
        orderAimedFire(w, me, 0, 120, { volley: true, settle });
        const sp = run(w, 4).filter((e) => e.type === 'splash') as { type: 'splash'; x: number; y: number }[];
        const cx = sp.reduce((a, q) => a + q.x, 0) / sp.length;
        const cy = sp.reduce((a, q) => a + q.y, 0) / sp.length;
        sum += sp.reduce((t, q) => t + Math.hypot(q.x - cx, q.y - cy - 0), 0) / sp.length + Math.hypot(cx, cy - 120);
      }
      return sum / 40;
    };
    expect(spread(0)).toBeGreaterThan(spread(1) * 1.2);
  });
});

describe('GN-2: settle time and hasty scatter', () => {
  it('more Battle skill settles faster, never below the minimum; hasty scatters wider', () => {
    const slow = settleSecondsOf(ship({ battleSkill: 0 }));
    const quick = settleSecondsOf(ship({ battleSkill: 8 }));
    expect(quick).toBeLessThan(slow);
    expect(quick).toBeGreaterThanOrEqual(0.5);
    expect(scatterMulOf(1)).toBe(1);
    expect(scatterMulOf(0)).toBeGreaterThan(1.5);
    expect(scatterMulOf(Number.NaN)).toBe(1);
  });
});
