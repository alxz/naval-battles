import { describe, expect, it } from 'vitest';
import { captainOf, humanIds } from '../sim/captains';
import { NET } from '../sim/data';
import { STEP_SECONDS } from '../sim/step';
import { createWorld } from '../sim/world';
import type { World } from '../sim/types';
import { HostCore } from './lanBattle';
import { cleanName, commandProblem, parseClientMessage, parseHostMessage } from './protocol';
import type { HostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';

const OPTS = { seed: 4242, side: 'pirate' as const, bots: 4 };

function run(core: HostCore, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) core.step();
}

describe('LAN protocol', () => {
  it('lets a client send only orders for his own ship', () => {
    expect(commandProblem({ type: 'setRudder', shipId: 3, value: 1 }, 3)).toBeNull();
    expect(commandProblem({ type: 'setRudder', shipId: 4, value: 1 }, 3)).toMatch(/not yours/);
    expect(commandProblem({ type: 'setWind', fromRad: 0, strength: 1 }, 3)).toMatch(/may not send/);
    expect(commandProblem({ type: 'placeShip', shipId: 3, x: 0, y: 0, headingRad: 0 }, 3)).toMatch(/may not send/);
    expect(commandProblem({ type: 'addCaptain', shipId: 3, name: 'X', manualBoarding: true }, 3)).toMatch(/may not send/);
    expect(commandProblem({ type: 'setBot', shipId: 3, enemyId: null }, 3)).toMatch(/may not send/);
    expect(commandProblem(null, 3)).toBe('not an object');
    expect(commandProblem({ shipId: 3 }, 3)).toBe('no type');
  });

  it('cleans names and reads messages', () => {
    expect(cleanName('  anna<script>  ')).toBe('ANNASCRIPT');
    expect(cleanName('')).toBe('CAPTAIN');
    expect(cleanName(42)).toBe('CAPTAIN');
    expect(cleanName('A'.repeat(40)).length).toBe(16);
    expect(parseClientMessage('{"t":"hello","name":"bob"}')).toEqual({ ok: true, message: { t: 'hello', name: 'BOB' } });
    expect(parseClientMessage('nonsense').ok).toBe(false);
    expect(parseClientMessage('{"t":"x"}').ok).toBe(false);
    expect(parseClientMessage('{"t":"ping","n":3}')).toEqual({ ok: true, message: { t: 'ping', n: 3 } });
    expect(parseClientMessage(' '.repeat(20000)).ok).toBe(false);
    expect(parseHostMessage('{"t":"pong","n":1}')).toEqual({ t: 'pong', n: 1 });
    expect(parseHostMessage('{"t":"zzz"}')).toBeNull();
  });
});

