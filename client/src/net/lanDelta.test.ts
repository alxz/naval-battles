import { describe, expect, it } from 'vitest';
import { NET } from '../sim/data';
import { STEP_SECONDS } from '../sim/step';
import { createWorld } from '../sim/world';
import { HostCore, roundNumbers, slimWorld, warmUpHost } from './lanBattle';
import type { HostMessage } from './protocol';
import { parseClientMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';
import { makePatch } from './delta';

const OPTS = { seed: 4242, side: 'pirate' as const, bots: 6 };

/** The world as the browser should have it: what the host sends, rounded, without the fog and the event list. */
function wire(core: HostCore): Record<string, unknown> {
  const slim = slimWorld(core.world, false);
  slim.events = [];
  const out = JSON.parse(JSON.stringify(slim, roundNumbers)) as Record<string, unknown>;
  delete out.fog;
  return out;
}

function shown(remote: RemoteSimulation): Record<string, unknown> {
  const out = JSON.parse(JSON.stringify(remote.world)) as Record<string, unknown>;
  delete out.fog;
  return out;
}

describe('MP-8: snapshots as patches', () => {
  function setup(snap: number): { core: HostCore; remote: RemoteSimulation; sent: string[]; texts: string[] } {
    const core = new HostCore({ ...OPTS, snapEverySteps: snap });
    core.join(1, 'ANNA');
    const sent: string[] = [];
    const remote = new RemoteSimulation(createWorld(), (t) => sent.push(t));
    remote.onResync = (): void => {
      sent.push(JSON.stringify({ t: 'resync' }));
    };
    return { core, remote, sent, texts: [] };
  }
  /** Run the host for some seconds; every snapshot goes to the browser (and is kept). */
  function play(s: ReturnType<typeof setup>, seconds: number): void {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      s.core.step();
      if (s.core.snapshotDue()) {
        const text = s.core.snapshot();
        s.texts.push(text);
        s.remote.receive(JSON.parse(text) as HostMessage);
      }
    }
  }

  for (const snap of [2, 1]) {
    it(`keeps the browser's world equal to the host's through 20 seconds of patches (every ${snap} steps)`, () => {
      const s = setup(snap);
      play(s, 20);
      expect(s.remote.resyncs).toBe(0);
      expect(s.remote.world.tick).toBe(s.core.world.tick - (s.core.world.tick % snap));
      // the same moment: make one more snapshot and compare
      s.core.step();
      while (!s.core.snapshotDue()) s.core.step();
      s.remote.receive(JSON.parse(s.core.snapshot()) as HostMessage);
      expect(shown(s.remote)).toEqual(wire(s.core));
    });
  }

  it('sends a whole world first and every NET.keyEverySeconds, patches in between, and patches are small', () => {
    const s = setup(2);
    play(s, 12);
    const kinds = s.texts.map((t) => ((JSON.parse(t) as HostMessage & { world?: unknown }).world ? 'key' : 'patch'));
    expect(kinds[0]).toBe('key');
    const keys = kinds.filter((k) => k === 'key').length;
    expect(keys).toBe(Math.ceil(12 / NET.keyEverySeconds)); // at 0 s, 5 s and 10 s
    const patchSizes = s.texts.filter((_, i) => kinds[i] === 'patch').map((t) => t.length);
    const keySize = s.texts.find((_, i) => kinds[i] === 'key')!.length;
    const mean = patchSizes.reduce((a, b) => a + b, 0) / patchSizes.length;
    expect(mean).toBeLessThan(keySize * 0.3);
  });

  it('a patch names the snapshot it follows; a browser that missed one asks for a whole world and waits for it', () => {
    const s = setup(2);
    play(s, 2);
    const resyncs = (): number => s.sent.filter((t) => t === '{"t":"resync"}').length;
    s.core.step();
    s.core.step(); // a snapshot that the browser never sees
    s.core.snapshot();
    s.core.step();
    s.core.step();
    const late = s.core.snapshot();
    expect((JSON.parse(late) as { from: number }).from).toBeGreaterThan(s.remote.world.tick); // it follows a snapshot the browser never got
    s.remote.receive(JSON.parse(late) as HostMessage);
    expect(s.remote.resyncs).toBe(1);
    expect(resyncs()).toBe(1);
    // more patches come before the answer: no second request, and they are not used
    s.core.step();
    s.core.step();
    s.remote.receive(JSON.parse(s.core.snapshot()) as HostMessage);
    expect(s.remote.resyncs).toBe(1);
    // the host answers: the next snapshot is a whole world
    s.core.requestKey();
    s.core.step();
    s.core.step();
    const whole = s.core.snapshot();
    expect((JSON.parse(whole) as { world?: unknown }).world).toBeDefined();
    s.remote.receive(JSON.parse(whole) as HostMessage);
    expect(shown(s.remote)).toEqual(wire(s.core));
    // and patches go on from there
    play(s, 1);
    expect(s.remote.resyncs).toBe(1);
    expect(s.remote.world.tick).toBeGreaterThan(s.core.world.tick - 4);
  });

  it('a captain who joins later starts in step with the others (the next snapshot is a whole world)', () => {
    const s = setup(2);
    play(s, 3);
    const other = new RemoteSimulation(createWorld(), () => undefined);
    const joined = s.core.join(2, 'BOB');
    expect(joined.ok).toBe(true);
    other.receive(JSON.parse(s.core.fullSnapshot()) as HostMessage); // what the host sends at once
    const before = s.texts.length;
    play(s, 0.5);
    const afterJoin = s.texts.slice(before);
    expect((JSON.parse(afterJoin[0]!) as { world?: unknown }).world).toBeDefined(); // a whole world for everybody
    for (const t of afterJoin) other.receive(JSON.parse(t) as HostMessage);
    expect(other.resyncs).toBe(0);
    expect(shown(other)).toEqual(shown(s.remote));
  });

  it('the host reads a resync message', () => {
    expect(parseClientMessage('{"t":"resync"}')).toEqual({ ok: true, message: { t: 'resync' } });
  });

  it('a patch carries nothing for a world that did not change', () => {
    const a = JSON.parse(JSON.stringify({ x: 1, list: [1, 2] })) as unknown;
    expect(makePatch(a, JSON.parse(JSON.stringify(a)))).toBeUndefined();
  });
});

