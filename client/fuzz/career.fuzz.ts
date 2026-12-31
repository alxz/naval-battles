// AU2-2: a career played by random orders. The world must stay whole, and a saved copy must sail on exactly like the original.
import { expect, it } from 'vitest';
import { startCareer } from '../src/sim/career';
import { startDaylight } from '../src/sim/daylight';
import { launchFleet } from '../src/sim/fleet';
import { makeFog } from '../src/sim/fog';
import { PORTS } from '../src/sim/port';
import { applySide, navyNationFor } from '../src/sim/sides';
import { Simulation } from '../src/sim/simulation';
import { startWeather } from '../src/sim/weather';
import { ENEMY_CLASS_WEIGHTS, createWorld, enemiesFor } from '../src/sim/world';
import type { Command } from '../src/sim/types';
import { crewCap } from '../src/sim/data';
import { MINUTES, SEEDS, Troubles, copy, dice, differences, setDown, troublesOf } from './lib';
import { fieldsFor } from './orders';

const ME = 1;
const STEP = 1 / 30 + 1e-9;
const STEPS = 30;
const TWIN_EVERY = 180 * STEPS;
const TWIN_FOR = 50 * STEPS;
const ASHORE_AND_AT_SEA = ['squadOrder', 'squadOrder', 'squadTemper', 'squadMen', 'squadSwap', 'setStores', 'shareOut', 'shareOut', 'governor', 'learnSkill', 'acceptContract', 'setAmmo', 'mendName', 'buyRefit', 'buyRumour', 'incident', 'diceStart', 'diceBid', 'diceCall', 'diceNext', 'board', 'fireAt', 'setRoute', 'dig', 'villageLand', 'villageAttack', 'villageRound', 'villageDeed', 'villageSiege', 'villageCrew'] as const;

/** A career as the game begins it (SeaScene.restart). */
function career(seed: number): Simulation {
  const sim = new Simulation(createWorld(seed, enemiesFor(seed, 0)));
  const w = sim.world;
  startDaylight(w, seed);
  startWeather(w, seed, true);
  w.fog = makeFog(seed);
  const navy = navyNationFor(seed);
  applySide(w.ships, [ME], 'free', navy, seed);
  w.captainSide = 'free';
  sim.tuning.speedScale = 1.15;
  const port = PORTS.find((p) => !p.haven)!;
  sim.queueCommand({ type: 'addCaptain', shipId: ME, name: 'YOU', manualBoarding: true });
  sim.queueCommand({ type: 'placeShip', shipId: ME, x: port.x, y: port.y, headingRad: 0, shipClass: 'sloop' });
  launchFleet(w, { seed, side: 'free', navy, at: port, weights: ENEMY_CLASS_WEIGHTS });
  sim.update(0.05);
  startCareer(w, w.ships[0]!);
  w.career!.xp = 130; // CR-4a: a captain who may keep a companion
  return sim;
}

it.each(SEEDS)('career, seed %i: random orders leave the world whole, and a save sails on like the game itself', (seed) => {
  const d = dice(seed * 104729);
  const troubles = new Troubles();
  const last: string[] = [];
  const sim = career(seed);
  const w = sim.world;
  const where = (): string => `seed ${seed} tick ${w.tick}, after ${last.slice(-5).join(' ; ')}`;
  const give = (type: string, more: object = {}): void => {
    const command = { type, shipId: ME, ...(type === 'newLife' ? { headingRad: 1, ...(d.yes() && w.career?.squad?.[0] ? { aboard: w.career.squad[0].shipId } : {}) } : fieldsFor(type, w, ME, d)), ...more } as unknown as Command;
    last.push(JSON.stringify(command));
    if (last.length > 12) last.shift();
    sim.queueCommand(command);
  };
  const fighting = (): boolean => w.boardings?.some((b) => b.attackerId === ME || b.defenderId === ME) ?? false;
  let twin: Simulation | null = null;
  let twinTo = 0;

  for (let t = 0; t < MINUTES * 60 * STEPS; t++) {
    const me = w.ships[0]!;
    if (!twin && t % 6 === 0) {
      if (me.sunk) d.yes(0.1) && give('newLife');
      else if (w.captains?.[0]?.prizeWindow) d.yes(0.2) && give('prizeDecision', d.yes(0.5) ? { choice: 'keep' } : {});
      else if (fighting()) give(d.yes(0.8) ? 'boardPlan' : 'boardAnswer');
      else give(d.yes(0.003) ? 'abandonContract' : d.yes(0.002) ? 'squadLeave' : d.yes(0.0001) ? 'goEasy' : d.pick(ASHORE_AND_AT_SEA));
    }
    if (!twin && t % 400 === 0 && !me.sunk && !fighting() && !w.landings?.some((l) => l.shipId === ME)) {
      const k = d.next();
      const village = d.pick(w.villages!);
      const other = d.pick(w.ships.filter((s) => !s.sunk && s.id !== ME));
      setDown(me, k < 0.4 ? d.pick(PORTS) : k < 0.6 ? { x: village.pierX, y: village.pierY } : { x: other.x + 30, y: other.y + 8 }, d);
    }
    if (!twin && t % 900 === 450 && !w.career!.squad?.length && !me.sunk && !fighting() && !w.landings?.some((l) => l.shipId === ME)) { // (with a party ashore the 40 men below would be too many when it comes back)
      // CR-4a: random orders hardly ever win a warship: put a beaten one alongside, and let the captain say what becomes of her
      const prize = w.ships.find((s) => s.id !== ME && !s.sunk && !s.prizeOf && (s.shipClass === 'sloop' || s.shipClass === 'brigantine') && !w.boardings?.some((b) => b.attackerId === s.id || b.defenderId === s.id));
      if (prize) {
        setDown(me, { x: prize.x + 40, y: prize.y + 10 }, d);
        me.crew = Math.max(me.crew ?? 0, Math.min(40, crewCap(me.shipClass))); // (a fluyt holds 18)
        prize.struck = { byShipId: ME, seconds: 0, aloneSeconds: 0 };
        w.captains![0]!.prizeWindow = { prizeId: prize.id, openedTick: w.tick };
        give('prizeDecision', { choice: 'keep' });
      }
    }
    if (!twin && t % TWIN_EVERY === TWIN_EVERY / 2) {
      // from here on both get no orders: the game, and what a save would bring back
      sim.recover();
      twin = new Simulation(copy(w));
      twin.tuning.speedScale = sim.tuning.speedScale;
      twinTo = t + TWIN_FOR;
    }
    try {
      sim.update(STEP);
    } catch (e) {
      troubles.note(`a step failed: ${(e as Error).stack?.split('\n').slice(0, 4).join(' | ')}`, where);
      sim.recover();
    }
    sim.takeEvents();
    if (twin) {
      twin.update(STEP);
      twin.takeEvents();
      if (t === twinTo) {
        const wrong = differences(copy(w), copy(twin.world));
        if (wrong.length > 0) troubles.note(`a loaded save goes another way: ${wrong.join(', ')}`, where);
        twin = null;
      }
    }
    if (t % 3 === 0) for (const what of troublesOf(w)) troubles.note(what, where);
  }
  expect(troubles.text()).toBe('');
});