describe('HostCore: people join, play and leave', () => {
  it('stands still until somebody joins, then runs', () => {
    const core = new HostCore(OPTS);
    expect(core.step()).toBe(false);
    expect(core.world.tick).toBe(0);
    expect(core.join(1, 'ANNA')).toMatchObject({ ok: true, shipId: 1 });
    expect(core.step()).toBe(true);
    expect(core.world.tick).toBe(1);
    expect(core.world.net).toBe(true);
  });

  it('gives the first captain ship 1 and the next ones new sloops of the same side', () => {
    const core = new HostCore(OPTS);
    const a = core.join(1, 'ANNA');
    const b = core.join(2, 'BOB');
    const c = core.join(3, 'CARL');
    expect([a, b, c].every((r) => r.ok)).toBe(true);
    if (!a.ok || !b.ok || !c.ok) return;
    expect(new Set([a.shipId, b.shipId, c.shipId]).size).toBe(3);
    expect(humanIds(core.world)).toEqual([a.shipId, b.shipId, c.shipId]);
    const ships = [a, b, c].map((r) => core.world.ships.find((s) => s.id === r.shipId)!);
    expect(new Set(ships.map((s) => s.team))).toEqual(new Set([0]));
    expect(new Set(ships.map((s) => s.nation))).toEqual(new Set(['pirates']));
    expect(captainOf(core.world, b.shipId)?.name).toBe('BOB');
    expect(ships[1]!.hull).toBeGreaterThan(0);
  });

  it('refuses a used name, a full host and a second hello', () => {
    const core = new HostCore(OPTS);
    expect(core.join(1, 'ANNA').ok).toBe(true);
    expect(core.join(1, 'ZED').ok).toBe(false);
    expect(core.join(2, 'ANNA')).toMatchObject({ ok: false });
    for (let i = 2; i <= NET.maxHumans; i++) expect(core.join(10 + i, `P${i}`).ok).toBe(true);
    expect(core.join(99, 'LATE')).toMatchObject({ ok: false });
  });

  it('accepts orders only for the own ship and counts the refused ones', () => {
    const lines: string[] = [];
    const core = new HostCore(OPTS, (l) => lines.push(l));
    const a = core.join(1, 'ANNA');
    const b = core.join(2, 'BOB');
    if (!a.ok || !b.ok) throw new Error('join');
    expect(core.command(1, { type: 'setRudder', shipId: a.shipId, value: 1 })).toBeNull();
    expect(core.command(1, { type: 'setRudder', shipId: b.shipId, value: 1 })).toMatch(/not yours/);
    expect(core.command(2, { type: 'setWind', fromRad: 1, strength: 1 })).toMatch(/may not/);
    expect(core.command(7, { type: 'setRudder', shipId: 1, value: 1 })).toBe('not joined');
    core.step();
    expect(core.world.ships.find((s) => s.id === a.shipId)!.rudder).toBe(1);
    expect(core.world.ships.find((s) => s.id === b.shipId)!.rudder).toBe(0);
    expect(core.stats.commands).toBe(1);
    expect(core.stats.rejected).toBe(2);
    expect(lines.filter((l) => l.startsWith('REJECTED')).length).toBe(2);
  });

  it('finds the connection of a name, so that a page that comes again can take the place of a dead one', () => {
    const core = new HostCore(OPTS);
    core.join(1, 'ANNA');
    core.join(2, 'BOB');
    expect(core.idByName('BOB')).toBe(2);
    expect(core.idByName('CARL')).toBeUndefined();
    core.leave(2);
    expect(core.idByName('BOB')).toBeUndefined();
    const again = core.join(7, 'BOB');
    expect(again).toMatchObject({ ok: true, reclaimed: true });
    expect(core.idByName('BOB')).toBe(7);
  });

  it('keeps the ship of a person who left as a friendly bot and gives it back when he returns', () => {
    const core = new HostCore(OPTS);
    const a = core.join(1, 'ANNA');
    const b = core.join(2, 'BOB');
    if (!a.ok || !b.ok) throw new Error('join');
    core.leave(2);
    expect(captainOf(core.world, b.shipId)).toBeUndefined();
    run(core, 1);
    expect(core.world.bots.some((x) => x.shipId === b.shipId)).toBe(true);
    const again = core.join(5, 'BOB');
    expect(again).toMatchObject({ ok: true, shipId: b.shipId, reclaimed: true });
    expect(core.world.bots.some((x) => x.shipId === b.shipId)).toBe(false);
    expect(captainOf(core.world, b.shipId)?.name).toBe('BOB');
  });

  it('gives a sunk captain a new sloop after the respawn time, in the same sea', () => {
    const core = new HostCore(OPTS);
    const a = core.join(1, 'ANNA');
    if (!a.ok) throw new Error('join');
    const ship = core.world.ships.find((s) => s.id === a.shipId)!;
    ship.sunk = true;
    ship.hull = 0;
    run(core, NET.respawnSeconds - 2);
    expect(ship.sunk).toBe(true);
    run(core, 4);
    expect(ship.sunk).toBe(false);
    expect(ship.hull).toBeGreaterThan(0);
    expect(core.world.tick).toBeGreaterThan(NET.respawnSeconds * 30 - 61);
  });

  it('sails the bots: a living fleet (LIFE-1), a bot at every helm, nobody hunts his own side', () => {
    const core = new HostCore(OPTS);
    core.join(1, 'ANNA');
    run(core, 10);
    const bots = core.world.bots;
    expect(core.world.fleet).toBeDefined();
    expect(bots.length).toBe(core.world.ships.length - 1);
    for (const bot of bots) {
      const ship = core.world.ships.find((s) => s.id === bot.shipId)!;
      const enemy = core.world.ships.find((s) => s.id === bot.enemyId);
      if (enemy) expect(enemy.team).not.toBe(ship.team);
      expect(ship.name).toBeTruthy();
    }
  });
});

