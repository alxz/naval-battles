// M4e-2 (D102): waves in the world: plans by commands, the player's side waiting, ransom, ropes, stock, bots.
import { describe, expect, it } from 'vitest';
import { boardStock, startBoarding, stepBoarding } from './boarding';
import { goldOf } from './purse';
import { botAnswersOffer, botAnswersRansom, botParleyShare, pickStyle, presetAttack, presetDefence, presetFor } from './boardingBot';
import { newBot } from './bot';
import { applyCommand } from './commands';
import { crewOf } from './condition';
import { SHIP_CLASSES, WAVE } from './data';
import { PORTS } from './port';
import type { AttackPlan, DefencePlan, ShipState, World } from './types';
import { addCaptain } from './captains';

const Y = 3500;

function shipOf(id: number, shipClass: string, y = Y): ShipState {
  return { id, shipClass, x: 0, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false };
}

function pair(a: string, b: string, seed = 7): World {
  const pa = SHIP_CLASSES[a]!;
  const pb = SHIP_CLASSES[b]!;
  const w: World = { tick: 1, rngState: seed, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [shipOf(1, a), shipOf(2, b, Y + pa.beam / 2 + pb.beam / 2 + 5)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  return w;
}

function run(w: World, seconds: number): void {
  for (let t = 0; t < seconds * 30; t++) {
    w.tick++;
    stepBoarding(w, 1 / 30);
  }
}

const RUSH: AttackPlan = { ropes: 6, boarders: 30, snipers: 6, holders: 4, style: 'rush', grape: false, grenades: false, armour: false, rum: false };
const LINES: DefencePlan = { line1: 20, line2: 10, snipers: 4, cutters: 4, style: 'hold', nets: false, grenades: false, armour: false, rum: false };

describe('M4e-2 the planner', () => {
  it('the preset by strength and morale: strong RUSH, weak or shaken CAREFUL, else BALANCED', () => {
    expect(presetFor(2, 0.75)).toBe('rush');
    expect(presetFor(1, 0.75)).toBe('balanced');
    expect(presetFor(0.5, 0.75)).toBe('careful');
    expect(presetFor(2, 0.2)).toBe('careful');
  });
  it('a preset attack fits the crew: RUSH sends more boarders than CAREFUL, and every plan keeps the reserve', () => {
    const rush = presetAttack('rush', 60, 12, 4, 0, false, 'rush');
    const careful = presetAttack('careful', 60, 12, 4, 0, false, 'hold');
    expect(rush.boarders).toBeGreaterThan(careful.boarders);
    expect(careful.snipers).toBeGreaterThan(rush.snipers);
    for (const p of [rush, careful]) expect(p.boarders + p.snipers + p.holders).toBeLessThanOrEqual(Math.floor(60 * (1 - WAVE.reserveShare)));
  });
  it('a preset defence puts the crew into lines and cutters', () => {
    const d = presetDefence('balanced', 40, 6, 4, 'hold');
    expect(d.line1 + d.line2 + d.snipers + d.cutters).toBeLessThanOrEqual(40);
    expect(d.line1).toBeGreaterThan(d.line2);
    expect(d.cutters).toBeGreaterThan(0);
  });
  it('the style: it counters the last enemy style about half the time, and is not always the same', () => {
    const w = pair('sloop', 'fluyt');
    const seen = new Set<string>();
    let counter = 0;
    for (let i = 0; i < 200; i++) {
      const s = pickStyle(w, 'rush', 'balanced');
      seen.add(s);
      if (s === 'hold') counter++;
    }
    expect(seen.size).toBe(3);
    expect(counter / 200).toBeGreaterThan(0.45);
    expect(counter / 200).toBeLessThan(0.8);
  });
  it('a ransom is asked at most maxParleys times, only from the wave parleyMinWave, with a chance', () => {
    const w = pair('sloop', 'fluyt');
    expect(botParleyShare(w, 1, 0, 0.5, 2)).toBe(0);
    expect(botParleyShare(w, 3, WAVE.maxParleys, 0.5, 2)).toBe(0);
    let asked = 0;
    for (let i = 0; i < 400; i++) if (botParleyShare(w, 3, 0, 0.3, 2) > 0) asked++;
    expect(asked / 400).toBeGreaterThan(0.03);
    expect(asked / 400).toBeLessThan(0.2);
  });
  it('the defender pays when it is losing and the price is at most 75%; always when its morale is gone; never when strong', () => {
    expect(botAnswersRansom(20, 60, 0.6, 0.5)).toBe('accept');
    expect(botAnswersRansom(20, 60, 0.6, 1)).toBe('refuse');
    expect(botAnswersRansom(50, 60, 0.2, 1)).toBe('accept');
    expect(botAnswersRansom(60, 40, 0.7, 0.5)).toBe('refuse');
  });
});

describe('M4e-2 waves in the world', () => {
  it('a bot pair fights a wave every waveSeconds and the log gets one event per wave', () => {
    const w = pair('sloop', 'brigantine');
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    run(w, WAVE.waveSeconds - 1);
    expect(w.events.filter((e) => e.type === 'boardWave')).toHaveLength(0);
    run(w, 2);
    expect(w.events.filter((e) => e.type === 'boardWave')).toHaveLength(1);
    expect(w.boardings?.[0]?.report?.wave).toBe(1);
  });
  it('the ropes thrown leave the stock and the ropes still holding come back at the end', () => {
    const w = pair('sloop', 'fluyt');
    const sloop = w.ships[0]!;
    startBoarding(w, sloop, w.ships[1]!);
    run(w, WAVE.waveSeconds + 1);
    const thrown = w.boardings?.[0]?.ropes ?? 0;
    const cut = w.events.find((e) => e.type === 'boardWave');
    expect(cut).toBeDefined();
    expect(boardStock(sloop).ropes).toBeLessThan(WAVE.stock['sloop']!.ropes);
    run(w, 60);
    expect(w.boardings).toBeUndefined();
    expect(boardStock(sloop).ropes).toBeGreaterThanOrEqual(WAVE.stock['sloop']!.ropes - 10);
    expect(thrown).toBeGreaterThanOrEqual(0);
  });
  it('a plan by command is used by that wave; the other side is made by the planner', () => {
    const w = pair('sloop', 'brigantine');
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'boardPlan', shipId: 1, plan: { ...RUSH, ropes: 3, boarders: 20, snipers: 0, holders: 0 } });
    expect(w.boardings?.[0]?.attPlan?.ropes).toBe(3);
    run(w, WAVE.waveSeconds + 1);
    const wave = w.events.find((e) => e.type === 'boardWave');
    expect(wave?.type === 'boardWave' ? wave.ropesCut + wave.ropesLeft : 0).toBe(3); // (all three may be cut in this wave: then the ships have parted)
    expect(w.boardings?.[0]?.attPlan).toBeUndefined();
  });
  it('a defence plan is taken for the defender and an attack plan is ignored from it', () => {
    const w = pair('sloop', 'brigantine');
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'boardPlan', shipId: 2, plan: LINES });
    applyCommand(w, { type: 'boardPlan', shipId: 2, plan: RUSH });
    expect(w.boardings?.[0]?.defPlan?.line1).toBe(20);
    expect(w.boardings?.[0]?.attPlan).toBeUndefined();
  });
  it('the player side waits for his plan when the boarding is manual; then the wave comes at once', () => {
    const w = pair('sloop', 'brigantine');
    addCaptain(w, 1, 'YOU', true);
    w.bots = w.bots.filter((b) => b.shipId !== 1);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    run(w, 30);
    expect(w.events.filter((e) => e.type === 'boardWave')).toHaveLength(0);
    expect(w.boardings?.[0]?.waiting).toBe('attacker');
    applyCommand(w, { type: 'boardPlan', shipId: 1, plan: RUSH });
    run(w, 0.2);
    expect(w.events.filter((e) => e.type === 'boardWave')).toHaveLength(1);
  });
  it('without the manual flag the player is AUTO: the wave comes by itself', () => {
    const w = pair('sloop', 'brigantine');
    addCaptain(w, 1, 'YOU', false);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    run(w, WAVE.waveSeconds + 1);
    expect(w.events.filter((e) => e.type === 'boardWave')).toHaveLength(1);
  });
  it('a ransom: the attacker asks, the defender accepts: gold moves, the ships part, nobody is captured', () => {
    const w = pair('sloop', 'fluyt');
    const [att, def] = [w.ships[0]!, w.ships[1]!];
    def.crew = 8;
    const gold = goldOf(w, def);
    const mine = goldOf(w, att);
    startBoarding(w, att, def);
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 0.75 });
    expect(w.boardings?.[0]?.parley?.share).toBe(0.75);
    run(w, 0.1);
    const r = w.events.find((e) => e.type === 'ransom');
    expect(r).toBeDefined();
    expect(goldOf(w, att)).toBe(mine + Math.round(gold * 0.75));
    expect(goldOf(w, def)).toBe(gold - Math.round(gold * 0.75));
    expect(w.boardings).toBeUndefined();
    expect(att.boardCooldown).toBeGreaterThan(0);
    expect(w.events.some((e) => e.type === 'captured')).toBe(false);
  });
  it('a manual defender answers the ransom himself: refuse keeps the fight; accept pays', () => {
    const w = pair('sloop', 'fluyt');
    addCaptain(w, 2, 'YOU', true);
    w.bots = w.bots.filter((b) => b.shipId !== 2);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 0.5 });
    run(w, 1);
    expect(w.boardings?.[0]?.waiting).toBe('parley');
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'refuse' });
    expect(w.boardings?.[0]?.parley).toBeUndefined();
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 0.75 });
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'accept' });
    expect(w.events.some((e) => e.type === 'ransom')).toBe(true);
  });
  it('only maxParleys offers; the side that did not make the offer answers it (M4e-4: the defender may offer too)', () => {
    const w = pair('sloop', 'fluyt');
    addCaptain(w, 2, 'YOU', true);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'boardParley', shipId: 9, share: 0.5 }); // not in this boarding
    expect(w.boardings?.[0]?.parley).toBeUndefined();
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 0.5 });
    applyCommand(w, { type: 'boardParley', shipId: 2, share: 0.5 }); // one offer at a time
    expect(w.boardings?.[0]?.parley?.from).toBe('attacker');
    applyCommand(w, { type: 'boardAnswer', shipId: 1, answer: 'accept' });
    expect(w.events.some((e) => e.type === 'ransom')).toBe(false);
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'refuse' });
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 0.75 });
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'refuse' });
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 1 });
    expect(w.boardings?.[0]?.parley).toBeUndefined();
    expect(w.boardings?.[0]?.parleys).toBe(WAVE.maxParleys);
  });
  it('men lost are taken from the ships; every boarding ends within maxWaves', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const w = pair('brigantine', 'sloop', seed);
      const before = crewOf(w.ships[0]!) + crewOf(w.ships[1]!);
      startBoarding(w, w.ships[0]!, w.ships[1]!);
      run(w, WAVE.waveSeconds * WAVE.maxWaves + 2);
      expect(w.boardings).toBeUndefined();
      expect(crewOf(w.ships[0]!) + crewOf(w.ships[1]!)).toBeLessThanOrEqual(before);
      expect(w.events.filter((e) => e.type === 'boardWave').length).toBeLessThanOrEqual(WAVE.maxWaves);
    }
  });
  it('in port the ropes and items are filled up free', () => {
    const w = pair('sloop', 'fluyt');
    w.ships[0]!.boardRopes = 1;
    w.ships[0]!.boardItems = 0;
    w.tick = 30;
    stepBoarding(w, 1 / 30);
    expect(boardStock(w.ships[0]!).ropes).toBe(1); // open sea: no refill
    const port = PORTS[0]!;
    w.ships[0]!.x = port.x;
    w.ships[0]!.y = port.y;
    w.ships[0]!.team = 5;
    stepBoarding(w, 1 / 30);
    expect(boardStock(w.ships[0]!).ropes).toBe(WAVE.stock['sloop']!.ropes);
    expect(boardStock(w.ships[0]!).items).toBe(WAVE.stock['sloop']!.items);
  });
});