describe('MP-8: a late snapshot (dead reckoning) and the picture clock at 30 a second', () => {
  /** A browser with two snapshots of one ship that sails east at 1 m a step (30 m/s: only for the test), 2 steps apart. */
  function sailing(): RemoteSimulation {
    const remote = new RemoteSimulation(createWorld(), () => undefined);
    const make = (tick: number): HostMessage => {
      const world = JSON.parse(JSON.stringify(createWorld())) as ReturnType<typeof createWorld>;
      const ship = world.ships[0]!;
      ship.x = 1000 + tick; // 1 m a step
      ship.y = 0;
      ship.headingRad = 0;
      world.tick = tick;
      return { t: 'snap', tick, world, events: [] };
    };
    remote.receive(make(100));
    remote.receive(make(102));
    return remote;
  }

  it('goes on along the old way for a late snapshot, then stands still, and counts the frames', () => {
    const remote = sailing();
    const id = remote.world.ships[0]!.id;
    expect(id).toBeGreaterThanOrEqual(0);
    // run the clock until the picture passes the newest snapshot
    let guessedAt = -1;
    let x = 0;
    for (let i = 0; i < 200; i++) {
      remote.update(STEP_SECONDS / 4);
      x = remote.pose(0, 0).x;
      if (remote.guessedFrames > 0 && guessedAt < 0) guessedAt = x;
    }
    expect(remote.guessedFrames).toBeGreaterThan(0);
    expect(remote.frozenFrames).toBeGreaterThan(0);
    expect(guessedAt).toBeGreaterThanOrEqual(1102 - 0.01);
    // it stopped at the newest snapshot plus at most the extrapolation limit
    expect(x).toBeLessThanOrEqual(1102 + NET.extrapolateMaxSteps + 0.01);
    expect(x).toBeGreaterThan(1102);
  });

  it('does not draw a ship that was put somewhere else sliding there', () => {
    const remote = new RemoteSimulation(createWorld(), () => undefined);
    const make = (tick: number, x: number): HostMessage => {
      const world = JSON.parse(JSON.stringify(createWorld())) as ReturnType<typeof createWorld>;
      world.ships[0]!.x = x;
      world.tick = tick;
      return { t: 'snap', tick, world, events: [] };
    };
    remote.receive(make(100, 0));
    remote.receive(make(102, 5000));
    for (let i = 0; i < 40; i++) {
      remote.update(STEP_SECONDS / 2);
      const x = remote.pose(0, 0).x;
      expect(x === 0 || x === 5000).toBe(true);
    }
  });

  it('keeps the picture closer to the host when the snapshots come twice as often', () => {
    const slow = new RemoteSimulation(createWorld(), () => undefined);
    const fast = new RemoteSimulation(createWorld(), () => undefined);
    slow.setGap(2);
    fast.setGap(1);
    expect(fast.delaySeconds).toBeLessThan(slow.delaySeconds);
    expect(slow.delaySeconds - fast.delaySeconds).toBeCloseTo(STEP_SECONDS, 5);
  });
});

describe('MP-8: the picture delay changes slowly', () => {
  it('never moves faster than the clock allows, however uneven the snapshots come', () => {
    const remote = new RemoteSimulation(createWorld(), () => undefined);
    let seed = 99;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const dt = 1 / 60;
    let tick = 0;
    let nextSnap = 0;
    let last = -1;
    let worstJump = 0;
    let lowest = Infinity;
    let highest = 0;
    for (let frame = 0; frame < 60 * 40; frame++) {
      const t = frame * dt;
      while (nextSnap <= t) {
        const world = JSON.parse(JSON.stringify(createWorld())) as ReturnType<typeof createWorld>;
        world.tick = tick;
        remote.receive({ t: 'snap', tick, world, events: [] });
        tick += 1;
        // a calm half minute, then a bad one (late snapshots that come in bunches)
        nextSnap += STEP_SECONDS + (t > 15 && t < 30 ? (rnd() < 0.3 ? 0.15 * rnd() : -0.01) : 0);
      }
      remote.update(dt);
      if (last >= 0) worstJump = Math.max(worstJump, Math.abs(remote.delaySeconds - last));
      last = remote.delaySeconds;
      lowest = Math.min(lowest, last);
      highest = Math.max(highest, last);
    }
    expect(highest - lowest).toBeGreaterThan(0.02); // the bad half minute did lengthen the delay (the test is not empty)
    expect(worstJump).toBeLessThanOrEqual(STEP_SECONDS * 1.0 * dt + 1e-9); // at most 1 step of delay a second
  });
});

describe('MP-8: host warm-up (fix list F3)', () => {
  it('runs a throw-away world and leaves the real game exactly as it would have been', () => {
    const play = (): string => {
      const core = new HostCore({ ...OPTS, snapEverySteps: 2 });
      core.join(1, 'ANNA');
      for (let i = 0; i < 150; i++) {
        core.step();
        if (core.snapshotDue()) core.snapshot();
      }
      return JSON.stringify(core.world);
    };
    const before = play();
    const ms = warmUpHost(2);
    expect(ms).toBeGreaterThanOrEqual(0);
    expect(play()).toBe(before);
  });
});