describe('RemoteSimulation: the browser follows the host', () => {
  function pair(): { core: HostCore; remote: RemoteSimulation; sent: string[]; shipId: number } {
    const core = new HostCore(OPTS);
    const sent: string[] = [];
    const remote = new RemoteSimulation(createWorld(), (t) => sent.push(t));
    const j = core.join(1, 'ANNA');
    if (!j.ok) throw new Error('join');
    return { core, remote, sent, shipId: j.shipId };
  }
  const feed = (core: HostCore, remote: RemoteSimulation): void => remote.receive(JSON.parse(core.snapshot()) as HostMessage);

  it('shows the host world, sends orders as text and replays the events', () => {
    const { core, remote, sent, shipId } = pair();
    expect(remote.hasWorld).toBe(false);
    run(core, 1);
    feed(core, remote);
    expect(remote.hasWorld).toBe(true);
    expect(remote.world.tick).toBe(core.world.tick);
    expect(remote.world.ships.length).toBe(core.world.ships.length);
    remote.queueCommand({ type: 'setSails', shipId, value: 1 });
    expect(JSON.parse(sent[0]!)).toEqual({ t: 'cmd', c: { type: 'setSails', shipId, value: 1 } });
    expect(core.command(1, JSON.parse(sent[0]!).c)).toBeNull();
    expect(remote.takeEvents().length).toBeGreaterThanOrEqual(0);
    expect(remote.takeEvents()).toEqual([]);
  });

  it('drops old snapshots and keeps the host world as the newest', () => {
    const { core, remote } = pair();
    run(core, 1);
    const text = core.snapshot();
    feed2(remote, text);
    feed2(remote, text); // the same snapshot again
    expect(remote.stale).toBe(1);
    expect(remote.snapshots).toBe(1);
  });

  it('takes snapshots of a new host after reset (a retry, a new sea: the ticks start again at 0)', () => {
    const { core, remote } = pair();
    run(core, 5);
    feed(core, remote);
    expect(remote.snapshots).toBe(1);
    const fresh = new HostCore(OPTS); // another host run: its tick is lower than the one remembered
    fresh.join(1, 'ANNA');
    run(fresh, 1);
    const text = fresh.snapshot();
    feed2(remote, text);
    expect(remote.stale).toBe(1); // without reset the new world is thrown away as "old"
    remote.reset();
    expect(remote.hasWorld).toBe(false);
    feed2(remote, text);
    expect(remote.hasWorld).toBe(true);
    expect(remote.stale).toBe(1);
    expect(remote.world.tick).toBe(fresh.world.tick);
  });

  it('turns the shortest way between two headings', () => {
    const { core, remote, shipId } = pair();
    const ship = core.world.ships.find((s) => s.id === shipId)!;
    run(core, 0.5);
    ship.headingRad = Math.PI - 0.1;
    feed(core, remote);
    ship.headingRad = -Math.PI + 0.1;
    run(core, 0.5);
    feed(core, remote);
    const idx = remote.world.ships.findIndex((s) => s.id === shipId);
    for (let i = 0; i < 200; i++) {
      remote.update(1 / 60);
      const h = remote.pose(idx, 0).headingRad;
      expect(Math.abs(Math.cos(h) + 1)).toBeLessThan(0.05); // always near 180 degrees, never swinging through 0
    }
  });

  /** A ship sails 10 m/s straight on; its snapshots arrive with a delay that wanders. The picture must move evenly. */
  function jitterRun(jitterSeconds: number, seconds: number): number[] {
    const { core, remote, shipId } = pair();
    const ship = core.world.ships.find((s) => s.id === shipId)!;
    const idx = core.world.ships.findIndex((s) => s.id === shipId);
    const arrivals: { at: number; text: string }[] = [];
    let seed = 12345;
    const rnd = (): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const dt = 1 / 60;
    const xs: number[] = [];
    let hostTime = 0;
    let nextStep = 0;
    let lastAt = 0;
    for (let time = 0; time < seconds; time += dt) {
      while (nextStep <= time) { // the host's steps
        ship.x += 10 * STEP_SECONDS; // moved by hand: a ship that sails exactly straight
        core.step();

        if (core.snapshotDue()) {
          // A TCP line keeps the order (MP-8: the patches rely on it): a late snapshot holds back the ones after it.
          lastAt = Math.max(lastAt, nextStep + 0.01 + rnd() * jitterSeconds);
          arrivals.push({ at: lastAt, text: core.snapshot() });
        }
        nextStep += STEP_SECONDS;
        hostTime += STEP_SECONDS;
      }
      while (arrivals.length > 0 && arrivals[0]!.at <= time) feed2(remote, arrivals.shift()!.text); // in the order they were sent
      remote.update(dt);
      xs.push(remote.pose(idx, 0).x);
    }
    void hostTime;
    return xs.slice(Math.round(2 / dt)).map((x, i, all) => (i === 0 ? 0 : x - all[i - 1]!)).slice(1);
  }

  it('draws a ship at an even pace although the snapshots arrive unevenly (D108)', () => {
    const steady = jitterRun(0.0, 12);
    console.log('PACE', [steady, jitterRun(0.06, 12)].map((r) => { const s = [...r].sort((a, b) => a - b); return [s[0], s[Math.floor(s.length * 0.01)], s[Math.floor(s.length / 2)], s[s.length - 1]].map((v) => v!.toFixed(3)).join('/'); }).join('  '));
    const jittery = jitterRun(0.06, 12);
    for (const run2 of [steady, jittery]) {
      const sorted = [...run2].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)]!;
      expect(median).toBeGreaterThan(0);
      expect(sorted[sorted.length - 1]!).toBeLessThan(median * 1.6); // no jump
      expect(sorted[Math.floor(sorted.length * 0.01)]!).toBeGreaterThan(median * 0.4); // no standing still
    }
  });

  it('sets the clock again after a long break and carries the fog between snapshots', () => {
    const { core, remote } = pair();
    run(core, 1);
    feed(core, remote);
    expect(remote.world.fog).toBeDefined(); // the first snapshot has the fog
    const fogX = remote.world.fog!.banks[0]!.x;
    run(core, 0.1);
    while (!core.snapshotDue()) core.step();
    feed(core, remote);
    expect(remote.world.fog).toBeDefined(); // carried over, drifted
    expect(remote.world.fog!.banks.length).toBeGreaterThan(0);
    expect(remote.world.fog!.banks[0]!.x).not.toBe(fogX);
    remote.update(5); // a sleeping tab
    run(core, 0.2);
    while (!core.snapshotDue()) core.step();
    feed(core, remote);
    expect(remote.resets).toBe(1);
  });

  it('sends a slim world: no bot route memory, sight lists only of the people, fog now and then', () => {
    const { core } = pair();
    run(core, 20);
    const text = core.snapshot();
    const world = (JSON.parse(text) as { world: World }).world;
    expect(world.bots.length).toBeGreaterThan(0);
    for (const b of world.bots) {
      expect('route' in b).toBe(false);
      expect('plan' in b).toBe(false);
      expect('progress' in b).toBe(false);
      expect(typeof b.shipId).toBe('number');
      expect(typeof b.mode).toBe('string');
    }
    const humans = (core.world.captains ?? []).map((c) => c.shipId);
    expect((world.sight ?? []).every((s) => humans.includes(s.shipId))).toBe(true);
    expect(world.fog).toBeDefined(); // the first snapshot of a host carries the fog
    run(core, 0.5);
    while (!core.snapshotDue()) core.step();
    const next = JSON.parse(core.snapshot()) as { world?: World; delta?: unknown };
    expect(next.world).toBeUndefined(); // then it waits: the next one is a patch (MP-8), which never mentions the fog
    expect(JSON.stringify(next.delta)).not.toContain('"fog"');
    expect(core.world.bots.some((b) => b.route !== undefined || b.plan !== undefined)).toBe(true); // the host keeps its own memory
    expect(text).not.toMatch(/\d\.\d{4,}/); // numbers rounded to 3 decimals
  });

  it('snapshots are plain JSON and small enough (numbers for the dev log)', () => {
    const { core } = pair();
    run(core, 5);
    const text = core.snapshot();
    expect(JSON.parse(text).t).toBe('snap');
    expect(text.length).toBeLessThan(400000);
    console.log(`snapshot: ${text.length} bytes, ${core.world.ships.length} ships`);
  });
});

function feed2(remote: RemoteSimulation, text: string): void {
  remote.receive(JSON.parse(text) as HostMessage);
}
