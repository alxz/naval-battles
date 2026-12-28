// AUD-1b: the rule errors of the audit of 23 Dec 2026 (docs/audit-aud-0-2026-12-23-en.md), one group per finding.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { createArenaWorld, stepEscapes } from './arena';
import { ABANDONED, BY_GHOST_SHIP, BY_KRAKEN, BY_WATERSPOUT, BY_WHIRLPOOL, seaCause } from './causes';
import { applyCommand } from './commands';
import { PRIZE, SHIP_CLASSES } from './data';
import { ECONOMY, newEconomy } from './economy';
import { chooseGoal } from './goals';
import { stepLifeboats } from './lifeboat';
import { PORTS } from './port';
import { applyPrizeChoice, prizeSaleGold, stepPrizes } from './prize';
import { shoreOwnerId, shorePortOf } from './shore';
import { Simulation } from './simulation';
import { WEATHER, startWeather, stepWeather } from './weather';
import { villageBears, villageGunSpots, villageOfOwner, villageOwnerId } from './villageGuns';
import { createWorld } from './world';
import { calledShip, who } from '../view/arenaLog';
import type { Command, Contract, ShipState, SimEvent, World } from './types';

const STEP = 1 / 30 + 1e-9;

/** You (ship 1, the French navy) beside a pirate that has struck to you, far from any port. */
function beaten(): { sim: Simulation; me: ShipState; foe: ShipState; run: (...c: Command[]) => SimEvent[] } {
  const w = createWorld(5150, 2);
  w.captainSide = 'navy';
  w.economy = newEconomy(PORTS.length);
  for (const m of w.economy.ports) m.treasury = 5000;
  const [me, foe] = [w.ships[0]!, w.ships[1]!];
  Object.assign(me, { x: 0, y: 0, speed: 0, headingRad: 0, nation: 'england', team: 0, gold: 0 });
  Object.assign(foe, { x: 0, y: 16, speed: 0, headingRad: 0, nation: 'pirates', team: 1, bounty: 240, gold: 100 });
  Object.assign(w.ships[2]!, { x: 4000, y: 0 });
  foe.struck = { byShipId: me.id, seconds: 0, aloneSeconds: 0 };
  applyCommand(w, { type: 'setBot', shipId: foe.id, enemyId: me.id });
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'YOU', manualBoarding: true });
  const sim = new Simulation(w);
  sim.tuning.seaEvents = true;
  const run = (...c: Command[]): SimEvent[] => {
    for (const x of c) sim.queueCommand(x);
    sim.update(STEP);
    return sim.takeEvents();
  };
  return { sim, me, foe, run };
}

