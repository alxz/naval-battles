// FUN-1: the dice game "Liar" in words and places (rules: sim/dice.ts, window: scenes/DiceWindow.ts). Pure: no Phaser, no page.
import { DICE, HIGH_FACE, LOW_FACE, diceLeft, leastBids, matching, mayBid } from '../sim/dice';
import type { NoDice } from '../sim/dice';
import type { DiceBid, DiceGame, DiceSeatKey, SimEvent } from '../sim/types';
import type { AboardMessage } from './aboard';

const COUNTS = ['NO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN', 'TWENTY'];
const FACES = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
/** "FIVE FOURS", "ONE SIX". */
export const bidWords = (b: DiceBid): string => `${COUNTS[b.count] ?? b.count} ${FACES[b.face]}${b.count === 1 ? '' : b.face === 6 ? 'ES' : 'S'}`;

export const SEAT_NAMES: Record<DiceSeatKey, string> = { captain: 'YOU', tom: 'OLD TOM', pierre: 'ONE-EYED PIERRE', jack: 'JACK THE BOY' };
export const SEAT_NATURE: Record<DiceSeatKey, string> = { captain: '', tom: 'CAREFUL', pierre: 'LIKES TO LIE', jack: 'BELIEVES ALL' };

export const RULES: readonly string[] = [
  'EVERYONE HAS FIVE DICE UNDER A CUP. YOU SEE ONLY YOUR OWN.',
  'SAY HOW MANY DICE SHOW ONE FACE UNDER ALL THE CUPS: "FIVE FOURS" IS FIVE OR MORE.',
  'THE NEXT MAN SAYS MORE, OR CRIES LIAR! THEN THE CUPS GO UP.',
  'WHO WAS WRONG LOSES A DIE. A ONE COUNTS AS ANY FACE.',
  `EVERYBODY PUTS IN ${DICE.stake} GOLD. THE LAST MAN WITH DICE TAKES THE POT: ${DICE.stake * 4}.`,
  'THE SHIP SAILS ON. AN ENEMY IN SIGHT ENDS THE GAME, AND YOUR GOLD COMES BACK.',
];

export interface SailorView {
  seat: number;
  key: DiceSeatKey;
  name: string;
  nature: string;
  left: string;
  out: boolean;
  /** He speaks next. */
  thinks: boolean;
  said: string;
  /** The cups are up: his dice, and which of them count. */
  dice: { face: number; counts: boolean }[];
}
export interface DiceView {
  phase: DiceGame['phase'];
  round: number;
  sailors: SailorView[];
  mine: { face: number; counts: boolean }[];
  myLeft: string;
  myTurn: boolean;
  /** Big in the middle, and a line under it. */
  speech: string;
  under: string;
  /** What the hidden dice usually hold. */
  help: string;
  canCall: boolean;
  /** Over, or the cups are up: good for the captain or not. */
  good: boolean | null;
}

const leftWords = (n: number): string => (n === 0 ? 'OUT' : n === 1 ? '1 DIE LEFT' : `${n} DICE LEFT`);

