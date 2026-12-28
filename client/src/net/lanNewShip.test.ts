// AU2-14: a captain comes back to his LAN game under another flag: a new sloop far away. Nothing of the old ship may come after her.
import { describe, expect, it } from 'vitest';
import { crewCap, SHIP_CLASSES } from '../sim/data';
import { attackersAshore, defendersLeft } from '../sim/assault';
import { boardingOf } from '../sim/boarding';
import { crewOf } from '../sim/condition';
import { landingOf, sideKey } from '../sim/villages';
import type { SimEvent } from '../sim/types';
import { HostCore } from './lanBattle';
import type { HostMessage } from './protocol';

function two() {
  const core = new HostCore({ seed: 4242, side: 'renegade', bots: 0 });
  const a = core.join(1, 'ANNA', 'renegade');
  const b = core.join(2, 'BORIS', 'renegade');
  if (!a.ok || !b.ok) throw new Error('not joined');
  const events: SimEvent[] = [];
  const play = (steps: number): void => {
    for (let i = 0; i < steps; i++) {
      core.step();
      if (!core.snapshotDue()) continue;
      const m = JSON.parse(core.snapshot()) as HostMessage;
      if (m.t === 'snap') events.push(...m.events);
    }
  };
  play(5);
  const w = core.world;
  const ship = (id: number) => w.ships.find((s) => s.id === id)!;
  return { core, a: a.shipId, b: b.shipId, play, w, ship, events };
}

/** Anna is in the middle of a storm of Boris's village. */
function storm() {
  const t = two();
  const v = t.w.villages![0]!;
  Object.assign(v, { owner: sideKey(t.w, t.ship(t.b)), men: 20, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(t.ship(t.a), { x: v.pierX, y: v.pierY, speed: 0, sailLevel: 0, crew: 60, gold: 500, shipClass: 'brigantine' });
  t.core.command(1, { type: 'villageLand', shipId: t.a, villageId: v.id });
  t.play(4);
  t.w.landings![0]!.since = -9999;
  t.core.command(1, { type: 'villageAttack', shipId: t.a, men: [10, 10, 10], means: ['axes', 'axes', 'axes'] });
  t.play(4);
  const s = landingOf(t.w, t.a)!.assault!;
  expect(attackersAshore(s) + s.inBoats).toBe(30);
  return { ...t, v, s };
}

const sloop = SHIP_CLASSES['sloop']!;

describe('AU2-14: a new ship leaves the old life behind', () => {
  it('a storm cut short by a change of side: the men ashore do not come aboard the new sloop', () => {
    const t = storm();
    const left = defendersLeft(t.s) + t.s.away;
    t.core.leave(1);
    t.core.join(3, 'ANNA', 'england');
    expect(t.ship(t.a).shipClass).toBe('sloop');
    t.play(60);
    expect(landingOf(t.w, t.a)).toBeUndefined();
    expect(crewOf(t.ship(t.a))).toBe(sloop.crew);
    expect(crewOf(t.ship(t.a))).toBeLessThanOrEqual(crewCap('sloop'));
    expect(t.v.men).toBe(left); // the garrison stays as the storm left it
    expect(t.events.filter((e) => e.type === 'villageLeft')).toMatchObject([{ shipId: t.a, reason: 'lost' }]); // Boris is told
  });

  it('... under the same flag the storm goes on, with every man', () => {
    const t = storm();
    t.core.leave(1);
    t.core.join(3, 'ANNA', 'renegade');
    t.play(3);
    expect(landingOf(t.w, t.a)?.assault).toBeDefined();
    const s = landingOf(t.w, t.a)!.assault!;
    expect(crewOf(t.ship(t.a)) + attackersAshore(s) + s.inBoats).toBe(60);
  });

  it.each(['attacker', 'defender'])('a boarding is cut: the new sloop of the %s is not tied to the other ship', (who) => {
    const t = two();
    for (const [id, y] of [[t.a, -1500], [t.b, -1488]] as const) Object.assign(t.ship(id), { x: 0, y, headingRad: 0, speed: 0, sailLevel: 0, crew: 45, shipClass: 'brigantine', hull: 600, aground: false });
    const [from, to] = who === 'attacker' ? [t.a, t.b] : [t.b, t.a];
    t.core.command(from === t.a ? 1 : 2, { type: 'board', shipId: from, targetId: to });
    t.play(3);
    expect(boardingOf(t.w, t.a)).toBeDefined();
    t.core.leave(1);
    t.core.join(3, 'ANNA', 'england');
    const at = { x: t.ship(t.a).x, y: t.ship(t.a).y };
    t.play(3);
    expect(boardingOf(t.w, t.b)).toBeUndefined();
    expect(Math.hypot(t.ship(t.a).x - at.x, t.ship(t.a).y - at.y)).toBeLessThan(5);
    expect(Math.hypot(t.ship(t.b).x, t.ship(t.b).y + 1494)).toBeLessThan(30);
  });
});
