// FUN-1: the words of the incidents and of the dice, the word that stands ready, and the painted faces.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { ABOARD, INCIDENT_KINDS, answersOf } from '../sim/aboard';
import { applyCommand } from '../sim/commands';
import { crewCap } from '../sim/data';
import { gameOf, mayBid, startDice } from '../sim/dice';
import type { DiceGame, ShipState, World } from '../sim/types';
import { createWorld } from '../sim/world';
import { aboardMessage, cheerWords, incidentView } from './aboard';
import { FACE_SIZE, facePicture } from './crewPicture';
import { RULES, bidWords, changeBid, diceMessage, diceView, readyBid } from './dice';

function sea(): { w: World; me: ShipState } {
  const w = createWorld(4242, 1);
  w.events = [];
  const me = w.ships[0]!;
  Object.assign(me, { x: 6500, y: 1800, gold: 100, crew: 30 });
  Object.assign(w.ships[1]!, { x: -6000, y: -3000 });
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
  return { w, me };
}
const card = (w: World, me: ShipState, kind: (typeof INCIDENT_KINDS)[number]): void => void (w.aboard = { [me.id]: { nextTick: 1e9, last: {}, card: { kind, untilTick: 1e9 } } });

describe('FUN-1: the card', () => {
  it('nothing without an incident; every incident has a picture, three answers and what they bring', () => {
    const { w, me } = sea();
    expect(incidentView(w, me)).toBeNull();
    for (const kind of INCIDENT_KINDS) {
      card(w, me, kind);
      const v = incidentView(w, me)!;
      expect(v.answers.map((a) => a.key)).toEqual(answersOf(kind));
      for (const a of v.answers) {
        expect(a.does.length).toBeGreaterThan(5);
        expect(a.label.length).toBeLessThanOrEqual(34);
      }
    }
  });
  it('it tells what cannot be had now', () => {
    const { w, me } = sea();
    card(w, me, 'rat');
    me.gold = 5;
    expect(incidentView(w, me)!.answers.find((a) => a.key === 'food')).toMatchObject({ on: false });
    card(w, me, 'stowaway');
    expect(incidentView(w, me)!.answers[0]!.does).toContain('+1 MAN');
    me.crew = crewCap(me.shipClass);
    expect(incidentView(w, me)!.answers[0]!.does).toContain('NO ROOM');
  });
  it('the numbers in the words are those of the rules', () => {
    const { w, me } = sea();
    card(w, me, 'rat');
    applyCommand(w, { type: 'incident', shipId: me.id, answer: 'food' });
    const m = w.events.map((e) => aboardMessage(e, me.id)).find((x) => x)!;
    expect(m.line).toContain(`-${ABOARD.freshFoodGold} GOLD`);
    expect(m.line).toContain('FOR 10 MIN');
    expect(cheerWords(w, me)).toContain('(10 MIN)');
    expect(w.events.map((e) => aboardMessage(e, me.id + 1)).some((x) => x)).toBe(false);
  });
});

describe('FUN-1: the dice in words', () => {
  const table = (): { w: World; me: ShipState; g: DiceGame } => {
    const { w, me } = sea();
    startDice(w, me);
    return { w, me, g: gameOf(w, me.id)! };
  };
  it('five fours, one six, six sixes', () => {
    expect(bidWords({ count: 5, face: 4 })).toBe('FIVE FOURS');
    expect(bidWords({ count: 1, face: 6 })).toBe('ONE SIX');
    expect(bidWords({ count: 6, face: 6 })).toBe('SIX SIXES');
    expect(RULES.join(' ')).toContain('10 GOLD');
  });
  it('the word that stands ready is lawful and fits the dice in the hand; every change of it is lawful', () => {
    const { g } = table();
    Object.assign(g, { turn: 0, bid: { count: 4, face: 5, by: 3 } });
    g.seats[0]!.dice = [3, 3, 3, 1, 6];
    let b = readyBid(g)!;
    expect(b).toEqual({ count: 5, face: 3 });
    expect(changeBid(g, b, 'less')).toBe(b);
    for (let i = 0; i < 60; i++) {
      b = changeBid(g, b, (['more', 'face', 'less', 'faceBack', 'face'] as const)[i % 5]!);
      expect(mayBid(g, b)).toBe(true);
    }
    g.bid = { count: 20, face: 6, by: 3 };
    expect(readyBid(g)).toBeNull();
  });
  it('the page never shows what a sailor holds before the cups go up', () => {
    const { g } = table();
    expect(diceView(g).sailors.every((s) => s.dice.length === 0)).toBe(true);
    expect(diceView(g).mine).toHaveLength(5);
    Object.assign(g, { turn: 0, bid: { count: 9, face: 6, by: 3 }, phase: 'show', show: { caller: 0, count: 4, loser: 3 } });
    const v = diceView(g);
    expect(v.sailors.every((s) => s.dice.length === 5)).toBe(true);
    expect(v).toMatchObject({ good: true, speech: 'YOU CRY LIAR!', under: 'ONE-EYED PIERRE SAID NINE SIXES. THERE ARE 4. ONE-EYED PIERRE LOSES A DIE' });
  });
  it('what he hears when it ends', () => {
    expect(diceMessage({ type: 'dice', shipId: 1, what: 'sail', gold: 10 }, 1)).toMatchObject({ title: 'SAIL!', toast: true });
    expect(diceMessage({ type: 'dice', shipId: 1, what: 'sail', gold: 10 }, 2)).toBeNull();
    expect(diceMessage({ type: 'dice', shipId: 1, what: 'start', gold: 10 }, 1)).toBeNull();
  });
});

describe('FUN-1: the faces', () => {
  it('six pictures, each painted whole and once', () => {
    for (const k of ['tom', 'pierre', 'jack', 'stowaway', 'rat', 'parrot'] as const) {
      const p = facePicture(k);
      expect(p.rgba.length).toBe(FACE_SIZE * FACE_SIZE * 4);
      for (let i = 3; i < p.rgba.length; i += 4) if (p.rgba[i] !== 255) throw new Error(`${k}: a hole`);
      expect(facePicture(k)).toBe(p);
    }
  });
});
