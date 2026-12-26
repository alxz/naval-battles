// VB-1d through the real host core: one renegade captain storms the village of another; both see it only as browsers do.
import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { landingOf, sideKey } from '../sim/villages';
import { wallsView } from '../view/wallsView';
import { assaultView } from '../view/assaultView';
import { defenceView } from '../view/defenceView';
import { HostCore } from './lanBattle';
import type { HostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';

describe('VB-1d: a village fight between two captains in a LAN game', () => {
  it('alarm, guard, terms and the answer go through the host', () => {
    const core = new HostCore({ seed: 4242, side: 'renegade', bots: 0 });
    const a = core.join(1, 'ANNA');
    const b = core.join(2, 'BORIS');
    if (!a.ok || !b.ok) throw new Error('not joined');
    const screen = new RemoteSimulation(createWorld(), () => undefined);
    const play = (steps: number): void => {
      for (let i = 0; i < steps; i++) {
        core.step();
        if (core.snapshotDue()) screen.receive(JSON.parse(core.snapshot()) as HostMessage);
      }
    };
    play(5);
    const w = core.world;
    const ship = (id: number) => w.ships.find((s) => s.id === id)!;
    const v = w.villages![0]!;
    Object.assign(v, { owner: sideKey(w, ship(b.shipId)), men: 20, treasury: 200, gunDownUntil: [1e9, 1e9, 1e9] });
    const lie = (): void => void Object.assign(ship(a.shipId), { x: v.pierX, y: v.pierY, speed: 0, sailLevel: 0, crew: 60, shipClass: 'brigantine' });
    lie();
    expect(core.command(1, { type: 'villageLand', shipId: a.shipId, villageId: v.id })).toBeNull();
    play(4);
    expect(defenceView(screen.world, b.shipId)).toMatchObject({ stage: 'alarm' });
    // Anna may not post Boris's guard; Boris may.
    core.command(1, { type: 'villageWatch', shipId: a.shipId, villageId: v.id, watch: 'gate' });
    core.command(2, { type: 'villageWatch', shipId: b.shipId, villageId: v.id, watch: 'right' });
    play(4);
    expect(v.watch).toBe('right');
    landingOf(w, a.shipId)!.since = -9999; // LAN-4: the men stand to arms
    core.command(1, { type: 'villageAttack', shipId: a.shipId, men: [5, 20, 5], means: ['axes', 'axes', 'axes'] });
    play(4);
    const s = landingOf(w, a.shipId)!.assault!;
    s.phase = 'citadel';
    s.roads.forEach((r) => Object.assign(r, { a: 0, d: 0 }));
    s.square = { a: 25, d: 8 };
    core.command(1, { type: 'villageRound', shipId: a.shipId, style: 'rush', citadel: 'terms' });
    play(30);
    expect(assaultView(screen.world, a.shipId)!.asked).toBeGreaterThan(17); // Anna sees that he thinks
    expect(defenceView(screen.world, b.shipId)).toMatchObject({ stage: 'terms', men: 8, keepGold: 50 });
    core.command(2, { type: 'villageAnswer', shipId: b.shipId, villageId: v.id, accept: true });
    play(4);
    expect(v.owner).toBe(sideKey(w, ship(a.shipId)));
    expect(defenceView(screen.world, b.shipId)).toBeNull();
  });

  /** Two renegade captains (each for himself) and a browser that sees only what the host sends. */
  function two() {
    const core = new HostCore({ seed: 4242, side: 'renegade', bots: 0 });
    const a = core.join(1, 'ANNA');
    const b = core.join(2, 'BORIS');
    if (!a.ok || !b.ok) throw new Error('not joined');
    const screen = new RemoteSimulation(createWorld(), () => undefined);
    const events: HostMessage[] = [];
    const play = (steps: number): void => {
      for (let i = 0; i < steps; i++) {
        core.step();
        if (!core.snapshotDue()) continue;
        const m = JSON.parse(core.snapshot()) as HostMessage;
        events.push(m);
        screen.receive(m);
      }
    };
    play(5);
    const w = core.world;
    const ship = (id: number) => w.ships.find((s) => s.id === id)!;
    const v = w.villages![0]!;
    const lie = (id: number): void => void Object.assign(ship(id), { x: v.pierX, y: v.pierY, speed: 0, sailLevel: 0, crew: 60, gold: 500, shipClass: 'brigantine' });
    return { core, a: a.shipId, b: b.shipId, screen, play, w, ship, v, lie, events };
  }

  it('VB-1f: the arms and AUTO of the holder go through the host; the attacker cannot give them', () => {
    const t = two();
    Object.assign(t.v, { owner: sideKey(t.w, t.ship(t.b)), men: 20, gunDownUntil: [1e9, 1e9, 1e9] });
    t.lie(t.a);
    t.core.command(1, { type: 'villageLand', shipId: t.a, villageId: t.v.id });
    t.core.command(1, { type: 'villageArms', shipId: t.a, villageId: t.v.id, arms: 'water' });
    t.core.command(2, { type: 'villageArms', shipId: t.b, villageId: t.v.id, arms: 'pikes' });
    t.core.command(2, { type: 'villageWatch', shipId: t.b, villageId: t.v.id, watch: 'gate' });
    t.play(4);
    expect(defenceView(t.screen.world, t.b)).toMatchObject({ stage: 'alarm', watch: 'gate', arms: 'pikes' });
    t.core.command(2, { type: 'villageWatch', shipId: t.b, villageId: t.v.id, watch: 'auto' });
    t.play(4);
    expect(defenceView(t.screen.world, t.b)).toMatchObject({ watch: 'auto', arms: 'pikes' });
    t.w.landings![0]!.since = -9999;
    t.core.command(1, { type: 'villageAttack', shipId: t.a, men: [20, 5, 5], means: ['fire', 'axes', 'axes'] });
    t.play(4);
    expect(defenceView(t.screen.world, t.b)).toMatchObject({ stage: 'fight', arms: 'pikes', foes: [20, 5, 0, 0] }); // VB-2b: five went into the forest: nobody tells him
    expect(assaultView(t.screen.world, t.a)).not.toBeNull();
  });

  it('VB-1f: two captains at one village of the locals: the second waits and is told for whom, then it is his turn', () => {
    const t = two();
    Object.assign(t.v, { owner: 'locals', men: 12, gunDownUntil: [1e9, 1e9, 1e9] });
    t.lie(t.a);
    t.lie(t.b);
    t.core.command(1, { type: 'villageLand', shipId: t.a, villageId: t.v.id });
    t.core.command(2, { type: 'villageLand', shipId: t.b, villageId: t.v.id });
    t.play(4);
    t.core.command(1, { type: 'villageAttack', shipId: t.a, men: [5, 5, 5], means: ['axes', 'axes', 'axes'] });
    t.play(4);
    expect(assaultView(t.screen.world, t.b)!.blockedBy).toContain(String(t.a));
    t.core.command(2, { type: 'villageDeed', shipId: t.b, deed: 'spy' });
    t.play(4);
    expect(t.ship(t.b).gold).toBe(500);
    t.w.landings = t.w.landings!.filter((l) => l.shipId !== t.a);
    t.play(4);
    expect(assaultView(t.screen.world, t.b)!.blockedBy).toBe('');
    t.core.command(2, { type: 'villageAttack', shipId: t.b, men: [5, 5, 5], means: ['axes', 'axes', 'axes'] });
    t.play(4);
    expect(landingOf(t.w, t.b)!.assault).toBeDefined();
  });

  it('LAN-4: the captain is at his village: both choose in secret, the round comes when both are ready', () => {
    const t = two();
    Object.assign(t.v, { owner: sideKey(t.w, t.ship(t.b)), captain: t.b, men: 20, gunDownUntil: [1e9, 1e9, 1e9] });
    t.lie(t.a);
    t.lie(t.b);
    t.core.command(1, { type: 'villageLand', shipId: t.a, villageId: t.v.id });
    t.play(4);
    expect(wallsView(t.screen.world, t.b)).toBeNull();
    expect(defenceView(t.screen.world, t.b)).toMatchObject({ stage: 'alarm', canCommand: true });
    t.core.command(2, { type: 'villageCommand', shipId: t.b, villageId: t.v.id, on: true });
    t.core.command(2, { type: 'villagePosts', shipId: t.b, villageId: t.v.id, men: [2, 16, 2] });
    t.play(4);
    expect(t.w.landings![0]!.posts).toEqual([2, 16, 2]);
    expect(t.screen.world.landings![0]!.posts).toEqual([2, 16, -1]); // VB-2b: he sees the men in the open; those at the forest his browser must not hold
    expect(wallsView(t.screen.world, t.b)).toMatchObject({ stage: 'posts', men: 20 });
    expect(assaultView(t.screen.world, t.a)).toMatchObject({ captain: 'BORIS', onWalls: true });
    t.w.landings![0]!.since = -9999;
    t.core.command(1, { type: 'villageAttack', shipId: t.a, men: [10, 10, 10], means: ['axes', 'axes', 'axes'] });
    t.play(4);
    expect(assaultView(t.screen.world, t.a)).toMatchObject({ stage: 'fight', cry: null });
    expect(wallsView(t.screen.world, t.b)).toMatchObject({ stage: 'fight', yours: [2, 16, 2, 0], theirs: [10, 10, null, 0], hidden: true, them: 20, theyWait: 0 });
    t.core.command(1, { type: 'villageRound', shipId: t.a, style: 'rush' });
    t.play(4);
    expect(wallsView(t.screen.world, t.b)!.theyWait).toBeGreaterThan(5);
    expect(t.screen.world.landings![0]!.assault!.waiting!.style).toBe('hold'); // not what Anna chose
    t.core.command(2, { type: 'villageDefend', shipId: t.b, villageId: t.v.id, style: 'volley' });
    t.play(4);
    const rounds = t.events.flatMap((m) => (m.t === 'snap' ? m.events : [])).filter((e) => e.type === 'villageRound');
    expect(rounds).toHaveLength(1);
    expect(rounds[0]).toMatchObject({ aStyle: 'rush', dStyle: 'volley' });
  });
});
