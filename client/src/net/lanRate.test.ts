import { describe, expect, it } from 'vitest';
import { HostCore } from './lanBattle';
import { parseClientMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';
import { createWorld } from '../sim/world';

describe('E2-1b: the time speed of the host arena', () => {
  it('only an arena takes a speed of 1, 2, 4 or 8; the snapshots keep their real-time pace', () => {
    const battle = new HostCore({ seed: 1, side: 'navy', bots: 2 });
    expect(battle.setRate(4)).toBe(false);
    const core = new HostCore({ seed: 5150, side: 'navy', bots: 6, arena: true });
    core.join(1, 'ANNA');
    expect(core.setRate(4)).toBe(true);
    expect(core.rate).toBe(4);
    expect(core.setRate(4)).toBe(false);
    expect(core.setRate(9)).toBe(false);
    let snaps = 0;
    for (let i = 0; i < 120; i++) {
      core.step();
      if (core.snapshotDue()) snaps++;
    }
    expect(snaps).toBe(120 / (core.snapEvery * 4));
    expect(core.people).toBe(1);
  });

  it('the message clock is read; a strange speed is refused', () => {
    expect(parseClientMessage('{"t":"clock","rate":2}')).toEqual({ ok: true, message: { t: 'clock', rate: 2 } });
    expect(parseClientMessage('{"t":"clock","rate":3}').ok).toBe(false);
  });

  it('a browser plays the picture at the host speed', () => {
    const r = new RemoteSimulation(createWorld(), () => undefined);
    r.setGap(1);
    r.setRate(4);
    expect(r.rate).toBe(4);
  });

  it('AUD-1a: at x8 a late snapshot (a quarter of a second) is no broken line; two real seconds are', () => {
    const world = createWorld();
    const r = new RemoteSimulation(createWorld(), () => undefined);
    r.setGap(2);
    r.setRate(8);
    const snap = (tick: number): void => r.receive({ t: 'snap', tick, world: JSON.parse(JSON.stringify({ ...world, tick })) as typeof world, events: [] });
    snap(16);
    r.update(0.25);
    snap(76);
    expect(r.resets).toBe(0);
    r.update(2);
    snap(556);
    expect(r.resets).toBe(1);
  });
});
