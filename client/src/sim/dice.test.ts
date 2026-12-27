// FUN-1: the dice game "Liar": the words, the chances, who loses a die, the gold, and sailors who do not peep.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { applyCommand } from './commands';
import { DICE, captainSays, chanceOf, diceLeft, diceProblem, gameOf, hideDice, leaveDice, leastBids, matching, mayBid, nextRound, sailorWord, startDice, stepDice } from './dice';
import type { SailorNature } from './dice';
import type { DiceGame, ShipState, World } from './types';
import { createWorld } from './world';

let w: World;
let me: ShipState;

beforeEach(() => {
  w = createWorld(77, 3);
  w.events = [];
  me = w.ships[0]!;
  Object.assign(me, { x: 6500, y: 1800, team: 0, nation: 'england', gold: 100 });
  w.ships.slice(1).forEach((s, i) => Object.assign(s, { x: -6000, y: -3000 + i * 300, team: 1, nation: 'spain', shipClass: 'brigantine' }));
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
});
const step = (n = 1): void => {
  for (let i = 0; i < n; i++) {
    stepDice(w);
    w.tick++;
    w.events = [];
  }
};
const game = (): DiceGame => gameOf(w, me.id)!;

describe('the numbers', () => {
  it('a one counts as any face', () => {
    expect(matching([4, 4, 1, 6, 3], 4)).toBe(3);
    expect(matching([4, 4, 1, 6, 3], 5)).toBe(1);
  });
  it('the chance: nothing needed is sure, too much is impossible, two of two dice is one in nine', () => {
    expect(chanceOf(0, 5)).toBe(1);
    expect(chanceOf(6, 5)).toBe(0);
    expect(chanceOf(1, 1)).toBeCloseTo(1 / 3, 5);
    expect(chanceOf(2, 2)).toBeCloseTo(1 / 9, 5);
    expect(chanceOf(1, 2)).toBeCloseTo(5 / 9, 5);
  });
  it('a word must be more than the last; nobody says ones or more dice than there are', () => {
    const g = { seats: [{ key: 'captain', dice: [], left: 5 }, { key: 'tom', dice: [], left: 3 }], bid: { count: 3, face: 4, by: 1 } } as Pick<DiceGame, 'seats' | 'bid'>;
    expect(mayBid(g, { count: 3, face: 5 })).toBe(true);
    expect(mayBid(g, { count: 4, face: 2 })).toBe(true);
    expect(mayBid(g, { count: 3, face: 4 })).toBe(false);
    expect(mayBid(g, { count: 3, face: 3 })).toBe(false);
    expect(mayBid(g, { count: 4, face: 1 })).toBe(false);
    expect(mayBid(g, { count: 9, face: 6 })).toBe(false);
    expect(mayBid(g, { count: 3.5, face: 5 })).toBe(false);
    expect(leastBids(g)).toHaveLength(5);
    expect(leastBids({ ...g, bid: { count: 8, face: 6, by: 1 } })).toEqual([]);
  });
});

describe('a game', () => {
  it('costs the stake; a sailor speaks first; the captain cannot speak out of turn', () => {
    applyCommand(w, { type: 'diceStart', shipId: me.id });
    expect(me.gold).toBe(100 - DICE.stake);
    expect(diceLeft(game())).toBe(20);
    expect(game().turn).toBe(1);
    expect(captainSays(w, me, { count: 1, face: 2 })).toBe(false);
    expect(captainSays(w, me, null)).toBe(false);
    expect(startDice(w, me)).toBe(false);
    expect(diceProblem(w, me)).toBe('playing');
  });

  it('LIAR: the cups show who was wrong, and he loses a die', () => {
    startDice(w, me);
    for (const [bid, count, loser] of [[{ count: 3, face: 4, by: 3 }, 3, 0], [{ count: 4, face: 4, by: 3 }, 3, 3]] as const) {
      const g = game();
      g.seats.forEach((s, i) => (s.dice = i === 0 ? [4, 1, 2, 2, 3] : i === 1 ? [4, 6, 6, 5, 5] : [2, 3, 5, 6, 6]));
      Object.assign(g, { turn: 0, bid: { ...bid }, phase: 'bid' });
      applyCommand(w, { type: 'diceCall', shipId: me.id });
      expect(g.show).toEqual({ caller: 0, count, loser });
      const had = g.seats[loser]!.left;
      expect(nextRound(w, me)).toBe(false); // not by the same press
      w.tick += 60;
      expect(nextRound(w, me)).toBe(true);
      expect(g.seats[loser]!.left).toBe(had - 1);
      expect(g.phase).toBe('bid');
      expect(g.seats.every((s) => s.dice.length === s.left)).toBe(true);
    }
  });

  it('the last with dice takes the pot; the captain without dice is out', () => {
    startDice(w, me);
    let g = game();
    g.seats.forEach((s, i) => (s.left = i < 2 ? 1 : 0));
    Object.assign(g, { phase: 'show', show: { caller: 0, count: 0, loser: 1 }, dueTick: w.tick });
    stepDice(w);
    expect(g).toMatchObject({ phase: 'over', winner: 0 });
    expect(me.gold).toBe(100 + 3 * DICE.stake);
    expect(startDice(w, me)).toBe(true); // again, at once
    g = game();
    g.seats[0]!.left = 1;
    Object.assign(g, { phase: 'show', show: { caller: 0, count: 0, loser: 0 }, dueTick: w.tick });
    stepDice(w);
    expect(g).toMatchObject({ phase: 'over', winner: -1 });
    expect(me.gold).toBe(100 + 2 * DICE.stake);
  });

  it('SAIL! An enemy or a hit ends it and the stake comes back; getting up costs it', () => {
    startDice(w, me);
    Object.assign(w.ships[1]!, { x: me.x + 400, y: me.y });
    w.tick = 30;
    stepDice(w);
    expect(w.dice).toBeUndefined();
    expect(me.gold).toBe(100);
    expect(w.events.at(-1)).toMatchObject({ type: 'dice', what: 'sail' });
    expect(diceProblem(w, me)).toBe('foe');
    w.ships[1]!.x = -6000;
    startDice(w, me);
    leaveDice(w, me);
    expect(me.gold).toBe(100 - DICE.stake);
    me.gold = DICE.stake - 1;
    expect(diceProblem(w, me)).toBe('gold');
  });

  it('on a LAN the men do not wait for ever; in Solo they do', () => {
    startDice(w, me);
    Object.assign(game(), { turn: 0, dueTick: w.tick });
    step(3);
    expect(w.dice).toHaveLength(1);
    w.net = true;
    stepDice(w);
    expect(w.dice).toBeUndefined();
  });

  it('the wire does not carry what the sailors hold until the cups go up', () => {
    startDice(w, me);
    const sent = hideDice(game());
    expect(sent.seats.map((s) => s.dice.length)).toEqual([5, 0, 0, 0]);
    expect(sent.rngState).toBe(0);
    expect(hideDice({ ...game(), phase: 'show' }).seats[2]!.dice).toHaveLength(5);
    expect(game().seats[1]!.dice).toHaveLength(5);
  });
});

