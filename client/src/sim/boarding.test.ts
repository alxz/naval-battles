// M4-2 (D93, D94): boarding and capture.
import { describe, expect, it } from 'vitest';
import { crewCap } from './data';
import { boardingOf, boardingPower, canBoard, cargoMoved, menWhoJoin, roundLoss, startBoarding, stepBoarding } from './boarding';
import { goldOf } from './purse';
import { isBoldPair, newBot, wantsToBoard } from './bot';
import { applyCommand } from './commands';
import { hullGap } from './collide';
import { crewOf } from './condition';
import { BOARDING, SHIP_CLASSES, WAVE } from './data';
import { strike } from './surrender';
import { prizeCrewFor } from './prize';
import type { ShipState, World } from './types';

const Y = 3500; // open sea, far from every port

function emptyWorld(ships: ShipState[], rngState = 7): World {
  return { tick: 0, rngState, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}

function shipOf(id: number, shipClass: string, x = 0, y = Y): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false,
  };
}

/** Two ships side by side (parallel, heading east) with this gap between the hulls. */
function pair(a: string, b: string, gapM = 5, rng = 7): World {
  const pa = SHIP_CLASSES[a]!;
  const pb = SHIP_CLASSES[b]!;
  const w = emptyWorld([shipOf(1, a), shipOf(2, b, 0, Y + pa.beam / 2 + pb.beam / 2 + gapM)], rng);
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  return w;
}

function run(w: World, seconds: number): void {
  for (let t = 0; t < seconds * 30; t++) stepBoarding(w, 1 / 30);
}

describe('M4-2 boarding: formulas', () => {
  it('power: men x (1 + 0.04 Battle + 0.03 Morale) x roll; defender x1.1; a beaten crew x0.7', () => {
    expect(boardingPower(50, 60, 0, 0, 1, false)).toBeCloseTo(50);
    expect(boardingPower(50, 60, 5, 0, 1, false)).toBeCloseTo(50 * (1 + 5 * BOARDING.battleBonus));
    expect(boardingPower(50, 60, 0, 4, 1.2, false)).toBeCloseTo(50 * (1 + 4 * BOARDING.moraleBonus) * 1.2);
    expect(boardingPower(50, 60, 0, 0, 1, true)).toBeCloseTo(50 * BOARDING.defenderBonus);
    expect(boardingPower(10, 60, 0, 0, 1, false)).toBeCloseTo(10 * BOARDING.beatenFactor);
  });
  it('a round kills k x the other power, never more than the crew there is', () => {
    expect(roundLoss(50, 100)).toBe(Math.round(50 * BOARDING.lossPerPower));
    expect(roundLoss(500, 3)).toBe(3);
  });
  it('D64: 5% of the beaten crew join, never above the winner full crew', () => {
    expect(menWhoJoin(40, 50, 60)).toBe(2); // above 70% of the full crew: only the 5%
    expect(menWhoJoin(40, 59, 60)).toBe(1);
    expect(menWhoJoin(40, 60, 60)).toBe(0);
  });
  it('M4c-9 (D101): a winner below 70% of its full crew also presses captives into service (35% in all), up to the full crew', () => {
    expect(menWhoJoin(40, 30, 60)).toBe(14);
    expect(menWhoJoin(40, 41, 60)).toBe(14); // 41 / 60 = 68%
    expect(menWhoJoin(40, 42, 60)).toBe(2); // 70%: not short any more
    expect(menWhoJoin(10, 5, 60)).toBe(4); // 35% of 10 = 3.5 -> 4
    expect(menWhoJoin(100, 10, 20)).toBe(10); // never above the full crew
  });
  it('plunder moves the cargo the winner hold still takes', () => {
    expect(cargoMoved(1, 300, 0, 40)).toBe(40);
    expect(cargoMoved(0.5, 100, 0, 200)).toBe(50);
    expect(cargoMoved(0.5, 100, 1, 200)).toBe(0);
  });
  it('the gold aboard is rolled once from the class range', () => {
    const w = emptyWorld([shipOf(1, 'fluyt')]);
    const g = goldOf(w, w.ships[0]!);
    const f = SHIP_CLASSES['fluyt']!;
    expect(g).toBeGreaterThanOrEqual(f.goldMin!);
    expect(g).toBeLessThanOrEqual(f.goldMax!);
    expect(goldOf(w, w.ships[0]!)).toBe(g);
  });
  it('hull gap: two parallel hulls 5 m apart', () => {
    const w = pair('sloop', 'fluyt', 5);
    expect(hullGap(w.ships[0]!, SHIP_CLASSES['sloop']!, w.ships[1]!, SHIP_CLASSES['fluyt']!)).toBeCloseTo(5);
  });
});