describe('M4e-3 the attacker screen rules', () => {
  it('a captain without manual boarding defends AUTO (the wave comes by itself)', () => {
    const w = pair('brigantine', 'sloop');
    addCaptain(w, 2, 'YOU', false);
    w.bots = w.bots.filter((b) => b.shipId !== 2);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    run(w, WAVE.waveSeconds + 1);
    expect(w.events.filter((e) => e.type === 'boardWave').length).toBeGreaterThanOrEqual(1);
  });
  it('LEAVE: only the attacker; the ropes come back, a cooldown, a withdrew event', () => {
    const w = pair('sloop', 'brigantine');
    const sloop = w.ships[0]!;
    addCaptain(w, 1, 'YOU', true);
    startBoarding(w, sloop, w.ships[1]!);
    applyCommand(w, { type: 'boardLeave', shipId: 2 });
    expect(w.boardings?.length).toBe(1);
    applyCommand(w, { type: 'boardLeave', shipId: 1 });
    expect(w.boardings).toBeUndefined();
    expect(w.events.some((e) => e.type === 'withdrew' && e.shipId === 1)).toBe(true);
    expect(sloop.boardCooldown).toBeGreaterThan(0);
    expect(boardStock(sloop).ropes).toBe(WAVE.stock['sloop']!.ropes);
  });
});

