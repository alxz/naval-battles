// MP-2 (D107): LAN rules: the world never waits for one person. Windows close by timers (data/net.json).
import { describe, expect, it } from 'vitest';
import { startBoarding, stepBoarding } from './boarding';
import { newBot } from './bot';
import { applyCommand } from './commands';
import { NET, SHIP_CLASSES } from './data';
import { addCaptain, prizeWindowOf } from './captains';
import { capture } from './boarding';
import { prizeSecondsLeft, stepPrizes } from './prize';
import { captainOf } from './captains';
import type { ShipState, World } from './types';

const Y = 3500;

function shipOf(id: number, shipClass: string, y = Y): ShipState {
  return { id, shipClass, x: 0, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false };
}

/** Captain 1 (sloop, manual boarding) beside bot 2; `net` = LAN rules on. */
function pair(b: string, net: boolean): World {
  const pa = SHIP_CLASSES['sloop']!;
  const pb = SHIP_CLASSES[b]!;
  const w: World = { tick: 1, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [shipOf(1, 'sloop'), shipOf(2, b, Y + pa.beam / 2 + pb.beam / 2 + 5)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.ships[0]!.nation = 'pirates';
  w.ships[1]!.nation = 'spain';
  w.bots.push(newBot(2, 1, w));
  addCaptain(w, 1, 'ANNA', true);
  if (net) applyCommand(w, { type: 'setNet', on: true });
  return w;
}

/** Steps of boarding and prizes only (the rest of the world is not needed here); events kept. */
function run(w: World, seconds: number): void {
  for (let t = 0; t < seconds * 30; t++) {
    w.tick++;
    stepBoarding(w, 1 / 30);
    stepPrizes(w, 1 / 30);
  }
}

describe('MP-2 LAN rules: windows with timers', () => {
  it('setNet turns the LAN rules on and off', () => {
    const w = pair('fluyt', false);
    expect(w.net).toBeUndefined();
    applyCommand(w, { type: 'setNet', on: true });
    expect(w.net).toBe(true);
    applyCommand(w, { type: 'setNet', on: false });
    expect(w.net).toBeUndefined();
  });

  it('a plunder window: Solo waits for ever; LAN: after prizeWindowSeconds the bot rule decides', () => {
    for (const net of [false, true]) {
      const w = pair('fluyt', net);
      capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
      expect(prizeWindowOf(w, 1)?.prizeId).toBe(2);
      if (net) expect(prizeSecondsLeft(w, captainOf(w, 1))).toBe(NET.prizeWindowSeconds);
      run(w, NET.prizeWindowSeconds - 1);
      expect(prizeWindowOf(w, 1)?.prizeId).toBe(2); // still open
      if (net) expect(prizeSecondsLeft(w, captainOf(w, 1))).toBe(1);
      w.events = [];
      run(w, 2);
      if (!net) {
        expect(prizeWindowOf(w, 1)?.prizeId).toBe(2);
        expect(prizeSecondsLeft(w, captainOf(w, 1))).toBeUndefined();
        continue;
      }
      expect(prizeWindowOf(w, 1)).toBeUndefined();
      expect(w.events.some((e) => e.type === 'netTimeout' && e.what === 'prize' && e.shipId === 1)).toBe(true);
      expect(w.events.some((e) => e.type === 'prizeChoice' && e.byShipId === 1)).toBe(true); // a decision was made (prize, sink or release)
    }
  });

  it('a wave plan: Solo waits; LAN: after boardPlanSeconds the wave comes AUTO', () => {
    for (const net of [false, true]) {
      const w = pair('brigantine', net);
      startBoarding(w, w.ships[0]!, w.ships[1]!);
      run(w, NET.boardPlanSeconds - 1);
      expect(w.boardings?.[0]?.waiting).toBe('attacker');
      expect(w.boardings?.[0]?.round).toBe(0);
      w.events = [];
      run(w, 2);
      const waves = w.events.filter((e) => e.type === 'boardWave').length;
      if (!net) {
        expect(waves).toBe(0);
        expect(w.boardings?.[0]?.waiting).toBe('attacker');
      } else {
        expect(waves).toBe(1);
        expect(w.events.some((e) => e.type === 'netTimeout' && e.what === 'plan' && e.shipId === 1)).toBe(true);
      }
    }
  });

  it('a ransom demand: Solo waits; LAN: after parleyAnswerSeconds it is refused', () => {
    for (const net of [false, true]) {
      const w = pair('brigantine', net);
      w.ships[0]!.gold = 500;
      // the bot grapples the captain and asks a ransom
      startBoarding(w, w.ships[1]!, w.ships[0]!);
      const b = w.boardings![0]!;
      b.parley = { share: 0.3, from: 'attacker' };
      run(w, NET.parleyAnswerSeconds - 1);
      expect(w.boardings?.[0]?.waiting).toBe('parley');
      w.events = [];
      run(w, 2);
      if (!net) {
        expect(w.boardings?.[0]?.parley).toBeDefined();
        continue;
      }
      expect(w.boardings?.[0]?.parley).toBeUndefined();
      expect(w.events.some((e) => e.type === 'parleyRefused' && e.shipId === 1)).toBe(true);
      expect(w.events.some((e) => e.type === 'netTimeout' && e.what === 'answer' && e.shipId === 1)).toBe(true);
      expect(w.ships[0]!.gold).toBe(500); // nothing paid
    }
  });

  it('an answer in time stops the timer (the plan is taken, no timeout)', () => {
    const w = pair('brigantine', true);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    run(w, NET.boardPlanSeconds - 2);
    applyCommand(w, { type: 'boardPlan', shipId: 1, plan: { ropes: 6, boarders: 30, snipers: 6, holders: 4, style: 'rush', grape: false, grenades: false, armour: false, rum: false } });
    w.events = [];
    run(w, 0.2);
    expect(w.events.filter((e) => e.type === 'boardWave')).toHaveLength(1);
    expect(w.events.some((e) => e.type === 'netTimeout')).toBe(false);
    expect(w.boardings?.[0]?.waitSeconds ?? 0).toBeLessThan(1);
  });
});
