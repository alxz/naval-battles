// VB-1d through the real host core: one renegade captain storms the village of another; both see it only as browsers do.
import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { landingOf, sideKey } from '../sim/villages';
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
});