describe('A5: the rules of a step hear what the commands of the step did', () => {
  it('a hunted ship that you take and scuttle ends the job as done, and each event is told once', () => {
    const { sim, me, foe, run } = beaten();
    sim.world.contracts = [{ shipId: me.id, kind: 'hunt', fromPort: 0, toPort: 0, targetId: foe.id, pay: 500, escrow: true, toName: 'X' } as unknown as Contract];
    const first = run({ type: 'board', shipId: me.id, targetId: foe.id });
    expect(first.filter((e) => e.type === 'captured')).toHaveLength(1);
    const second = run({ type: 'prizeDecision', shipId: me.id, prizeId: foe.id, choice: 'sink' });
    expect(second.filter((e) => e.type === 'sunk')).toHaveLength(1);
    expect(second.some((e) => e.type === 'contractDone')).toBe(true);
    expect(second.some((e) => e.type === 'contractFailed')).toBe(false);
  });

  it('AU2-1a: ... and so does one you send to port as a prize, or keep as your new ship', () => {
    for (const choice of ['prize', 'take'] as const) {
      const { sim, me, foe, run } = beaten();
      me.crew = SHIP_CLASSES[me.shipClass]!.crew;
      sim.world.contracts = [{ shipId: me.id, kind: 'hunt', fromPort: 0, toPort: 0, targetId: foe.id, pay: 500, escrow: true, toName: 'X' } as unknown as Contract];
      run({ type: 'board', shipId: me.id, targetId: foe.id });
      const events = run({ type: 'prizeDecision', shipId: me.id, prizeId: foe.id, choice });
      expect(events.some((e) => e.type === 'contractDone'), choice).toBe(true);
    }
  });

  it('the price on the head of an outlaw who struck before you boarded him is paid', () => {
    const { me, foe, run } = beaten();
    const events = run({ type: 'board', shipId: me.id, targetId: foe.id });
    expect(events.find((e) => e.type === 'bounty')).toMatchObject({ byShipId: me.id, gold: 240 });
    expect(me.gold).toBe(340); // his purse and his price
  });

  it('a stormed village may give a map (one in five)', () => {
    let won = 0;
    let maps = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const w = createWorld(seed, 1);
      w.captainSide = 'pirate';
      const me = w.ships[0]!;
      me.nation = 'pirates';
      applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'YOU', manualBoarding: true });
      w.villages = [{ id: 900, name: 'Test', x: me.x - 200, y: me.y, pierX: me.x, pierY: me.y, owner: 'locals', flagUp: false, men: 1, room: 180, treasury: 0 }];
      const sim = new Simulation(w);
      sim.queueCommand({ type: 'villageLand', shipId: me.id, villageId: 900 });
      sim.update(STEP);
      const before = w.treasure?.maps.length ?? 0;
      sim.queueCommand({ type: 'villageAttack', shipId: me.id, men: [9, 9, 9], means: ['fire', 'fire', 'fire'], style: 'rush' });
      sim.update(STEP);
      const seen = sim.takeEvents();
      for (let i = 0; i < 12 && w.landings?.some((l) => l.assault); i++) {
        sim.queueCommand({ type: 'villageRound', shipId: me.id, style: 'rush', help: [true, true, true], citadel: 'storm' });
        sim.update(STEP);
        seen.push(...sim.takeEvents());
      }
      if (seen.some((e) => e.type === 'villageStormed' && e.won)) {
        won++;
        maps += (w.treasure?.maps.length ?? 0) - before;
      }
    }
    expect(won).toBeGreaterThan(80);
    expect(maps / won).toBeGreaterThan(0.08);
    expect(maps / won).toBeLessThan(0.35);
  });
});

describe('B1: the guns of a village bear the same to both sides', () => {
  it('75 degrees left and right of the pier, nothing beyond', () => {
    const w = createWorld(7, 1);
    const me = w.ships[0]!;
    const v = { id: 900, name: 'Test', x: me.x - 200, y: me.y, pierX: me.x - 80, pierY: me.y, owner: 'spain', flagUp: true, men: 10, room: 180, treasury: 0 };
    const spot = villageGunSpots(v)[0]!;
    const bears: number[] = [];
    for (let deg = -180; deg < 180; deg += 5) {
      const a = (deg * Math.PI) / 180;
      if (villageBears(v, spot, { x: spot.x + Math.cos(a) * 100, y: spot.y + Math.sin(a) * 100 })) bears.push(deg);
    }
    expect(bears[0]).toBe(-75);
    expect(bears.at(-1)).toBe(75);
    expect(bears).toHaveLength(31);
  });
});

