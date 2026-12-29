import { describe, expect, it } from 'vitest';
import { stepCredit } from './credit';
import { ARENA, arenaLineup, chooseTargets, noteHits, createArenaWorld, stepArena, targetScore } from './arena';
import { AMMO, ISLANDS, reefs, SHIP_CLASSES, WORLD } from './data';
import { touchesLand } from './land';
import { Simulation } from './simulation';
import { STEP_SECONDS } from './time';

describe('createArenaWorld', () => {
  it('six bots of mixed classes, each on its own side (but an escort with its trader), named and numbered, in open water and apart', () => {
    const w = createArenaWorld(42);
    expect(w.ships).toHaveLength(ARENA.bots);
    expect(new Set(w.ships.map((s) => s.team)).size).toBe(ARENA.bots - w.bots.filter((b) => b.escortOf !== undefined).length); // Squadrons: an escort shares its trader's side
    expect(new Set(w.ships.map((s) => s.shipClass)).size).toBeGreaterThanOrEqual(4);
    expect(w.bots).toHaveLength(ARENA.bots);
    expect(w.arena!.pilots.map((p) => p.number)).toEqual(Array.from({ length: ARENA.bots }, (_v, i) => i + 1));
    expect(new Set(w.arena!.pilots.map((p) => p.name)).size).toBe(ARENA.bots);
    for (const s of w.ships) {
      expect(touchesLand(s, SHIP_CLASSES[s.shipClass]!, ISLANDS)).toBe(false);
      for (const o of w.ships) if (o !== s && o.team !== s.team) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThan(400); // (an escort starts beside its trader)
    }
  });
});

describe('choosing targets', () => {
  it('targetScore: nearer is better; a badly hurt ship is worth going farther for; a crowded one less', () => {
    const w = createArenaWorld(1);
    const [a, b] = w.ships;
    const near = { ...b!, x: a!.x + 300, y: a!.y };
    const far = { ...b!, x: a!.x + 500, y: a!.y };
    expect(targetScore(a!, near, 0)).toBeLessThan(targetScore(a!, far, 0));
    const farHurt = { ...far, hull: SHIP_CLASSES[far.shipClass]!.hullPoints * 0.1 };
    expect(targetScore(a!, farHurt, 0)).toBeLessThan(targetScore(a!, near, 0));
    expect(targetScore(a!, near, 2)).toBeGreaterThan(targetScore(a!, far, 0));
  });

  it('every bot gets a target that is not itself, and says so', () => {
    const w = createArenaWorld(3);
    chooseTargets(w);
    for (const bot of w.bots) {
      expect(bot.enemyId).not.toBe(bot.shipId);
      expect(w.ships.some((s) => s.id === bot.enemyId)).toBe(true);
    }
    expect(w.events.filter((e) => e.type === 'targetChosen')).toHaveLength(ARENA.bots);
  });
});

describe('answering fire (M4-6)', () => {
  it('a shooter scores better as a target for the ship it hit', () => {
    const w = createArenaWorld(1);
    const [a, b] = w.ships;
    const far = { ...b!, x: a!.x + 500, y: a!.y };
    expect(targetScore(a!, far, 0, ARENA, true)).toBe(targetScore(a!, far, 0) - ARENA.retaliationBonusM);
  });
  it('a hit is remembered for a while; a ship waiting for a berth turns on the shooter', () => {
    const w = createArenaWorld(3);
    const victim = w.bots[0]!;
    const vs = w.ships.find((s) => s.id === victim.shipId)!;
    const shooter = w.ships.find((s) => s.id !== vs.id && s.team !== vs.team)!;
    // the shooter is close, the old target far away
    shooter.x = vs.x + 400;
    shooter.y = vs.y;
    victim.mode = 'port';
    victim.waitingBerth = true;
    w.events = [{ type: 'hit', shipId: vs.id, byShipId: shooter.id, zone: 'hull', x: 0, y: 0, z: 0, ammo: AMMO.order[0]!, hullLost: 5, sailsLost: 0, crewLost: 0 }];
    noteHits(w, 1 / 30);
    expect(victim.hitBy?.id).toBe(shooter.id);
    w.events = [];
    chooseTargets(w);
    expect(victim.enemyId).toBe(shooter.id);
    expect(victim.mode).toBe('chase');
    expect(victim.waitingBerth).toBe(false);
    noteHits(w, ARENA.retaliationSeconds + 1);
    expect(victim.hitBy).toBeUndefined();
  });
});