describe('M4e-3 audit: events of the player commands', () => {
  it('the events a player command makes (grapple, leave) come out of the simulation', async () => {
    const { Simulation } = await import('./simulation');
    const w = pair('sloop', 'brigantine');
    addCaptain(w, 1, 'YOU', true);
    w.bots = w.bots.filter((b) => b.shipId !== 1);
    const sim = new Simulation(w);
    sim.queueCommand({ type: 'board', shipId: 1, targetId: 2 });
    sim.update(1 / 30 + 1e-6);
    expect(sim.takeEvents().some((e) => e.type === 'boarding' && e.shipId === 1)).toBe(true);
    sim.queueCommand({ type: 'boardLeave', shipId: 1 });
    sim.update(1 / 30 + 1e-6);
    expect(sim.takeEvents().some((e) => e.type === 'withdrew' && e.shipId === 1)).toBe(true);
  });
});

describe('M4e-4 the defender: offers, answers, striking', () => {
  function defending(): { w: ReturnType<typeof pair>; att: ShipState; me: ShipState } {
    const w = pair('brigantine', 'sloop');
    addCaptain(w, 2, 'YOU', true);
    w.bots = w.bots.filter((b) => b.shipId !== 2);
    const att = w.ships[0]!;
    const me = w.ships[1]!;
    me.gold = 400;
    startBoarding(w, att, me);
    return { w, att, me };
  }
  it('a bot attacker takes half when its odds are poor, three quarters when fair, only all of it when strong and shaken; no gold: no deal', () => {
    expect(botAnswersOffer(30, 30, 0.7, 0.5, 400)).toEqual({ answer: 'accept' });
    expect(botAnswersOffer(45, 30, 0.7, 0.75, 400)).toEqual({ answer: 'accept' });
    expect(botAnswersOffer(90, 30, 0.7, 1, 400)).toEqual({ answer: 'refuse' });
    expect(botAnswersOffer(90, 30, 0.4, 1, 400)).toEqual({ answer: 'accept' });
    expect(botAnswersOffer(30, 30, 0.7, 1, 0)).toEqual({ answer: 'refuse' });
  });
  it('BS-1a: one step too little: he names his own sum (your fight, 60 against 47: half is not enough, he wants 75%); two steps: no; under 100 gold: no', () => {
    expect(botAnswersOffer(60, 47, 0.7, 0.5, 3747)).toEqual({ answer: 'counter', share: 0.75 });
    expect(botAnswersOffer(90, 30, 0.4, 0.75, 400)).toEqual({ answer: 'counter', share: 1 });
    expect(botAnswersOffer(90, 30, 0.4, 0.5, 400)).toEqual({ answer: 'refuse' });
    expect(botAnswersOffer(30, 30, 0.7, 0.5, 190)).toEqual({ answer: 'refuse' });
    expect(botAnswersOffer(60, 47, 0.7, 0.5, 120)).toEqual({ answer: 'refuse' });
  });
  it('the player as defender waits for his plan: no wave comes by itself', () => {
    const { w } = defending();
    run(w, WAVE.waveSeconds * 2);
    expect(w.events.some((e) => e.type === 'boardWave')).toBe(false);
    expect(w.boardings?.[0]?.waiting).toBe('defender');
  });
  it('the defender offers; the bot attacker answers at once (refused: an event, the fight goes on; accepted: gold moves, the ships part)', () => {
    const { w, att, me } = defending();
    applyCommand(w, { type: 'boardParley', shipId: 2, share: 0.5 });
    expect(w.boardings?.[0]?.parley?.from).toBe('defender');
    run(w, 0.1);
    const accepted = w.events.some((e) => e.type === 'ransom');
    const refused = w.events.some((e) => e.type === 'parleyRefused' && e.from === 'defender');
    const countered = w.events.some((e) => e.type === 'parleyCounter' && e.targetId === 2); // BS-1a: or he names his own sum
    expect(accepted || refused || countered).toBe(true);
    if (accepted) expect(att.gold).toBeGreaterThan(0);
    else expect(me.gold).toBe(400);
  });
  it('a bot demand: the player answers REFUSE (an event, the boarding goes on) or PAY', () => {
    const { w, me } = defending();
    w.boardings![0]!.parley = { share: 0.5, from: 'attacker' };
    applyCommand(w, { type: 'boardAnswer', shipId: 1, answer: 'accept' }); // the wrong side: ignored
    expect(w.boardings?.[0]?.parley).toBeDefined();
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'refuse' });
    expect(w.events.some((e) => e.type === 'parleyRefused')).toBe(true);
    expect(w.boardings?.length).toBe(1);
    w.boardings![0]!.parley = { share: 0.5, from: 'attacker' };
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'accept' });
    expect(me.gold).toBe(200);
    expect(w.boardings).toBeUndefined();
  });
  it('STRIKE: only the defender; the attacker takes the ship (yielded, then captured)', () => {
    const { w } = defending();
    applyCommand(w, { type: 'boardYield', shipId: 1 });
    expect(w.boardings?.length).toBe(1);
    applyCommand(w, { type: 'boardYield', shipId: 2 });
    expect(w.boardings).toBeUndefined();
    expect(w.events.some((e) => e.type === 'yielded' && e.shipId === 2)).toBe(true);
    expect(w.events.some((e) => e.type === 'captured' && e.shipId === 2 && e.byShipId === 1)).toBe(true);
  });
});

describe('M4g-5 a ransom asked in the step of the player plan', () => {
  it('the screen is told to wait in that same step (one step per order must not leave the screen waiting)', () => {
    let asked = 0;
    for (let seed = 1; seed <= 200 && asked < 3; seed++) {
      const w = pair('sloop', 'sloop', seed);
      applyCommand(w, { type: 'addCaptain', shipId: 2, name: 'YOU', manualBoarding: true });
      startBoarding(w, w.ships[0]!, w.ships[1]!);
      const b = w.boardings![0]!;
      b.round = 1;
      applyCommand(w, { type: 'boardPlan', shipId: 2, plan: LINES });
      w.tick++;
      stepBoarding(w, 1 / 30);
      if (b.parley) {
        asked++;
        expect(b.parley.from).toBe('attacker');
        expect(b.waiting).toBe('parley');
      }
    }
    expect(asked).toBeGreaterThan(0);
  });
});