describe('M4-2 boarding: when it is allowed', () => {
  it('within 15 m and slow: yes; too far, too fast, aground, waiting after a repelled try: no', () => {
    expect(canBoard(pair('sloop', 'fluyt', 10), pair('sloop', 'fluyt', 10).ships[0]!, pair('sloop', 'fluyt', 10).ships[1]!)).toBe(true);
    const far = pair('sloop', 'fluyt', BOARDING.rangeM + 5);
    expect(canBoard(far, far.ships[0]!, far.ships[1]!)).toBe(false);
    const fast = pair('sloop', 'fluyt', 5);
    fast.ships[0]!.speed = BOARDING.relSpeedMps + 2;
    expect(canBoard(fast, fast.ships[0]!, fast.ships[1]!)).toBe(false);
    fast.ships[1]!.speed = BOARDING.relSpeedMps + 2; // both at the same speed and heading: relative speed 0
    expect(canBoard(fast, fast.ships[0]!, fast.ships[1]!)).toBe(true);
    const ag = pair('sloop', 'fluyt', 5);
    ag.ships[1]!.aground = true;
    expect(canBoard(ag, ag.ships[0]!, ag.ships[1]!)).toBe(false);
    const cd = pair('sloop', 'fluyt', 5);
    cd.ships[0]!.boardCooldown = 10;
    expect(canBoard(cd, cd.ships[0]!, cd.ships[1]!)).toBe(false);
  });
});

describe('M4-2 boarding: the fight', () => {
  it('a struck ship is taken at once: plunder, men join; the captor with men to spare sends it as a prize (M4-3)', () => {
    const w = pair('sloop', 'fluyt', 5);
    const [sloop, fluyt] = [w.ships[0]!, w.ships[1]!];
    sloop.crew = 40;
    fluyt.cargo = 0.8;
    strike(w, fluyt, 1, 'hit', 1);
    const gold = goldOf(w, fluyt);
    applyCommand(w, { type: 'board', shipId: 1, targetId: 2 });
    const cap = w.events.find((e) => e.type === 'captured');
    expect(cap).toMatchObject({ shipId: 2, byShipId: 1, rounds: 0, gold, cargoT: SHIP_CLASSES['sloop']!.holdT });
    expect(sloop.gold).toBeGreaterThanOrEqual(gold);
    expect(sloop.cargo).toBeCloseTo(1);
    expect(crewOf(sloop)).toBe(40 + menWhoJoin(SHIP_CLASSES['fluyt']!.crew, 40, crewCap('sloop')) - prizeCrewFor('fluyt'));
    expect(fluyt.sunk).toBe(false);
    expect(fluyt.prizeOf?.captorId).toBe(1);
    expect(w.events.some((e) => e.type === 'prizeChoice' && e.shipId === 2 && e.choice === 'prize')).toBe(true);
  });
  it('a full sloop (60) takes a fighting fluyt (18) within a few rounds; the pair stays locked meanwhile', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const w = pair('sloop', 'fluyt', 5, seed);
      expect(startBoarding(w, w.ships[0]!, w.ships[1]!)).toBe(true);
      expect(boardingOf(w, 2)).toBeDefined();
      w.ships[0]!.x += 30; // the attacker moves: the defender follows
      stepBoarding(w, 1 / 30);
      expect(w.ships[1]!.x).toBeCloseTo(w.ships[0]!.x);
      run(w, WAVE.waveSeconds * WAVE.maxWaves + 2);
      expect(w.events.some((e) => e.type === 'captured' && e.shipId === 2) || w.events.some((e) => e.type === 'ransom')).toBe(true); // a ransom may end it too (5%)
      expect(w.boardings).toBeUndefined();
    }
  });
  it('a fluyt crew (18) that boards a full sloop (60) is thrown back and waits before the next try', () => {
    const w = pair('fluyt', 'sloop', 5);
    expect(startBoarding(w, w.ships[0]!, w.ships[1]!)).toBe(true);
    run(w, WAVE.waveSeconds * WAVE.maxWaves + 2);
    expect(w.events.some((e) => (e.type === 'repelled' || e.type === 'parted') && e.shipId === 1)).toBe(true); // thrown back, or every rope cut
    expect(w.ships[1]!.sunk).toBe(false);
    expect(w.ships[0]!.boardCooldown).toBeGreaterThan(0);
    expect(crewOf(w.ships[0]!)).toBeLessThan(SHIP_CLASSES['fluyt']!.crew);
  });
  it('locked ships cannot fire', () => {
    const w = pair('sloop', 'brigantine', 5);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'fire', shipId: 1, side: 'starboard' });
    applyCommand(w, { type: 'fire', shipId: 2, side: 'port' });
    expect(w.pendingShots).toHaveLength(0);
  });
  it('a third ship sinks one of the pair: the boarding ends', () => {
    const w = pair('sloop', 'brigantine', 5);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    w.ships[1]!.sunk = true;
    stepBoarding(w, 1 / 30);
    expect(w.boardings).toBeUndefined();
  });
});

