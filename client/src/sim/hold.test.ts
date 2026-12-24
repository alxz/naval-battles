// CV-1 (the decision of 23 Dec): a merchant at sea waits for her guard who fell behind, at most 3 minutes, but not close to her port.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { newBot, thinkBots } from './bot';
import { applyCommand } from './commands';
import { CONVOY, stepConvoys, stepHold } from './convoy';
import { NET, SHIP_CLASSES } from './data';
import { stepWorld } from './step';
import { createWorld } from './world';
import type { BotState, ShipState, World } from './types';

/** A leader at (0, 0) on her way to a port 9 km to the east, and her guard `behind` metres to the west. */
function pair(behind: number): { w: World; lb: BotState; gb: BotState; leader: ShipState; guard: ShipState } {
  const w = createArenaWorld(77, 12);
  w.speedScale = NET.speedScale;
  const gb = w.bots.find((b) => b.escortOf !== undefined)!;
  const guard = w.ships.find((s) => s.id === gb.shipId)!;
  const leader = w.ships.find((s) => s.id === gb.escortOf)!;
  const lb = w.bots.find((b) => b.shipId === leader.id)!;
  w.bots = [lb, gb];
  delete lb.wait;
  delete lb.caravanOf;
  Object.assign(lb, { mode: 'trade', tradeTo: { x: 9000, y: 0 } });
  gb.mode = 'trade';
  Object.assign(leader, { x: 0, y: 0 });
  Object.assign(guard, { x: -behind, y: 0, hull: SHIP_CLASSES[guard.shipClass]!.hullPoints });
  return { w, lb, gb, leader, guard };
}

describe('CV-1: a leader waits for her guard', () => {
  it('waits when the guard is far, sails on when she is back', () => {
    const { w, lb, leader, guard } = pair(CONVOY.holdFromM + 100);
    expect(stepHold(w, lb, leader)).toBe('hold');
    expect(lb.hold?.on).toBe(true);
    guard.x = -(CONVOY.holdFromM + CONVOY.holdUntilM) / 2; // between the two: she still waits
    expect(stepHold(w, lb, leader)).toBeNull();
    expect(lb.hold?.on).toBe(true);
    guard.x = -CONVOY.holdUntilM + 10;
    expect(stepHold(w, lb, leader)).toBe('sailOn');
    expect(lb.hold).toBeUndefined();
  });

  it('waits 3 minutes at most, and again only after the guard was with her', () => {
    const { w, lb, leader, guard } = pair(2000);
    let held = 0;
    for (let i = 0; i < 1000; i++) {
      stepHold(w, lb, leader);
      if (lb.hold?.on) held++;
    }
    expect(CONVOY.holdSeconds).toBe(180);
    expect(held).toBe(180);
    guard.x = -100;
    stepHold(w, lb, leader);
    guard.x = -2000;
    expect(stepHold(w, lb, leader)).toBe('hold');
  });

  it('does not wait close to her port, in a port, for a guard too far off, or while she runs from an enemy', () => {
    const near = pair(2000);
    near.lb.tradeTo = { x: CONVOY.holdNearPortM - 100, y: 0 };
    expect(stepHold(near.w, near.lb, near.leader)).toBeNull();
    const port = pair(2000);
    expect(stepHold(port.w, port.lb, port.leader, true)).toBeNull();
    const far = pair(CONVOY.holdMaxM + 100);
    expect(stepHold(far.w, far.lb, far.leader)).toBeNull();
    const run = pair(2000);
    stepHold(run.w, run.lb, run.leader);
    run.lb.mode = 'flee';
    expect(stepHold(run.w, run.lb, run.leader)).toBe('sailOn');
  });

  it('waits only at the speed of a LAN game: Solo and the arena stay as they were', () => {
    for (const scale of [undefined, 1.15]) {
      const { w, lb, leader } = pair(2000);
      if (scale === undefined) delete w.speedScale;
      else w.speedScale = scale;
      expect(stepHold(w, lb, leader)).toBeNull();
      expect(lb.hold).toBeUndefined();
    }
  });

  it('does not wait for a guard that cannot come: she goes for repair or is badly hurt', () => {
    const a = pair(2000);
    a.gb.mode = 'port';
    expect(stepHold(a.w, a.lb, a.leader)).toBeNull();
    const b = pair(2000);
    b.guard.hull *= 0.4;
    expect(stepHold(b.w, b.lb, b.leader)).toBeNull();
  });

  it('at sea: she nearly stops, the guard catches up, both sail on', () => {
    const w = createWorld(11, 2);
    w.speedScale = NET.speedScale;
    const [me, guard, trader] = [w.ships[0]!, w.ships[1]!, w.ships[2]!];
    w.fleet = { war: true } as unknown as World['fleet'];
    Object.assign(me, { x: -9000, y: 9000, sunk: true });
    Object.assign(guard, { shipClass: 'brigantine', nation: 'netherlands', team: 4, x: -1500, y: 0, headingRad: 0, speed: 6, hull: SHIP_CLASSES.brigantine!.hullPoints });
    Object.assign(trader, { shipClass: 'fluyt', nation: 'netherlands', team: 4, x: 0, y: 0, headingRad: 0, speed: 6, hull: SHIP_CLASSES.fluyt!.hullPoints });
    w.wind = { fromRad: Math.PI / 2, baseFromRad: Math.PI / 2, strength: 0.8 };
    w.bots = [newBot(guard.id, -1, w), newBot(trader.id, -1, w)];
    w.bots[0]!.escortOf = trader.id;
    Object.assign(w.bots[1]!, { mode: 'trade', tradeTo: { x: 20000, y: 0 } });
    let slowest = Infinity;
    let waited = 0;
    let back = -1;
    for (let i = 1; i <= 240 * 30; i++) {
      for (const c of thinkBots(w, [])) applyCommand(w, c);
      stepWorld(w, 1 / 30, { speedScale: NET.speedScale, windDrift: false, seaEvents: false }, []);
      if (i % 30 === 0) stepConvoys(w, []);
      if (w.bots[1]!.hold?.on) {
        waited++;
        slowest = Math.min(slowest, trader.speed);
      } else if (waited > 0 && back < 0) back = Math.hypot(guard.x - trader.x, guard.y - trader.y);
    }
    expect(slowest).toBeLessThan(3);
    expect(back).toBeLessThanOrEqual(CONVOY.holdUntilM + 1);
    expect(waited / 30).toBeLessThan(CONVOY.holdSeconds);
  });
});
