import { describe, expect, it } from 'vitest';
import { captainOf } from '../sim/captains';
import { startBoarding } from '../sim/boarding';
import type { World } from '../sim/types';
import { HostCore, slimWorld } from './lanBattle';

/** A LAN host with one captain who has grappled a bot: the boarding waits for his plan. */
function grappled(): HostCore {
  const core = new HostCore({ seed: 4242, side: 'pirate', bots: 6 });
  core.join(1, 'ANNA');
  const me = core.world.ships.find((s) => captainOf(core.world, s.id))!;
  const foe = core.world.ships.find((s) => s.team !== me.team && !s.prizeOf)!;
  for (const s of [me, foe]) {
    s.speed = 0;
    s.aground = false;
    delete s.boardCooldown;
  }
  foe.x = me.x;
  foe.y = me.y + 12;
  foe.headingRad = me.headingRad;
  expect(startBoarding(core.world, me, foe)).toBe(true);
  core.step();
  return core;
}

describe('BS-1d: a boarding on a LAN', () => {
  it('keeps the style a bot has chosen on the host, and sends its cry', () => {
    const core = grappled();
    const own = core.world.boardings![0]!;
    expect(own.nextD).toBeDefined();
    expect(own.cryD).toBeDefined();
    const sent = (JSON.parse(JSON.stringify(slimWorld(core.world, false))) as World).boardings![0]!;
    expect(sent.nextD).toBeUndefined();
    expect(sent.nextA).toBeUndefined();
    expect(sent.cryD).toEqual(own.cryD);
    expect(core.world.boardings![0]!.nextD).toBeDefined(); // the host keeps its own
  });

  it('never puts it on the wire: not in a whole world, not in a patch', () => {
    const core = grappled();
    const texts = [core.fullSnapshot()];
    for (let i = 0; i < 90; i++) {
      core.step();
      if (core.snapshotDue()) texts.push(core.snapshot());
    }
    for (const text of texts) {
      expect(text).not.toContain('"nextA"');
      expect(text).not.toContain('"nextD"');
    }
    expect(texts[0]).toContain('"cryD"');
  });
});
