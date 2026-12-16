import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../sim/step';
import { HostCore } from './lanBattle';
import { parseHostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';
import { createWorld } from '../sim/world';

const OPTS = { seed: 5150, side: 'navy' as const, bots: 8, arena: true };

describe('E1-5b: the arena of the host, watched by people', () => {
  it('makes an arena world with the bots asked for and no captain', () => {
    const core = new HostCore(OPTS);
    expect(core.arenaMode).toBe(true);
    expect(core.world.arena).toBeDefined();
    expect(core.world.ships.length).toBeLessThanOrEqual(8);
    expect(core.world.ships.length).toBeGreaterThan(4);
    expect(core.world.captains ?? []).toHaveLength(0);
    expect(core.sim.tuning.speedScale).toBe(1);
  });

  it('a watcher gets no ship, the welcome says arena, and the arena runs only while somebody watches', () => {
    const core = new HostCore(OPTS);
    expect(core.step()).toBe(false);
    const r = core.join(1, 'ANNA');
    expect(r).toEqual({ ok: true, shipId: -1, name: 'ANNA', reclaimed: false });
    const welcome = core.welcome(r.ok ? r.shipId : 0, 'ANNA');
    expect(welcome.t === 'welcome' && welcome.arena).toBe(true);
    expect(core.step()).toBe(true);
    expect(core.players()).toEqual(['ANNA']);
    core.leave(1);
    expect(core.step()).toBe(false);
  });

  it('refuses a second watcher with the same name and gives no orders to a watcher', () => {
    const core = new HostCore(OPTS);
    core.join(1, 'ANNA');
    expect(core.join(2, 'ANNA').ok).toBe(false);
    expect(core.command(1, { type: 'setRudder', shipId: 1, value: 1 })).toBe('a watcher gives no orders');
  });

  it('the bots sail: ships move over 20 seconds, and the snapshot keeps the sight of every ship', () => {
    const core = new HostCore(OPTS);
    core.join(1, 'ANNA');
    const first = core.world.ships.map((s) => ({ x: s.x, y: s.y }));
    for (let i = 0; i < Math.round(20 / STEP_SECONDS); i++) core.step();
    const moved = core.world.ships.filter((s, i) => Math.hypot(s.x - first[i]!.x, s.y - first[i]!.y) > 5).length;
    expect(moved).toBeGreaterThan(3);
    const full = JSON.parse(core.fullSnapshot()) as { world: { sight?: unknown[]; arena?: unknown } };
    expect(full.world.arena).toBeDefined();
    expect(Array.isArray(full.world.sight) ? full.world.sight.length : 0).toBeGreaterThan(0);
  });

  it('a browser follows the arena through the snapshots (key, then patches) and sees all ships', () => {
    const core = new HostCore({ ...OPTS, speedScale: 1 });
    core.join(1, 'ANNA');
    const sent: string[] = [];
    const remote = new RemoteSimulation(createWorld(), (t) => sent.push(t));
    remote.setGap(core.snapEvery);
    remote.receive(parseHostMessage(core.fullSnapshot()) as never);
    for (let i = 0; i < Math.round(10 / STEP_SECONDS); i++) {
      core.step();
      if (core.snapshotDue()) remote.receive(parseHostMessage(core.snapshot()) as never);
    }
    expect(remote.hasWorld).toBe(true);
    expect(remote.world.ships.length).toBe(core.world.ships.length);
    expect(remote.world.arena?.pilots.length).toBe(core.world.arena?.pilots.length);
  });

  it('a battle host still has captains and the old rules', () => {
    const core = new HostCore({ seed: 4242, side: 'pirate', bots: 4 });
    expect(core.arenaMode).toBe(false);
    const r = core.join(1, 'BOB');
    expect(r.ok && r.shipId).toBe(1);
    expect(core.welcome(1, 'BOB')).not.toHaveProperty('arena');
  });
});