describe('B2: one number, one cause', () => {
  it('the sea, the ports and the villages never share a number', () => {
    const sea = [ABANDONED, BY_WHIRLPOOL, BY_GHOST_SHIP, BY_KRAKEN, BY_WATERSPOUT];
    expect(new Set(sea).size).toBe(sea.length);
    for (const c of sea) {
      expect(shorePortOf(c)).toBe(-1);
      expect(villageOfOwner(c)).toBe(0);
      expect(seaCause(c)).not.toBeNull();
    }
    for (let p = 0; p < PORTS.length; p++) expect(seaCause(shoreOwnerId(p))).toBeNull();
    expect(seaCause(villageOwnerId(1))).toBeNull();
  });

  it('a ship sunk by the guns of any port leaves a lifeboat; an abandoned hull leaves none', () => {
    for (const by of [...PORTS.map((_, i) => shoreOwnerId(i)), BY_KRAKEN]) {
      const w = createWorld(5150, 1);
      w.events = [{ type: 'sunk', shipId: 2, byShipId: by, x: 0, y: 0 }];
      stepLifeboats(w, 1 / 30);
      expect(w.lifeboats ?? [], String(by)).toHaveLength(1);
    }
    const w = createWorld(5150, 1);
    w.events = [{ type: 'sunk', shipId: 2, byShipId: ABANDONED, x: 0, y: 0 }];
    stepLifeboats(w, 1 / 30);
    expect(w.lifeboats ?? []).toHaveLength(0);
  });

  it('the log and the gazette name the kraken, not a fort', () => {
    const w = createWorld(5150, 1);
    expect(who(w, BY_KRAKEN)).toBe('the kraken');
    expect(calledShip(w, BY_WHIRLPOOL)).toBe('the whirlpool');
    expect(who(w, shoreOwnerId(1))).toContain(PORTS[1]!.name);
  });
});

describe('B3: moving to a prize (TAKE)', () => {
  it('debt and price go with the captain, those of the beaten one do not come; the berth in the fleet stays with the number', () => {
    const w = createWorld(5150, 1);
    const [me, prize] = [w.ships[0]!, w.ships[1]!];
    Object.assign(me, { nation: 'england', team: 0, debt: 900, debtSeen: 50, gold: 50, bounty: 60 });
    Object.assign(prize, { nation: 'pirates', shipClass: 'brigantine', bounty: 600, homeNation: 'pirates', homeClass: 'brigantine', crew: 5 });
    applyCommand(w, { type: 'setBot', shipId: prize.id, enemyId: me.id });
    expect(applyPrizeChoice(w, me, prize, 'take')).toBe(true);
    expect(me).toMatchObject({ shipClass: 'brigantine', debt: 900, debtSeen: 50, gold: 50, bounty: 60 });
    expect(me.homeNation).toBeUndefined();
    expect(prize).toMatchObject({ shipClass: 'sloop', homeNation: 'pirates', homeClass: 'brigantine' });
    expect(prize.debt).toBeUndefined();
    expect(prize.bounty).toBeUndefined();
  });

  it('a captain with a clean name does not inherit the price of the pirate he took', () => {
    const w = createWorld(5150, 1);
    const [me, prize] = [w.ships[0]!, w.ships[1]!];
    Object.assign(prize, { nation: 'pirates', bounty: 600, debt: 5 });
    applyPrizeChoice(w, me, prize, 'take');
    expect(me.bounty).toBeUndefined();
    expect(me.debt).toBeUndefined();
  });
});

describe('B4: a port pays for a prize', () => {
  const sell = (treasury: number): { treasury: number; gold: number; full: number; duties: number } => {
    const w = createWorld(5150, 1);
    w.economy = newEconomy(PORTS.length);
    const k = PORTS.findIndex((p) => !p.haven);
    const [me, prize] = [w.ships[0]!, w.ships[1]!];
    Object.assign(me, { gold: 0, nation: 'spain', crew: 45 });
    Object.assign(prize, { shipClass: 'frigate', nation: 'spain' });
    applyPrizeChoice(w, me, prize, 'prize');
    const full = prizeSaleGold(prize.prizeOf!);
    Object.assign(prize, { x: PORTS[k]!.x, y: PORTS[k]!.y });
    w.economy.ports[k]!.treasury = treasury;
    for (let i = 0; i < PRIZE.auctionArriveSeconds + PRIZE.auctionSeconds + 2; i++) stepPrizes(w, 1);
    return { treasury: w.economy.ports[k]!.treasury, gold: me.gold!, full, duties: w.economy.ports[k]!.duties ?? 0 };
  };

  it('never has more gold after buying than before; no gold comes from the air', () => {
    for (const t of [0, 100, 500, 3000, 20000]) {
      const r = sell(t);
      expect(r.treasury).toBeLessThanOrEqual(t);
      expect(r.treasury + r.gold).toBe(t);
      const paid = Math.min(r.full, Math.floor(t * ECONOMY.prizePayShare!));
      expect(r.duties).toBe(Math.round(paid * ECONOMY.saleDutyShare));
    }
  });

  it('a rich port pays the same as before: the price less the duty', () => {
    const r = sell(100000);
    expect(r.gold).toBe(r.full - Math.round(r.full * ECONOMY.saleDutyShare));
  });
});