describe('M4-2 boarding: bots', () => {
  it('any hunter goes to take a struck enemy; nobody boards a ship in peace', () => {
    const w = pair('brigantine', 'fluyt', 200);
    strike(w, w.ships[1]!, 1, 'hit', 1);
    expect(wantsToBoard(w, w.ships[0]!, SHIP_CLASSES['brigantine']!, w.ships[1]!)).toBe(true);
  });
  it('a pirate boards a slow, weakly manned enemy; a nation warship only a pirate or a trader (M4g-2)', () => {
    const w = pair('sloop', 'fluyt', 100);
    const fluyt = w.ships[1]!;
    fluyt.crew = 12;
    fluyt.speed = 1;
    w.ships[0]!.nation = 'pirates';
    expect(wantsToBoard(w, w.ships[0]!, SHIP_CLASSES['sloop']!, fluyt)).toBe(true);
    w.ships[0]!.nation = 'england';
    expect(wantsToBoard(w, w.ships[0]!, SHIP_CLASSES['sloop']!, fluyt)).toBe(true); // a slow enemy trader: a prize
    fluyt.shipClass = 'brigantine';
    fluyt.nation = 'spain';
    expect(wantsToBoard(w, w.ships[0]!, SHIP_CLASSES['sloop']!, fluyt)).toBe(false); // a slow enemy warship of a nation: no
    fluyt.nation = 'pirates';
    expect(wantsToBoard(w, w.ships[0]!, SHIP_CLASSES['sloop']!, fluyt)).toBe(true); // a slow pirate: the bounty
    fluyt.shipClass = 'fluyt';
    fluyt.nation = 'england';
    w.ships[0]!.nation = 'pirates';
    fluyt.speed = 8; // under sail and sound: no boarding (unless the pirate is bold, M4-9)
    expect(wantsToBoard(w, w.ships[0]!, SHIP_CLASSES['sloop']!, fluyt, { ...BOARDING, botBoldShare: 0 })).toBe(false);
  });
  it('M4-6: a pirate takes a hurt trader that still runs, close by; a sound one it shoots first', () => {
    const w = pair('brigantine', 'fluyt', 250);
    const [pirate, fluyt] = [w.ships[0]!, w.ships[1]!];
    pirate.nation = 'pirates';
    fluyt.crew = 10;
    fluyt.speed = 8;
    fluyt.sailLevel = 1;
    const careful = { ...BOARDING, botBoldShare: 0 }; // no bold pirates here (M4-9 has its own test)
    expect(wantsToBoard(w, pirate, SHIP_CLASSES['brigantine']!, fluyt, careful)).toBe(false); // sound
    fluyt.hull = SHIP_CLASSES['fluyt']!.hullPoints * 0.3;
    expect(wantsToBoard(w, pirate, SHIP_CLASSES['brigantine']!, fluyt)).toBe(true); // hurt and close
    fluyt.x = pirate.x + 450; // too far for the trader rule
    expect(wantsToBoard(w, pirate, SHIP_CLASSES['brigantine']!, fluyt, careful)).toBe(false);
  });
});

describe('M4-9 bold pirates and the caravel', () => {
  it('a bold pair boards a sound target when the pirate has botBoldRatio x its crew; a careful or outnumbered pirate does not', () => {
    const w = pair('brigantine', 'sloop', 250);
    const [pirate, target] = [w.ships[0]!, w.ships[1]!];
    pirate.nation = 'pirates';
    target.speed = 8;
    target.sailLevel = 1;
    const all = { ...BOARDING, botBoldShare: 1.01 };
    const none = { ...BOARDING, botBoldShare: 0 };
    pirate.crew = 100;
    target.crew = 40;
    expect(wantsToBoard(w, pirate, SHIP_CLASSES['brigantine']!, target, all)).toBe(true);
    expect(wantsToBoard(w, pirate, SHIP_CLASSES['brigantine']!, target, none)).toBe(false);
    target.crew = 120; // the pirate has less than botBoldRatio x its crew
    expect(wantsToBoard(w, pirate, SHIP_CLASSES['brigantine']!, target, all)).toBe(false);
  });
  it('isBoldPair is stable and true for about its share of the pairs', () => {
    expect(isBoldPair(3, 9, 0.3)).toBe(isBoldPair(3, 9, 0.3));
    let n = 0;
    for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) if (isBoldPair(a, b, 0.3)) n++;
    expect(n / 400).toBeGreaterThan(0.2);
    expect(n / 400).toBeLessThan(0.4);
  });
});

describe('M4-10 a defender strikes in a boarding only when it is losing', () => {
  it('more men than the boarders: no strike, even with a beaten crew; the boarders are thrown back', () => {
    const w = pair('sloop', 'brigantine', 5);
    const [att, def] = [w.ships[0]!, w.ships[1]!];
    att.crew = 12; // a weak boarding party
    def.crew = 17; // under 20% of 90: a strike would be certain if it were allowed
    startBoarding(w, att, def);
    run(w, WAVE.waveSeconds * WAVE.maxWaves + 2);
    expect(w.events.some((e) => e.type === 'captured')).toBe(false);
    expect(w.events.some((e) => e.type === 'repelled' || e.type === 'parted' || e.type === 'ransom')).toBe(true);
  });
});
