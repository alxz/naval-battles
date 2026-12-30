// NAV-2: the course that really brings a ship nearer to a goal in the wind's eye. NAV-3: all bots sail by it.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { FIGHT_STEER_M, fightHeading, newBot, steerWithTacks, thinkBots, windwardCourse } from './bot';
import { addCaptain } from './captains';
import { startCareer } from './career';
import { BOTS, SHIP_CLASSES } from './data';
import { enemyNear } from './helm';
import { Simulation } from './simulation';
import { targetSpeed } from './step';
import type { Island, ShipState, World } from './types';
import { createWorld } from './world';

const wind = { fromRad: 0, strength: 0.7 };
const shipOfClass = (shipClass: string): ShipState => ({ ...createWorld(1).ships[0]!, shipClass, hull: SHIP_CLASSES[shipClass]!.hullPoints, crew: SHIP_CLASSES[shipClass]!.crew, sailLevel: 1 });
/** Metres a second towards the goal on this heading. */
const made = (s: ShipState, heading: number, goal: number): number => targetSpeed({ ...s, headingRad: heading }, SHIP_CLASSES[s.shipClass]!, wind) * Math.cos(heading - goal);
const fresh = (): { tack: 0 | 1 | -1; tackSeconds: number } => ({ tack: 0, tackSeconds: 99 });

describe('NAV-2: windwardCourse', () => {
  it('a frigate goes straight at a goal in the wind\'s eye, much faster than on her old tacks; a sloop beats', () => {
    const frigate = shipOfClass('frigate');
    const state = fresh();
    const now = windwardCourse(0, frigate, SHIP_CLASSES.frigate!, { wind }, state, BOTS);
    expect(state.tack).toBe(0);
    expect(made(frigate, now, 0)).toBeGreaterThan(1.7 * made(frigate, steerWithTacks(0, SHIP_CLASSES.frigate!, wind, fresh(), BOTS), 0));
    const sloop = fresh();
    windwardCourse(0, shipOfClass('sloop'), SHIP_CLASSES.sloop!, { wind }, sloop, BOTS);
    expect(sloop.tack).not.toBe(0);
  });

  it('is never worse than straight ahead, for any class and any goal; she keeps her side for a while', () => {
    for (const c of ['sloop', 'brigantine', 'caravel', 'fluyt', 'frigate']) {
      const s = shipOfClass(c);
      for (let deg = 0; deg < 90; deg += 10) {
        const goal = (deg * Math.PI) / 180;
        expect(made(s, windwardCourse(goal, s, SHIP_CLASSES[c]!, { wind }, fresh(), BOTS), goal), `${c} ${deg}`).toBeGreaterThanOrEqual(made(s, goal, goal) - 1e-9);
      }
    }
    const held = { tack: 1 as const, tackSeconds: 1 };
    windwardCourse(-0.1, shipOfClass('sloop'), SHIP_CLASSES.sloop!, { wind }, held, BOTS);
    expect(held.tack).toBe(1);
  });
});

describe('NAV-3: the new course for every bot', () => {
  it('near the enemy a heading is an aim: no detour; farther off she beats', () => {
    const sloop = shipOfClass('sloop');
    const near = { tack: 1 as 0 | 1 | -1, tackSeconds: 1 };
    expect(fightHeading(0, FIGHT_STEER_M - 1, sloop, SHIP_CLASSES.sloop!, { wind }, near, BOTS)).toBe(0);
    expect(near.tack).toBe(0);
    const far = fresh();
    expect(fightHeading(0, FIGHT_STEER_M + 1, sloop, SHIP_CLASSES.sloop!, { wind }, far, BOTS)).not.toBe(0);
    expect(far.tack).not.toBe(0);
  });

  it('a shore ahead and more than a quarter of the circle to turn: she takes in sail first', () => {
    const wall: Island = { name: 'wall', points: [{ x: -3000, y: 50 }, { x: 3000, y: 50 }, { x: 3000, y: 900 }, { x: -3000, y: 900 }] };
    const sails = (islands: Island[]): number => {
      const w = createWorld(5, 1);
      const [her, foe] = w.ships as [ShipState, ShipState];
      Object.assign(her, { shipClass: 'frigate', hull: 640, crew: 150, team: 1, x: 0, y: 0, headingRad: Math.PI, speed: 9, sailLevel: 1 });
      Object.assign(foe, { shipClass: 'sloop', team: 2, x: 500, y: 0, speed: 6, sailLevel: 1, headingRad: Math.PI / 2 });
      Object.assign(w.wind, { fromRad: -Math.PI / 2, strength: 0.8, baseFromRad: -Math.PI / 2 });
      const bot = newBot(her.id, foe.id, w);
      bot.mode = 'chase';
      w.bots = [bot];
      w.tick = 2;
      const c = thinkBots(w, islands).find((x) => x.type === 'setSails');
      return c?.type === 'setSails' ? c.value : her.sailLevel;
    };
    expect(sails([])).toBe(1);
    expect(sails([wall])).toBeLessThan(0.9);
  });
});

function passage(shipClass: string): { w: World; me: ShipState; her: ShipState; run: (seconds: number) => number } {
  const w = createWorld(5, 2);
  addCaptain(w, 1, 'YOU', true);
  const [me, her] = w.ships as [ShipState, ShipState];
  startCareer(w, me);
  Object.assign(me, { shipClass, hull: SHIP_CLASSES[shipClass]!.hullPoints, crew: 72, x: -1650, y: -250, speed: 0, sailLevel: 1, headingRad: -2.6 });
  Object.assign(her, { nation: 'netherlands', team: 0, shipClass: 'frigate', hull: 547, crew: 62, gold: 0, x: -1450, y: -100, speed: 0, sailLevel: 0 });
  w.bots = [newBot(her.id, -1, w)];
  w.career!.squad = [{ shipId: her.id }];
  const sim = new Simulation(w);
  sim.tuning.speedScale = 1.15;
  sim.queueCommand({ type: 'setRoute', shipId: 1, points: [{ x: -6500, y: -2650 }] });
  const run = (seconds: number): number => {
    let most = 0;
    for (let i = 0; i < seconds * 30; i++) {
      Object.assign(w.wind, { fromRad: -Math.PI / 4, strength: 0.7 });
      sim.update(1 / 30 + 1e-9);
      most = Math.max(most, Math.hypot(me.x - her.x, me.y - her.y));
    }
    return most;
  };
  return { w, me, her, run };
}

describe('NAV-2: through the Windward Passage against the wind (the log of 30 Dec)', () => {
  it('the frigate stays with him all the way (she was 5 km behind)', () => {
    const p = passage('brigantine');
    expect(p.run(420)).toBeLessThan(700);
    expect(p.me.x).toBeLessThan(-3000);
  }, 120_000);

  it('a warship at peace does not make his helmsman ease the sails; an enemy does', () => {
    const p = passage('brigantine');
    p.w.fleet = { lost: [] } as unknown as World['fleet'];
    delete p.w.sight;
    delete p.w.career!.squad;
    Object.assign(p.her, { nation: 'england', team: 1, x: p.me.x + 200, y: p.me.y });
    expect(enemyNear(p.w, p.me)).toBe(false);
    p.me.foes = ['england'];
    expect(enemyNear(p.w, p.me)).toBe(true);
  });
});