describe('B7: a new ship', () => {
  it('has nothing of the lost one; the captain keeps his debt and the price on his head', () => {
    const w = createWorld(5150, 1);
    const me = w.ships[0]!;
    Object.assign(me, { sunk: true, hull: 0, rudder: -0.75, reloadPort: 9, reloadStarboard: 9, gunReload: { port: [5] }, boardCooldown: 60, struck: { byShipId: 2, seconds: 0, aloneSeconds: 0 }, gold: 800, debt: 300, debtSeen: 800, bounty: 120, lanterns: false, boardRopes: 0, ammoCarry: 0.5, crew: 3, sails: 1 });
    applyCommand(w, { type: 'placeShip', shipId: 1, x: 0, y: 0, headingRad: 0, shipClass: 'sloop' });
    expect(me).toMatchObject({ sunk: false, hull: SHIP_CLASSES['sloop']!.hullPoints, rudder: 0, reloadPort: 0, reloadStarboard: 0, debt: 300, bounty: 120 });
    for (const key of ['gunReload', 'boardCooldown', 'struck', 'gold', 'debtSeen', 'lanterns', 'boardRopes', 'ammoCarry', 'crew', 'sails', 'offender'] as const) expect(me[key], key).toBeUndefined();
  });
});

describe('C1: a waterspout', () => {
  it('sinks a ship when it takes the last of her hull', () => {
    const w = createWorld(9);
    startWeather(w, 9);
    w.events = [];
    const me = w.ships[0]!;
    Object.assign(me, { x: 0, y: 0, hull: SHIP_CLASSES[me.shipClass]!.hullPoints * WEATHER.spoutHull * 0.5 });
    w.weather!.spouts = [{ id: 7, x: 5, y: 0, vx: 0, vy: 0, radiusM: 25, untilTick: 99999, touched: [] }];
    stepWeather(w, 1 / 30);
    expect(me.sunk).toBe(true);
    expect(w.events.find((e) => e.type === 'sunk')).toMatchObject({ shipId: me.id, byShipId: BY_WATERSPOUT });
  });
});

describe('C2: a new goal', () => {
  it('never names a ship that is already on the bottom', () => {
    const w = createWorld(5150, 6);
    for (const s of w.ships) if (s.id > 2) s.sunk = true;
    for (let seed = 0; seed < 300; seed++) {
      const g = chooseGoal(seed, w.ships, 1)!.goal;
      if ('targetId' in g) expect(g.targetId).toBe(2);
      if (g.kind === 'sinkShips') expect(g.count).toBe(1);
    }
  });
});

describe('C7: the arena counts escapes', () => {
  it('two ships that sink in one step both start a new count', () => {
    const w: World = createArenaWorld(5150, 5);
    w.arena!.escapedFrom = [{ shipId: 1, byShipId: 3 }, { shipId: 2, byShipId: 3 }, { shipId: 4, byShipId: 3 }];
    w.events = [{ type: 'sunk', shipId: 1, byShipId: 3, x: 0, y: 0 }, { type: 'sunk', shipId: 2, byShipId: 3, x: 0, y: 0 }];
    stepEscapes(w, 1 / 30);
    expect(w.arena!.escapedFrom).toEqual([{ shipId: 4, byShipId: 3 }]);
  });
});
