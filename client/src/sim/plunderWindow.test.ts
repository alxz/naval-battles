// MP-10: a prize waiting for her captor's choice cannot be boarded by anybody else (log of 11 Dec: a friendly bot took a struck
// brigantine 5 s after a human captain had won her, and the sale money went to the bot).
import { describe, expect, it } from 'vitest';
import { newBot, wantsToBoard } from './bot';
import { applyCommand } from './commands';
import { canBoard, capture, startBoarding } from './boarding';
import { inPlunderWindow } from './captains';
import { SHIP_CLASSES } from './data';
import type { ShipState, World } from './types';

function shipOf(id: number, shipClass: string, x: number, y: number, team: number): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team, repairing: false,
    crew: SHIP_CLASSES[shipClass]!.crew,
  };
}

/** Ship 1: a human sloop; ship 2: his friend (a bot sloop, the same team); ship 3: a pirate brigantine of the other team, beside both. */
function scene(): World {
  const w: World = {
    tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 },
    ships: [shipOf(1, 'sloop', 0, 3500, 0), shipOf(2, 'sloop', 0, 3530, 0), shipOf(3, 'brigantine', 0, 3515, 1)],
    balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [], net: true,
  } as World;
  for (const s of w.ships) s.nation = s.team === 0 ? 'spain' : 'pirates';
  w.bots.push(newBot(2, 0, w), newBot(3, 1, w));
  applyCommand(w, { type: 'addCaptain', shipId: 1, name: 'ANNA', manualBoarding: false });
  return w;
}

describe('MP-10 a prize in a plunder window', () => {
  it('the friend cannot board the struck prize while the window is open, and can once it is closed', () => {
    const w = scene();
    const [mine, friend, prize] = w.ships as [ShipState, ShipState, ShipState];
    prize.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(canBoard(w, friend, prize)).toBe(true); // before the capture: a struck enemy is fair game
    capture(w, mine, prize, 2, 10, 10);
    expect(inPlunderWindow(w, prize.id)).toBe(true);
    expect(canBoard(w, friend, prize)).toBe(false);
    expect(startBoarding(w, friend, prize)).toBe(false);
    expect(wantsToBoard(w, friend, SHIP_CLASSES[friend.shipClass] as never, prize)).toBe(false);
    expect(w.events.filter((e) => e.type === 'captured').length).toBe(1); // only the human's capture
    w.captains![0]!.prizeWindow = undefined;
    delete w.captains![0]!.prizeWindow;
    expect(inPlunderWindow(w, prize.id)).toBe(false);
  });
});