export function diceView(g: DiceGame): DiceView {
  const show = g.phase === 'show' ? g.show : undefined;
  const face = g.bid?.face ?? 0;
  const seen = (dice: readonly number[]): SailorView['dice'] => dice.map((d) => ({ face: d, counts: g.bid !== undefined && matching([d], face) > 0 }));
  const name = (i: number): string => SEAT_NAMES[g.seats[i]!.key];
  const me = g.seats[0]!;
  const myTurn = g.phase === 'bid' && g.turn === 0;
  let speech = '';
  let under = '';
  let good: boolean | null = null;
  if (g.phase === 'over') {
    good = g.winner === 0;
    speech = good ? `THE POT IS YOURS: ${g.stake * g.seats.length} GOLD` : 'YOU HAVE NO DICE LEFT';
    under = good ? 'THE CREW SAYS IT WAS LUCK' : g.winner !== undefined && g.winner > 0 ? `${name(g.winner)} TAKES THE POT` : 'THE MEN PLAY ON FOR YOUR GOLD';
  } else if (show && g.bid) {
    good = show.loser !== 0 ? (show.caller === 0 || g.bid.by === 0 ? true : null) : false;
    speech = `${show.caller === 0 ? 'YOU CRY' : `${name(show.caller)}:`} LIAR!`;
    const bidder = g.bid.by === 0 ? 'YOU' : name(g.bid.by);
    under = `${bidder} SAID ${bidWords(g.bid)}. THERE ARE ${show.count}. ${show.loser === 0 ? 'YOU LOSE' : `${name(show.loser)} LOSES`} A DIE`;
  } else if (g.bid) {
    speech = g.bid.by === 0 ? `YOU SAY: ${bidWords(g.bid)}` : `"${bidWords(g.bid)}${myTurn ? ', CAPTAIN' : ''}!"`;
    under = myTurn ? `${name(g.bid.by)} SAYS THERE ARE ${g.bid.count} OR MORE. SAY MORE, OR CALL HIM A LIAR` : `${name(g.turn)} THINKS`;
  } else {
    speech = myTurn ? 'YOU BEGIN' : `ROUND ${g.round}`;
    under = myTurn ? 'SAY HOW MANY DICE SHOW ONE FACE UNDER ALL THE CUPS' : `${name(g.turn)} BEGINS`;
  }
  const hidden = diceLeft(g) - me.left;
  const have = g.bid ? matching(me.dice, face) : 0;
  const help = g.phase !== 'bid' ? '' : `${g.bid ? `YOU HOLD ${have} OF THE ${g.bid.count}. ` : ''}IN ${hidden} HIDDEN DICE: ABOUT ${Math.round(hidden * DICE.wildShare)} OF A FACE`;
  return {
    phase: g.phase, round: g.round, myTurn, speech, under, help, good,
    sailors: g.seats.map((s, seat): SailorView => ({
      seat, key: s.key, name: SEAT_NAMES[s.key], nature: SEAT_NATURE[s.key], left: leftWords(s.left), out: s.left === 0,
      thinks: g.phase === 'bid' && g.turn === seat, said: g.phase === 'bid' && s.said ? bidWords(s.said) : '', dice: show ? seen(s.dice) : [],
    })).slice(1),
    mine: seen(me.dice),
    myLeft: leftWords(me.left),
    canCall: myTurn && g.bid !== undefined,
  };
}

/** The word that stands ready when it is his turn: the least one he may say with the face he has most of; null: nothing more can be said. */
export function readyBid(g: DiceGame): DiceBid | null {
  const mine = g.seats[0]!.dice;
  return leastBids(g).reduce<DiceBid | null>((a, b) => (!a || matching(mine, b.face) - b.count > matching(mine, a.face) - a.count ? b : a), null);
}

/** The buttons - and + change the number, the die changes the face; the word is always one that he may say. */
export function changeBid(g: DiceGame, b: DiceBid, what: 'less' | 'more' | 'face' | 'faceBack'): DiceBid {
  if (what === 'less' || what === 'more') {
    const next = { ...b, count: b.count + (what === 'more' ? 1 : -1) };
    return mayBid(g, next) ? next : b;
  }
  const span = HIGH_FACE - LOW_FACE + 1;
  for (let i = 1; i <= span; i++) {
    const face = LOW_FACE + ((b.face - LOW_FACE + (what === 'face' ? i : span - i)) % span);
    const least = leastBids(g).find((q) => q.face === face);
    if (least) return { face, count: Math.max(least.count, Math.min(b.count, diceLeft(g))) };
  }
  return b;
}

export const NO_DICE: Record<NoDice, string> = { busy: 'NOT NOW: THE CREW HAS OTHER WORK', foe: 'NOT WITH AN ENEMY IN SIGHT', gold: `YOU NEED ${DICE.stake} GOLD FOR THE STAKE`, playing: '' };

export function diceMessage(e: SimEvent, myId: number): AboardMessage | null {
  if (e.type !== 'dice' || e.shipId !== myId || e.what === 'start') return null;
  const title = e.what === 'sail' ? 'SAIL!' : 'THE DICE';
  const line = {
    sail: `THE DICE GO INTO THE BOX. YOUR ${e.gold} GOLD IS BACK`,
    left: `YOU GET UP. YOUR ${e.gold} GOLD STAYS ON THE TABLE`,
    late: `YOU WERE AWAY TOO LONG. YOUR ${e.gold} GOLD STAYS ON THE TABLE`,
    won: `YOU TAKE THE POT: +${e.gold} GOLD`,
    lost: `THE CREW HAS YOUR ${e.gold} GOLD`,
  }[e.what];
  return { title, line, good: e.what === 'won', toast: e.what === 'sail' || e.what === 'late' };
}
