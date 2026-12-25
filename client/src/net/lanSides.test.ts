// LAN-3: every person chooses his own side: teams, flags, ports, villages, goals; allies and enemies among people and bots.
import { describe, expect, it } from 'vitest';
import { PORTS } from '../sim/port';
import { boardingOf } from '../sim/boarding';
import { captainTeam } from '../sim/fleet';
import { allied } from '../sim/fireLine';
import { villageHostile } from '../sim/villageGuns';
import { sideKey } from '../sim/villages';
import { NET } from '../sim/data';
import { HostCore } from './lanBattle';
import { sideOfChoice } from './sideChoice';
import type { SideChoice } from './sideChoice';

function sea(...choices: SideChoice[]) {
  const main = sideOfChoice(choices[0]!);
  const core = new HostCore({ seed: 5150, side: main.side, nation: main.nation, bots: 25 });
  const ids = choices.map((c, i) => {
    const r = core.join(i + 1, `C${i}`, c);
    if (!r.ok) throw new Error(r.reason);
    return r.shipId;
  });
  const ship = (id: number) => core.world.ships.find((s) => s.id === id)!;
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds * 30; i++) core.step();
  };
  return { core, w: core.world, ids, ship, run };
}

describe('LAN-3: a side for every captain', () => {
  it('Spain, France, France: the flags, the teams and the welcome', () => {
    const t = sea('spain', 'france', 'france');
    const [a, b, c] = t.ids.map(t.ship) as [ReturnType<typeof t.ship>, ReturnType<typeof t.ship>, ReturnType<typeof t.ship>];
    expect([a.nation, b.nation, c.nation]).toEqual(['spain', 'france', 'france']);
    expect(b.team).toBe(c.team);
    expect(a.team).not.toBe(b.team);
    expect(t.core.welcome(b.id, 'C1')).toMatchObject({ side: 'navy', navyNation: 'france' });
    expect(t.core.welcome(a.id, 'C0')).toMatchObject({ side: 'navy', navyNation: 'spain' });
    expect(sideKey(t.w, a)).toBe('spain');
    expect(sideKey(t.w, b)).toBe('france');
  });

  it('the bots of a nation are friends of its captain and enemies of the others, also after some seconds', () => {
    const t = sea('spain', 'france', 'pirate');
    t.run(3);
    for (const [k, nation] of [[0, 'spain'], [1, 'france'], [2, 'pirates']] as const) {
      const me = t.ship(t.ids[k]!);
      const bots = t.w.ships.filter((s) => !t.ids.includes(s.id) && !s.prizeOf && !t.w.bots.some((q) => q.shipId === s.id && q.renegade));
      expect(bots.some((s) => s.nation === nation)).toBe(true);
      for (const s of bots) expect(s.team === me.team, `${nation} captain, ${s.nation} bot`).toBe(s.nation === nation);
      const friend = bots.find((s) => s.nation === nation)!;
      expect(allied(t.w, me, friend)).toBe(true);
    }
  });

  it('every pair of different sides is an enemy pair, whoever leads; renegades are alone', () => {
    for (const main of ['spain', 'france', 'england', 'pirate', 'renegade'] as const) {
      const t = sea(main, 'france', 'renegade', 'renegade');
      const teams = t.ids.map((id) => t.ship(id).team);
      expect(teams[2]).not.toBe(teams[3]);
      expect(teams[1] === teams[0]).toBe(main === 'france');
      for (const i of [0, 1]) for (const j of [2, 3]) expect(teams[i]).not.toBe(teams[j]);
      const botTeams = t.w.ships.filter((s) => !t.ids.includes(s.id)).map((s) => s.team);
      expect(botTeams).not.toContain(teams[2]);
      expect(captainTeam(t.w, t.ids[2]!, 'renegade', undefined)).toBe(teams[2]);
    }
  });

  it('everybody starts off a port of his own side, and nobody on top of another (the bump of 25 Dec)', () => {
    const t = sea('england', 'england', 'france', 'pirate');
    const at = t.ids.map(t.ship);
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) expect(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.y - at[j]!.y)).toBeGreaterThan(60);
    for (const s of [at[1]!, at[2]!, at[3]!]) {
      const home = PORTS.filter((p) => (s.nation === 'pirates' ? p.haven || p.owner === 'pirates' : p.owner === s.nation));
      if (home.length > 0) expect(Math.min(...home.map((p) => Math.hypot(p.x - s.x, p.y - s.y)))).toBeLessThan(500);
    }
    // two allies go down side by side and come back clear of each other
    for (const s of [at[0]!, at[1]!]) s.sunk = true;
    t.run(NET.respawnSeconds + 2);
    expect([at[0]!.sunk, at[1]!.sunk]).toEqual([false, false]);
    expect(Math.hypot(at[0]!.x - at[1]!.x, at[0]!.y - at[1]!.y)).toBeGreaterThan(40);
  });

  it('enemies board each other, allies cannot; village guns fire at the captain of another nation', () => {
    const t = sea('spain', 'france', 'spain');
    const [a, b, c] = t.ids.map(t.ship) as [ReturnType<typeof t.ship>, ReturnType<typeof t.ship>, ReturnType<typeof t.ship>];
    for (const [k, s] of [a, b, c].entries()) Object.assign(s, { x: 0 + k * 900, y: -1500, headingRad: 0, speed: 0, sailLevel: 0 });
    c.x = 0;
    c.y = -1488;
    t.core.command(1, { type: 'board', shipId: a.id, targetId: c.id });
    t.core.step();
    expect(boardingOf(t.w, a.id)).toBeUndefined();
    c.x = 1800;
    Object.assign(b, { x: a.x, y: a.y + 12, speed: 0 });
    a.speed = 0;
    t.core.command(1, { type: 'board', shipId: a.id, targetId: b.id });
    t.core.step();
    expect(boardingOf(t.w, a.id)).toBeDefined();
    const v = { ...t.w.villages![0]!, owner: 'france' };
    expect([villageHostile(t.w, v, a), villageHostile(t.w, v, b)]).toEqual([true, false]);
  });

  it('he comes back to his own ship and side; under another flag he gets a new sloop', () => {
    const t = sea('spain', 'france');
    const b = t.ship(t.ids[1]!);
    Object.assign(b, { shipClass: 'brigantine', hull: 500 });
    t.core.leave(2);
    t.run(2);
    expect(t.core.join(5, 'C1')).toMatchObject({ ok: true, shipId: b.id, reclaimed: true });
    expect([b.shipClass, b.nation, t.core.choiceByName('C1')]).toEqual(['brigantine', 'france', 'france']);
    t.core.leave(5);
    t.run(1);
    t.core.join(6, 'C1', 'england');
    expect([b.shipClass, b.nation]).toEqual(['sloop', 'england']);
    expect(b.team).not.toBe(t.ship(t.ids[0]!).team);
    expect(t.core.peopleAboard()).toEqual([{ name: 'C0', choice: 'spain' }, { name: 'C1', choice: 'england' }]);
  });

  it('without a word he sails for the side of the host, as before', () => {
    const core = new HostCore({ seed: 5150, side: 'navy', nation: 'england', bots: 6 });
    core.join(1, 'A');
    core.join(2, 'B');
    expect((core.world.captains ?? []).map((c) => [c.side, c.navy])).toEqual([['navy', 'england'], ['navy', 'england']]);
    expect(core.world.captains!.map((c) => core.world.ships.find((s) => s.id === c.shipId)!.team)).toEqual([0, 0]);
  });
});