describe('stepArena', () => {
  it('counts every ball fired, hull hits, wins; a sunk ship comes back after respawnSeconds', () => {
    const w = createArenaWorld(5);
    w.events = [
      { type: 'gunFired', shipId: 1, side: 'port', x: 0, y: 0 },
      { type: 'gunFired', shipId: 1, side: 'port', x: 0, y: 0, ammo: 'grape', balls: 8 },
      { type: 'hit', shipId: 2, byShipId: 1, zone: 'hull', x: 0, y: 0, z: 1, ammo: 'round', hullLost: 27, sailsLost: 0, crewLost: 2 },
      { type: 'hit', shipId: 2, byShipId: 1, zone: 'rigging', x: 0, y: 0, z: 9, ammo: 'round', hullLost: 0, sailsLost: 3, crewLost: 0 },
    ];
    stepArena(w, STEP_SECONDS);
    const p1 = w.arena!.pilots[0]!;
    expect(p1.balls).toBe(9); // a grape gun fires 8 small balls
    expect(p1.hullHits).toBe(1);
    w.ships[1]!.sunk = true;
    w.ships[1]!.hull = 0;
    w.events = [{ type: 'sunk', shipId: 2, byShipId: 1, x: 0, y: 0 }];
    stepCredit(w); // MP-12: the shares of the sinking (the simulation does this between stepWorld and stepArena)
    stepArena(w, STEP_SECONDS);
    expect(p1.wins).toBe(1);
    expect(w.arena!.pilots[1]!.losses).toBe(1);
    expect(w.arena!.totalWins).toBe(1);
    for (let t = 0; t < ARENA.respawnSeconds - 1; t++) {
      w.events = [];
      stepArena(w, 1);
    }
    expect(w.ships[1]!.sunk).toBe(true);
    w.events = [];
    stepArena(w, 1.5);
    expect(w.ships[1]!.sunk).toBe(false);
    expect(w.ships[1]!.hull).toBe(SHIP_CLASSES[w.ships[1]!.shipClass]!.hullPoints);
    expect(w.events.some((e) => e.type === 'respawn' && e.shipId === 2)).toBe(true);
  });

  it('turns to peace at winsToPeace: no targets any more', () => {
    const w = createArenaWorld(6);
    const p = { ...ARENA, winsToPeace: 1 };
    chooseTargets(w, p);
    w.ships[2]!.sunk = true;
    w.ships[2]!.nation = 'england'; // MP-12b: one flag is no enemy (no win)
    w.ships[3]!.nation = 'france';
    w.events = [{ type: 'sunk', shipId: 3, byShipId: 4, x: 0, y: 0 }];
    stepCredit(w);
    stepArena(w, STEP_SECONDS, ISLANDS, p);
    expect(w.arena!.peace).toBe(true);
    expect(w.events.some((e) => e.type === 'peace')).toBe(true);
    expect(w.bots.every((b) => b.enemyId === -1)).toBe(true);
  });
});

describe('arena scenario (headless)', () => {
  it('six bots on their own: within 18 minutes they fight, sink ships and the sunk come back (7b: traders run, fights take longer)', () => {
    const sim = new Simulation(createArenaWorld(2026));
    let respawns = 0;
    for (let t = 0; t < 18 * 60 * 30; t++) {
      sim.update(STEP_SECONDS);
      respawns += sim.takeEvents().filter((e) => e.type === 'respawn').length;
    }
    const arena = sim.world.arena!;
    expect(arena.pilots.reduce((n, p) => n + p.balls, 0)).toBeGreaterThan(100);
    expect(arena.totalWins).toBeGreaterThanOrEqual(1);
    expect(respawns).toBeGreaterThanOrEqual(1);
  }, 300000);
});

describe('arena spawn on a sea that is almost all land', () => {
  const rect = (name: string, x0: number, y0: number, x1: number, y1: number) => ({
    name,
    points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
  });
  it('bots are put only in the open pocket (by the grid fallback), never on land; none is made up out of thin air', () => {
    const islands = [
      rect('N', -2900, -1990, 2900, -700),
      rect('S', -2900, 700, 2900, 1990),
      rect('W', -2900, -1990, -700, 1990),
      rect('E', 700, -1990, 2900, 1990),
      ...reefs(WORLD),
    ];
    for (let seed = 1; seed <= 30; seed++) {
      const w = createArenaWorld(seed, 6, islands);
      expect(w.ships.length).toBeGreaterThanOrEqual(1);
      expect(w.ships.length).toBe(w.arena!.pilots.length);
      for (const s of w.ships) {
        expect(touchesLand(s, SHIP_CLASSES[s.shipClass]!, islands)).toBe(false);
        expect(Math.abs(s.x)).toBeLessThan(700);
        expect(Math.abs(s.y)).toBeLessThan(700);
      }
    }
  });
  it('a sea with no open water at all gives an arena with no ships, not ships on land', () => {
    const islands = [rect('All', -2990, -1990, 2990, 1990), ...reefs(WORLD)];
    expect(createArenaWorld(1, 6, islands).ships).toHaveLength(0);
  });
});

describe('arenaLineup (M3 steps 7e, 7f)', () => {
  it('the default arena: the fixed bots first, then traders and warships in the extraBots pattern, the same for the same seed', () => {
    const a = createArenaWorld(11).ships.map((s) => s.shipClass);
    expect(a).toEqual(createArenaWorld(11).ships.map((s) => s.shipClass));
    expect(a).toHaveLength(ARENA.bots);
    expect(a.slice(0, ARENA.fixedBots)).toEqual(ARENA.classes.slice(0, ARENA.fixedBots));
    a.slice(ARENA.fixedBots).forEach((c, i) => {
      const pool = ARENA.extraBots[i % ARENA.extraBots.length] === 'trader' ? ARENA.traderClasses : ARENA.warshipClasses;
      expect(pool.includes(c)).toBe(true);
    });
  });
  it('any size from minBots to maxBots has at least 30% traders; sizes outside are kept inside', () => {
    for (let n = 1; n <= ARENA.maxBots + 4; n++) {
      for (let seed = 1; seed <= 20; seed++) {
        const w = createArenaWorld(seed);
        const line = arenaLineup(w, n);
        const size = Math.max(ARENA.minBots, Math.min(ARENA.maxBots, n));
        expect(line).toHaveLength(size);
        expect(line.filter((c) => ARENA.traderClasses.includes(c)).length).toBeGreaterThanOrEqual(Math.ceil(0.3 * size));
      }
    }
  });
});
