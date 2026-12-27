import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { Bucket } from './bucket';
import { HostCore } from './lanBattle';
import { LineRate } from './lineRate';
import { LINE } from './lineWatch';
import { cleanKey, NameKeys } from './nameKeys';
import type { HostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';

function sea(bots = 25) {
  const core = new HostCore({ seed: 5150, side: 'navy', nation: 'spain', bots });
  const page = (id: number, name: string) => {
    const r = core.join(id, name);
    if (!r.ok) throw new Error(r.reason);
    const screen = new RemoteSimulation(createWorld(), () => undefined);
    const p = { id, shipId: r.shipId, screen, bytes: 0, sent: 0, tick: -1, take: (text: string | null): void => {
      if (text === null) return;
      p.bytes += text.length;
      p.sent += 1;
      const m = JSON.parse(text) as HostMessage;
      if (m.t === 'snap') p.tick = m.tick;
      screen.receive(m);
    } };
    p.take(core.firstSnapshot(id));
    return p;
  };
  return { core, page };
}

describe('MOB-5: a chain of snapshots for every player', () => {
  it('near ships and captains are exact, far ships are at most half a second old, and it costs much less', () => {
    const { core, page } = sea();
    const a = page(1, 'ANNA');
    const b = page(2, 'BOB');
    let common = 0;
    for (let i = 0; i < 30 * 30; i++) {
      core.step();
      common += core.snapshot().length;
      for (const p of [a, b]) {
        p.take(core.snapshotFor(p.id));
        core.got(p.id, p.tick);
      }
    }
    for (const p of [a, b]) {
      expect(p.screen.resyncs).toBe(0);
      const me = core.world.ships.find((s) => s.id === p.shipId)!;
      for (const s of core.world.ships) {
        const seen = p.screen.world.ships.find((x) => x.id === s.id)!;
        const off = Math.hypot(seen.x - s.x, seen.y - s.y);
        const near = Math.hypot(me.x - s.x, me.y - s.y) <= LINE.nearM;
        expect(off).toBeLessThan(near || s.id === a.shipId || s.id === b.shipId ? 0.01 : 25);
      }
      expect(p.bytes).toBeLessThan(common * 0.7);
    }
  });

  it('one page that missed a patch asks alone: the others get no whole world', () => {
    const { core, page } = sea(8);
    const a = page(1, 'ANNA');
    const b = page(2, 'BOB');
    for (let i = 0; i < 5; i++) {
      core.step();
      const lost = core.snapshotFor(1);
      if (i !== 2) a.take(lost);
      b.take(core.snapshotFor(2));
    }
    expect(a.screen.resyncs).toBe(1);
    core.resync(1);
    core.step();
    const text = core.snapshotFor(1)!;
    expect(text).toContain('"world":');
    expect(core.snapshotFor(2)!).not.toContain('"world":');
    a.take(text);
    expect(a.screen.world.tick).toBe(core.world.tick);
  });

  it('a page that stops telling gets nothing more, and all of it in one patch when it is back', () => {
    const { core, page } = sea(8);
    const a = page(1, 'ANNA');
    const b = page(2, 'BOB');
    const run = (seconds: number, aTells: boolean): void => {
      for (let i = 0; i < seconds * 30; i++) {
        core.step();
        a.take(core.snapshotFor(1));
        b.take(core.snapshotFor(2));
        if (aTells) core.got(1, a.tick);
        core.got(2, b.tick);
      }
    };
    run(3, true);
    run(5, false);
    const held = a.sent;
    run(5, false);
    expect(a.sent).toBe(held);
    expect(b.sent).toBeGreaterThan(380);
    core.got(1, a.tick);
    run(1, true);
    expect(a.screen.resyncs).toBe(0);
    expect(core.world.tick - a.screen.world.tick).toBeLessThan(4);
    expect(core.lineNotes()).toContain('ANNA 30/s (held 1)');
  });
});

describe('MOB-5: the pace of a line', () => {
  it('goes back to the full pace after a calm time, and tries later when that was too fast', () => {
    const r = new LineRate(1);
    for (let i = 0; i < 60; i++) r.look(0.2, 1 / 30);
    const jam = (): void => {
      r.look(1.5, 1 / 30);
      expect(r.holding).toBe(true);
      r.look(0.3, 1 / 30);
    };
    jam();
    expect([r.holding, r.every]).toEqual([false, 1]); // one stop alone is no narrow line
    jam();
    expect([r.holding, r.every]).toEqual([false, 2]);
    for (let i = 0; i < 15 * (LINE.calmSeconds + 1); i++) r.look(0.25, 1 / 15);
    expect(r.every).toBe(1);
  });
  it('a long way (a far friend) is no full line', () => {
    const r = new LineRate(1);
    for (let i = 0; i < 3000; i++) r.look(0.9 + 0.2 * Math.sin(i), 1 / 30);
    expect([r.holds, r.every]).toEqual([0, 1]);
  });
});

describe('MOB-5: limits', () => {
  it('a hot fight passes, a flood does not', () => {
    const b = new Bucket(LINE.messagesPerSecond, LINE.messageBurst, 0);
    for (let t = 0; t < 10000; t += 25) expect(b.take(t)).toBe(true); // 40 a second
    let passed = 0;
    for (let i = 0; i < 5000; i++) if (b.take(10000)) passed += 1;
    expect(passed).toBeLessThanOrEqual(LINE.messageBurst);
  });
  it('a name belongs to a key; at home the owner may change his device', () => {
    const k = new NameKeys();
    const [a, b] = ['a'.repeat(32), 'b'.repeat(32)];
    expect(k.take('ANNA', a, false)).toBe(true);
    expect(k.take('ANNA', b, false)).toBe(false);
    expect(k.take('ANNA', a, false)).toBe(true);
    expect(k.take('ANNA', b, true)).toBe(true);
    expect(k.take('ANNA', a, false)).toBe(false);
    expect(k.take('BOB', '', false)).toBe(false);
    k.release('ANNA');
    expect(k.take('ANNA', a, false)).toBe(true);
    expect(cleanKey('A'.repeat(32))).toBe('');
    expect(cleanKey(a)).toBe(a);
  });
});