describe('the sailors', () => {
  it('do not peep: other dice under the other cups change nothing', () => {
    const base = { seats: [5, 5, 5, 5].map((left, i) => ({ key: 'tom', dice: [i + 1, 2, 3, 4, 5], left })), bid: { count: 5, face: 4, by: 0 } } as unknown as DiceGame;
    const other = JSON.parse(JSON.stringify(base)) as DiceGame;
    for (const i of [0, 2, 3]) other.seats[i]!.dice = [6, 6, 6, 6, 6];
    for (const n of Object.values(DICE.sailors)) for (let s = 0; s < 50; s++) expect(sailorWord(other, base.seats[1]!.dice, n, { rngState: s })).toEqual(sailorWord(base, base.seats[1]!.dice, n, { rngState: s }));
  });

  it('every word is a lawful one, and an impossible word is called', () => {
    for (let s = 0; s < 400; s++) {
      const g = { seats: [{ left: 1 + (s % 5) }, { left: 1 + (s % 3) }], ...(s % 4 ? { bid: { count: 1 + (s % 6), face: 2 + (s % 5), by: 0 } } : {}) } as unknown as DiceGame;
      const dice = Array.from({ length: g.seats[1]!.left }, (_, i) => 1 + ((s * 7 + i * 3) % 6));
      for (const n of Object.values(DICE.sailors)) {
        const word = sailorWord(g, dice, n, { rngState: s });
        if (word) expect(mayBid(g, word)).toBe(true);
        else expect(g.bid).toBeDefined();
      }
    }
    const sure = { seats: [{ left: 1 }, { left: 1 }], bid: { count: 2, face: 6, by: 0 } } as unknown as DiceGame;
    expect(sailorWord(sure, [2], DICE.sailors.tom, { rngState: 1 })).toBeNull();
  });

  /** Four hundred games of a captain who thinks like this. */
  const play = (nature: SailorNature): { won: number; rounds: number; bluffs: number } => {
    let won = 0;
    let rounds = 0;
    let bluffs = 0;
    const games = 400;
    const r = { rngState: 99 };
    for (let i = 0; i < games; i++) {
      me.gold = 1000;
      w.tick += 1000;
      expect(startDice(w, me)).toBe(true);
      const g = game();
      for (let t = 0; t < 4000 && g.phase !== 'over'; t++) {
        w.tick = Math.max(w.tick, g.dueTick);
        w.events = [];
        if (g.phase === 'bid' && g.turn === 0) captainSays(w, me, sailorWord(g, g.seats[0]!.dice, nature, r));
        else {
          stepDice(w);
          if (g.phase === 'bid' && g.bid?.by === 3 && matching(g.seats[3]!.dice, g.bid.face) === 0) bluffs++;
        }
      }
      expect(g.phase).toBe('over');
      rounds += g.round;
      if (g.winner === 0) won++;
      leaveDice(w, me);
    }
    return { won: won / games, rounds: rounds / games, bluffs };
  };

  it('it is a game, not an income: a plain captain wins about one in four, one who thinks more, nobody most of them', () => {
    const plain = play(DICE.sailors.tom);
    const clever = play({ ...DICE.sailors.tom, doubt: 0.35, trust: 1 }); // he believes that who speaks has something
    expect(plain.won).toBeGreaterThan(0.17);
    expect(clever.won).toBeGreaterThan(plain.won);
    expect(clever.won).toBeLessThan(0.5);
    expect(plain.bluffs).toBeGreaterThan(0); // Pierre says faces he has not got
    expect(plain.rounds).toBeLessThan(18);
  });
});
