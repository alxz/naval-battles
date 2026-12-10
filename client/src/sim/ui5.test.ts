import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { outlawRenegades } from './law';
import { PORTS } from './port';
import { capture } from './boarding';

describe('UI 5: renegades and prizes', () => {
  it('a renegade prize on its way to the auction is no offender in a port', () => {
    const w = createArenaWorld(5, 6);
    const ship = w.ships[0]!;
    const port = PORTS.find((p) => !p.haven)!;
    ship.x = port.x;
    ship.y = port.y;
    const bot = w.bots.find((b) => b.shipId === ship.id)!;
    bot.renegade = true;
    ship.prizeOf = { captorId: w.ships[1]!.id, seconds: 0, valueGold: 100, team: 1 };
    outlawRenegades(w);
    expect(ship.offender).toBeUndefined();
    delete ship.prizeOf;
    outlawRenegades(w);
    expect(ship.offender).toBeDefined();
  });

  it('a renegade that is taken stops being one', () => {
    const w = createArenaWorld(5, 6);
    const [a, b] = [w.ships[0]!, w.ships[1]!];
    const bot = w.bots.find((x) => x.shipId === b.id)!;
    bot.renegade = true;
    capture(w, a, b, 1, 2, 5);
    expect(bot.renegade).toBeUndefined();
  });
});
