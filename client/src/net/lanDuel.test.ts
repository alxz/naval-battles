// LAN-2: two people on their own sides: a boarding and a broadside between them through the real host.
import { describe, expect, it } from 'vitest';
import type { AttackPlan } from '../sim/types';
import { NET } from '../sim/data';
import { boardingOf, startBoarding } from '../sim/boarding';
import { mendOrder, wound } from '../sim/wounds';
import { createWorld } from '../sim/world';
import { HostCore } from './lanBattle';
import type { HostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';

const attack: AttackPlan = { ropes: 3, boarders: 30, snipers: 4, holders: 3, style: 'rush', grape: false, grenades: false, armour: false, rum: false };

function duel() {
  const core = new HostCore({ seed: 4242, side: 'renegade', bots: 0 });
  const a = core.join(1, 'ANNA');
  const b = core.join(2, 'BORIS');
  if (!a.ok || !b.ok) throw new Error('not joined');
  const [anna, boris] = [a.shipId, b.shipId].map((id) => core.world.ships.find((s) => s.id === id)!) as [typeof core.world.ships[number], typeof core.world.ships[number]];
  const events: string[] = [];
  const wires: string[] = [];
  const play = (steps: number): void => {
    for (let i = 0; i < steps; i++) {
      core.step();
      events.push(...core.world.events.map((e) => e.type));
      if (core.snapshotDue()) wires.push(core.snapshot());
    }
  };
  // open water, away from any port
  Object.assign(anna, { x: 0, y: -1500, headingRad: 0, speed: 0, sailLevel: 0, crew: 50, shipClass: 'brigantine', hull: 600, aground: false });
  Object.assign(boris, { x: 0, y: -1488, headingRad: 0, speed: 0, sailLevel: 0, crew: 40, shipClass: 'brigantine', hull: 600, aground: false });
  return { core, anna, boris, play, events, wires };
}

describe('LAN-2: a boarding between two people', () => {
  it('both plan in secret, the wave comes when both are ready', () => {
    const t = duel();
    t.core.command(1, { type: 'board', shipId: t.anna.id, targetId: t.boris.id });
    t.play(3);
    const b = boardingOf(t.core.world, t.boris.id)!;
    expect(b).toBeDefined();
    t.core.command(1, { type: 'boardPlan', shipId: t.anna.id, plan: { ...attack, style: 'rush' } });
    t.play(30);
    expect(b.round).toBe(0); // Boris still thinks
    expect(/"attPlan":\{[^}]*style/.test(t.wires.join(''))).toBe(false);
    t.core.command(2, { type: 'boardPlan', shipId: t.boris.id, plan: { line1: 30, line2: 5, snipers: 3, cutters: 2, style: 'volley', nets: false, grenades: false, armour: false, rum: false } });
    t.play(3);
    expect(b.round).toBe(1);
    expect(t.events).toContain('boardWave');
  });

  it('nobody answers: the time runs out and the fight goes on AUTO', () => {
    const t = duel();
    t.core.command(1, { type: 'board', shipId: t.anna.id, targetId: t.boris.id });
    t.play(Math.round((NET.boardPlanSeconds + 3) * 30));
    expect(t.events).toContain('netTimeout');
    expect(t.events).toContain('boardWave');
  });

  it('a broadside into the stern of another person rakes her; in one navy they cannot board each other', () => {
    const t = duel();
    Object.assign(t.boris, { x: 100, y: -1500, headingRad: 0 });
    Object.assign(t.anna, { headingRad: Math.PI / 2 }); // her port side bears east, at his stern
    const seen: string[] = [];
    t.core.command(1, { type: 'fireAt', shipId: t.anna.id, x: 100, y: -1500, targetId: t.boris.id });
    for (let i = 0; i < 120; i++) {
      t.core.step();
      for (const e of t.core.world.events) if (e.type === 'hit') seen.push(e.rake ?? 'side');
    }
    expect(seen).toContain('stern');
    const navy = new HostCore({ seed: 4242, side: 'navy', bots: 0 });
    navy.join(1, 'ANNA');
    const second = navy.join(2, 'BORIS');
    const [x, y] = [1, second.ok ? second.shipId : -1].map((id) => navy.world.ships.find((s) => s.id === id)!) as [typeof t.anna, typeof t.anna];
    Object.assign(x, { x: 0, y: -1500, speed: 0 });
    Object.assign(y, { x: 0, y: -1488, speed: 0 });
    navy.command(1, { type: 'board', shipId: x.id, targetId: y.id });
    navy.step();
    expect(boardingOf(navy.world, x.id)).toBeUndefined();
  });

  it('the beaten person is never stuck: taken or sunk he gets a new sloop, let go he can sail, sold he cannot be', () => {
    for (const choice of ['take', 'sink', 'release', 'prize'] as const) {
      const t = duel();
      t.boris.struck = { byShipId: t.anna.id, seconds: 0, aloneSeconds: 0 };
      t.boris.crew = 2;
      expect(startBoarding(t.core.world, t.anna, t.boris), choice).toBe(true);
      t.play(2);
      t.core.command(1, { type: 'prizeDecision', shipId: t.anna.id, prizeId: t.boris.id, choice });
      t.play(Math.round((NET.respawnSeconds + (choice === 'prize' ? 40 : 4)) * 30));
      const b = t.core.world.ships.find((s) => s.id === t.boris.id)!;
      expect([b.sunk, b.prizeOf, b.struck, b.team], choice).toEqual([false, undefined, undefined, t.boris.team]);
      expect(b.team).not.toBe(t.anna.team);
      expect(b.crew ?? 99, choice).toBeGreaterThan(5);
      expect(b.shipClass, choice).toBe(choice === 'release' ? 'brigantine' : 'sloop');
    }
  }, 300000);

  it('(the small test sea) rivals start apart, and a beaten one comes back far from the winner', () => {
    const core = new HostCore({ seed: 4242, side: 'renegade', bots: 0 });
    const ids = [1, 2].map((n) => core.join(n, `C${n}`)).map((r) => (r.ok ? r.shipId : -1));
    const at = ids.map((id) => core.world.ships.find((s) => s.id === id)!);
    const gaps = at.flatMap((p, i) => at.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
    expect(Math.min(...gaps)).toBeGreaterThan(1000);
    at[1]!.x = at[0]!.x + 60;
    at[1]!.y = at[0]!.y;
    at[1]!.sunk = true;
    for (let i = 0; i < (NET.respawnSeconds + 2) * 30; i++) core.step();
    expect(at[1]!.sunk).toBe(false);
    expect(Math.hypot(at[1]!.x - at[0]!.x, at[1]!.y - at[0]!.y)).toBeGreaterThan(1000);
  });

  it('ST-2: the wounds of both ships reach the browsers, each captain says what is mended first on his own ship only', () => {
    const t = duel();
    wound(t.core.world, t.boris, 'fire', t.anna.id);
    wound(t.core.world, t.boris, 'mast', t.anna.id);
    const screen = new RemoteSimulation(createWorld(), () => undefined);
    const show = (): void => screen.receive(JSON.parse(t.core.fullSnapshot()) as HostMessage);
    const seen = () => screen.world.ships.find((s) => s.id === t.boris.id)!;
    t.play(2);
    show();
    expect(Object.keys(seen().wounds!).sort()).toEqual(['fire', 'mast']);
    t.core.command(1, { type: 'mendFirst', shipId: t.boris.id, wound: 'mast' }); // Anna has no say on his ship
    t.play(2);
    expect(t.boris.mendFirst).toBeUndefined();
    t.core.command(2, { type: 'mendFirst', shipId: t.boris.id, wound: 'mast' });
    t.play(2);
    show();
    expect(mendOrder(seen())).toEqual(['mast', 'fire']);
    t.boris.hull = 0.5;
    t.play(30);
    expect(t.boris.sunk).toBe(true);
    expect(t.events).toContain('wound');
  });
});
