// M3b 3k (your test 30 Nov): no ordinary port lets a renegade in; bots hold their fire near law-abiding ships in safe water;
// a warship on patrol sails under full sail.
import { describe, expect, it } from 'vitest';
import { bystanderNear, newBot } from './bot';
import { BOTS, DAMAGE } from './data';
import { isOffenderOf, outlawRenegades, protectedByPort } from './law';
import type { Port } from './port';
import { createWorld } from './world';

const port: Port = { name: 'Test port', x: 1000, y: 1000, berths: 3 };
const ports = [port];
const SAFE = DAMAGE.port.safeRange;

function worldWithBot(renegade: boolean, x: number, y: number) {
  const world = createWorld(1);
  const ship = world.ships[1]!;
  ship.x = x;
  ship.y = y;
  const bot = newBot(ship.id, 1, { rngState: 3 });
  if (renegade) bot.renegade = true;
  world.bots = [bot];
  world.events = [];
  return { world, ship };
}

describe('renegades and ports (M3b 3k)', () => {
  it('a renegade in safe water is an offender of that port at once (event reason outlaw)', () => {
    const { world, ship } = worldWithBot(true, 1000, 1000 + SAFE - 10);
    outlawRenegades(world, ports);
    expect(isOffenderOf(ship, 0)).toBe(true);
    expect(protectedByPort(ship, ports)).toBe(false);
    expect(world.events).toContainEqual({ type: 'offender', shipId: ship.id, port: 0, reason: 'outlaw' });
    world.events = [];
    outlawRenegades(world, ports); // already an offender: no second event
    expect(world.events.length).toBe(0);
  });

  it('outside the safe water, or not a renegade: nothing happens', () => {
    for (const [ren, y] of [[true, 1000 + SAFE + 10], [false, 1000]] as const) {
      const { world, ship } = worldWithBot(ren, 1000, y);
      outlawRenegades(world, ports);
      expect(ship.offender).toBeUndefined();
    }
  });
});

describe('no fire near a bystander in safe water (M3b 3k)', () => {
  it('a law-abiding ship near the aim point in safe water holds the fire; an offender there does not', () => {
    const world = createWorld(1, 3);
    const [me, enemy, other] = world.ships;
    me!.x = 0; me!.y = 0;
    enemy!.x = 1000; enemy!.y = 1000;
    other!.x = 1000 + BOTS.bystanderClearM - 20; other!.y = 1000;
    expect(bystanderNear(world, me!.id, enemy!.id, { x: 1000, y: 1000 }, ports, BOTS.bystanderClearM)).toBe(true);
    other!.offender = { port: 0, forgiveLeft: 10 };
    expect(bystanderNear(world, me!.id, enemy!.id, { x: 1000, y: 1000 }, ports, BOTS.bystanderClearM)).toBe(false);
    delete other!.offender;
    other!.x = 1000 + BOTS.bystanderClearM + 20;
    expect(bystanderNear(world, me!.id, enemy!.id, { x: 1000, y: 1000 }, ports, BOTS.bystanderClearM)).toBe(false);
  });

  it('warships and traders cruise under full sail (E2-1b: traders no longer ease them)', () => {
    expect(BOTS.warshipCruiseSails).toBe(1);
    expect(BOTS.traderCruiseSails).toBe(1);
  });
});
