// BS-1a: cries, posts, the mast tops, officers, pikes, the wounded, the attacker's own sum.
import { describe, expect, it } from 'vitest';
import { boardStock, crewKind, startBoarding, stepBoarding } from './boarding';
import { fitAttack, fitDefence, nestPlaces, officerFactor, officersLeft, pikeFactor, resolveWave, shootOfficer, styleBeats } from './boarding2';
import type { WaveInput } from './boarding2';
import { bosunAttackPost, bosunDefencePost, makeCry, pickStyle, postAttack, postDefence, ransomWanted } from './boardingBot';
import { newBot } from './bot';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { BOARD_CRIES, SHIP_CLASSES, WAVE } from './data';
import { PORTS } from './port';
import { presetDefencePlan } from '../view/boardingPlan';
import type { AttackPlan, DefencePlan, ShipState, WaveStyle, World } from './types';

const Y = 3500;
const ship = (id: number, c: string, y = Y): ShipState => ({ id, shipClass: c, x: 0, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[c]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false });
function pair(a: string, d: string, seed = 7): World {
  const w: World = { tick: 1, rngState: seed, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [ship(1, a), ship(2, d, Y + SHIP_CLASSES[a]!.beam / 2 + SHIP_CLASSES[d]!.beam / 2 + 5)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  return w;
}
function run(w: World, seconds: number): void {
  for (let t = 0; t < seconds * 30; t++) {
    w.tick++;
    stepBoarding(w, 1 / 30);
  }
}
/** You (ship 2) defend by hand; the attacker is a bot. */
function defending(seed = 7, crewA = 60, crewD = 47): World {
  const w = pair('sloop', 'sloop', seed);
  w.ships[0]!.crew = crewA;
  w.ships[1]!.crew = crewD;
  w.ships[1]!.gold = 3747;
  addCaptain(w, 2, 'YOU', true);
  startBoarding(w, w.ships[0]!, w.ships[1]!);
  return w;
}
const A: AttackPlan = { ropes: 4, boarders: 24, snipers: 0, holders: 0, style: 'volley', grape: false, grenades: false, armour: false, rum: false };
const D: DefencePlan = { line1: 20, line2: 0, snipers: 0, cutters: 0, style: 'volley', nets: false, grenades: false, armour: false, rum: false };
const input = (over: Partial<WaveInput> = {}): WaveInput => ({ ropes: 4, a: A, d: D, aSkill: 0, dSkill: 0, aVeteran: 0, dVeteran: 0, aMorale: 0.75, dMorale: 0.75, dReserve: 0, ...over });
const mid = (): number => 0.5;

describe('BS-1a the cry', () => {
  it('is true as often as the crew is honest: traders 80%, pirates 65%, the navy 60%; a lie names another style', () => {
    const w = pair('sloop', 'sloop');
    for (const kind of ['trader', 'pirate', 'navy'] as const) {
      let honest = 0;
      const said = new Set<WaveStyle>();
      for (let i = 0; i < 4000; i++) {
        const c = makeCry(w, 'rush', kind, false);
        if (c.style === 'rush') honest++;
        said.add(c.style);
        expect(BOARD_CRIES[c.style][c.line]).toBeTruthy();
      }
      expect(honest / 4000).toBeGreaterThan(WAVE.cryTruth[kind] - 0.03);
      expect(honest / 4000).toBeLessThan(WAVE.cryTruth[kind] + 0.03);
      expect(said.size).toBe(3);
    }
    for (let i = 0; i < 100; i++) expect(makeCry(w, 'hold', 'navy', true).style).toBe('hold'); // the last officer is down: no lies
  });
  it('the bot has picked its style before you plan, and fights with that style whatever you send', () => {
    for (const style of ['rush', 'volley', 'hold'] as const) {
      const w = defending(11);
      const b = w.boardings![0]!;
      const picked = b.nextA;
      expect(picked).toBeDefined();
      expect(b.cryA).toBeDefined();
      expect(b.nextD).toBeUndefined(); // you cry nothing yet
      applyCommand(w, { type: 'boardPlan', shipId: 2, plan: { ...D, line1: 30, style } });
      run(w, 0.1);
      expect(b.styleA).toBe(picked);
    }
  });
  it('the first style of a strong bot is not a fixed rule (RUSH in about 60% of the fights)', () => {
    const w = pair('sloop', 'sloop');
    const n = Array.from({ length: 3000 }, () => pickStyle(w, undefined, 'rush')).filter((s) => s === 'rush').length / 3000;
    expect(n).toBeGreaterThan(0.55);
    expect(n).toBeLessThan(0.65);
  });
  it('one cry a wave, told to a living captain by an event; bots shout at each other without one', () => {
    const w = defending(5);
    expect(w.events.filter((e) => e.type === 'boardCry')).toHaveLength(1);
    run(w, 5); // waiting for you: nothing new
    expect(w.events.filter((e) => e.type === 'boardCry')).toHaveLength(1);
    const bots = pair('sloop', 'sloop');
    startBoarding(bots, bots.ships[0]!, bots.ships[1]!);
    run(bots, 7);
    expect(bots.events.some((e) => e.type === 'boardCry')).toBe(false);
  });
  it('answering the cry pays: the counter of the cry wins more waves than it loses', () => {
    let won = 0;
    let lost = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const w = defending(seed * 101);
      const b = w.boardings![0]!;
      const counter = (['rush', 'volley', 'hold'] as const).find((s) => styleBeats(s, b.cryA!.style))!;
      if (styleBeats(counter, b.nextA!)) won++;
      else if (styleBeats(b.nextA!, counter)) lost++;
    }
    expect(won / 300).toBeGreaterThan(0.5);
    expect(won).toBeGreaterThan(lost * 2);
  });
  it('whose crew: the black flag and renegades are pirates, merchants traders, the rest the navy', () => {
    const w = pair('sloop', 'fluyt');
    expect(crewKind(w, w.ships[1]!)).toBe('trader');
    expect(crewKind(w, { ...w.ships[0]!, nation: 'england' })).toBe('navy');
    expect(crewKind(w, { ...w.ships[0]!, nation: 'pirates' })).toBe('pirate');
  });
});

describe('BS-1a posts', () => {
  it('attack: two always go up; MASTS fills the tops, GUARD puts men on the ropes, BOARD sends the most over the side', () => {
    const nests = nestPlaces('sloop');
    const [board, guard, masts] = (['board', 'guard', 'masts'] as const).map((p) => postAttack(p, 60, 12, 4, 0, false, nests, 'rush'));
    expect(board!.snipers).toBe(WAVE.nestMin);
    expect(masts!.snipers).toBe(nests);
    expect(guard!.holders).toBeGreaterThan(0);
    expect(guard!.ropes).toBeGreaterThan(board!.ropes);
    expect(board!.boarders).toBeGreaterThan(Math.max(guard!.boarders, masts!.boarders));
    expect(board!.ropes * WAVE.menPerRope).toBeGreaterThanOrEqual(board!.boarders); // everybody can cross
  });
  it('defence: PIKES has the strongest line 1, CUT the most axes (at most two a rope), MASTS fills the tops', () => {
    const [pikes, cut, masts] = (['pikes', 'cut', 'masts'] as const).map((p) => postDefence(p, 47, 0, false, 4, 6, 'hold'));
    expect(pikes!.line1).toBeGreaterThan(cut!.line1);
    expect(cut!.cutters).toBeGreaterThan(3 * pikes!.cutters);
    expect(masts!.snipers).toBe(6);
    expect(postDefence('cut', 47, 2, true, 4, 6, 'hold').cutters).toBe(4);
    for (const p of [pikes!, cut!, masts!]) expect(p.line1 + p.line2 + p.snipers + p.cutters).toBeLessThanOrEqual(47);
  });
  it('small crews still get a plan that fits', () => {
    for (let crew = 0; crew < 12; crew++) {
      for (const p of ['board', 'guard', 'masts'] as const) {
        const a = postAttack(p, crew, 12, 4, 0, false, 6, 'rush');
        expect(Math.min(a.boarders, a.snipers, a.holders, a.ropes)).toBeGreaterThanOrEqual(0);
        expect(a.boarders + a.snipers + a.holders).toBeLessThanOrEqual(crew);
      }
      for (const p of ['pikes', 'cut', 'masts'] as const) {
        const d = postDefence(p, crew, 0, false, 4, 6, 'hold');
        expect(d.line1 + d.line2 + d.snipers + d.cutters).toBeLessThanOrEqual(crew);
      }
    }
  });
  it('the bosun: ropes cut in the last wave: guard them or shoot the axes; axes that cut nothing: back to the rail', () => {
    const w = pair('sloop', 'sloop');
    const share = (f: () => string, want: string): number => Array.from({ length: 1000 }, f).filter((x) => x === want).length / 1000;
    expect(share(() => bosunAttackPost(w, 0), 'board')).toBeGreaterThan(0.55);
    expect(share(() => bosunAttackPost(w, 0.5), 'board')).toBeLessThan(0.3);
    expect(share(() => bosunDefencePost(w, 0.6, 0.75), 'cut')).toBeGreaterThan(0.5);
    expect(share(() => bosunDefencePost(w, 0.6, 0.75, 0), 'cut')).toBeLessThan(0.25);
    expect(share(() => bosunDefencePost(w, 1.2, 0.75), 'pikes')).toBeGreaterThan(0.55);
  });
  it('the first wave of the old screen has axes too (it was ONE cutter)', () => {
    const p = presetDefencePlan('balanced', { crew: 47, items: 4, ropes: 0, thrown: false }, undefined);
    expect(p.cutters).toBe(WAVE.ropesGuess);
  });
});

describe('BS-1a the mast tops', () => {
  it('only so many places: more shooters than places stay below', () => {
    expect(fitAttack({ ...A, snipers: 20 }, 80, 12, 4, 0, false, WAVE, 6).snipers).toBe(6);
    expect(fitDefence({ ...D, snipers: 20 }, 80, 4, 6).snipers).toBe(6);
    expect(nestPlaces('frigate')).toBeGreaterThan(nestPlaces('sloop'));
  });
  it('one hit puts out cutterHit axes in the open, but only coverHit of a man in cover', () => {
    const a = { ...A, boarders: 0, snipers: 8 }; // 8 x 2 shots x 0.25 = 4 hits at a middling roll
    expect(resolveWave(input({ a, d: { ...D, cutters: 20 } }), mid).lostD).toBe(4 * WAVE.cutterHit);
    expect(resolveWave(input({ a, d: D }), mid).lostD).toBe(4 * WAVE.coverHit);
    const d = { ...D, line1: 0, snipers: 8 };
    expect(resolveWave(input({ ropes: 0, d }), mid).lostA).toBe(Math.round(4 * WAVE.coverHitD));
  });
  it('aimed at the officer: hits are spent until he falls, the rest go to the usual targets; no officer left: all of them do', () => {
    expect(shootOfficer(5, true, 1, () => 0)).toEqual({ down: true, left: 4 });
    expect(shootOfficer(5, true, 1, () => 0.99)).toEqual({ down: false, left: 0 });
    expect(shootOfficer(5, true, 0, () => 0)).toEqual({ down: false, left: 5 });
    expect(shootOfficer(5, false, 1, () => 0)).toEqual({ down: true, left: 5 });
    expect(shootOfficer(0, true, 1, () => 0)).toEqual({ down: false, left: 0 });
    const at = resolveWave(input({ a: { ...A, boarders: 0, snipers: 8, aim: 'officer' }, dOfficers: 0 }), mid);
    expect(at.officerD).toBe(false);
    expect(at.lostD).toBeGreaterThan(0);
  });
});

describe('BS-1a officers, pikes, the wounded', () => {
  it('each officer lost takes his share of the power, never more officers than there are', () => {
    expect(officerFactor('sloop', 0)).toBe(1);
    expect(officerFactor('sloop', 1)).toBeCloseTo(0.9);
    expect(officerFactor('sloop', 5)).toBeCloseTo(0.9);
    expect(officerFactor('brigantine', 2)).toBeCloseTo(0.84);
    expect(officerFactor('frigate', 3)).toBeCloseTo(0.85);
    expect(officersLeft('frigate', 1)).toBe(2);
    expect(officersLeft('sloop', 1)).toBe(0);
  });
  it('a crew without its officer loses more and kills fewer', () => {
    const whole = resolveWave(input(), mid);
    const less = resolveWave(input({ dPower: 0.7 }), mid);
    expect(less.lostA).toBeLessThan(whole.lostA);
    expect(less.lostD).toBeGreaterThanOrEqual(whole.lostD);
  });
  it('pikes: x pikesNone with none, x1 with one for every man of line 1; some break in a fight at the rail', () => {
    expect(pikeFactor(0, 20)).toBeCloseTo(WAVE.pikesNone);
    expect(pikeFactor(10, 20)).toBeCloseTo((1 + WAVE.pikesNone) / 2);
    expect(pikeFactor(40, 20)).toBe(1);
    expect(pikeFactor(0, 0)).toBe(1);
    expect(resolveWave(input({ dPikes: 24 }), mid).pikesBroken).toBe(Math.round(20 * WAVE.pikeBreak));
    expect(resolveWave(input({ ropes: 0, dPikes: 24 }), mid).pikesBroken).toBe(0); // nobody crossed
  });
  it('in the world: the pikes aboard go down in a fight, are filled up free in port, and half of the men lost are wounded', () => {
    const w = pair('sloop', 'sloop');
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    const b = w.boardings![0]!;
    run(w, WAVE.waveSeconds + 0.5);
    const r = b.report!;
    expect(r.woundedA).toBe(Math.round(r.lostA * WAVE.woundedShare));
    expect(b.woundedD).toBe(r.woundedD);
    const s = w.ships[1]!;
    delete w.boardings;
    s.boardPikes = 3;
    const port = PORTS[0]!;
    s.x = port.x;
    s.y = port.y;
    w.tick = 30;
    stepBoarding(w, 1 / 30);
    expect(boardStock(s).pikes).toBe(WAVE.stock['sloop']!.pikes);
  });
});

describe('BS-1a a ransom before the first wave, and his own sum', () => {
  it('what he wants: half up to 1.1 to 1, three quarters up to 1.6, then all of it and only when shaken', () => {
    expect(ransomWanted(50, 47, 0.7)).toBe(0.5);
    expect(ransomWanted(60, 47, 0.7)).toBe(0.75);
    expect(ransomWanted(90, 47, 0.7)).toBeNull();
    expect(ransomWanted(90, 47, 0.4)).toBe(1);
  });
  it('you offer half before the first wave, he wants 75%: the screen waits for you; PAY ends it, one talk used', () => {
    const w = defending();
    applyCommand(w, { type: 'boardParley', shipId: 2, share: 0.5 });
    run(w, 0.1);
    const b = w.boardings![0]!;
    expect(b.round).toBe(0);
    expect(b.parley).toEqual({ share: 0.75, from: 'attacker', counter: true });
    expect(b.waiting).toBe('parley');
    expect(b.parleys).toBe(1);
    expect(w.events.some((e) => e.type === 'parleyCounter' && e.gold === 2810)).toBe(true);
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'accept' });
    expect(w.ships[1]!.gold).toBe(3747 - 2810);
    expect(w.boardings).toBeUndefined();
  });
  it('FIGHT ON: the boarding goes on', () => {
    const w = defending();
    applyCommand(w, { type: 'boardParley', shipId: 2, share: 0.5 });
    run(w, 0.1);
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'refuse' });
    expect(w.boardings).toHaveLength(1);
    expect(w.boardings![0]!.parley).toBeUndefined();
    expect(w.ships[1]!.gold).toBe(3747);
  });
  it('a living attacker may name his own sum too: only in answer to an offer, only a larger one', () => {
    const w = pair('sloop', 'sloop');
    w.ships[1]!.gold = 1000;
    addCaptain(w, 1, 'A', true);
    addCaptain(w, 2, 'D', true);
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'boardParley', shipId: 2, share: 0.5 });
    applyCommand(w, { type: 'boardAnswer', shipId: 1, answer: 'counter', share: 0.4 });
    expect(w.boardings![0]!.parley).toEqual({ share: 0.5, from: 'defender' });
    applyCommand(w, { type: 'boardAnswer', shipId: 1, answer: 'counter', share: 1 });
    expect(w.boardings![0]!.parley).toEqual({ share: 1, from: 'attacker', counter: true });
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'counter', share: 1 }); // the payer cannot
    expect(w.boardings![0]!.parley?.from).toBe('attacker');
    applyCommand(w, { type: 'boardAnswer', shipId: 2, answer: 'accept' });
    expect(w.ships[0]!.gold).toBeGreaterThanOrEqual(1000);
  });
});
