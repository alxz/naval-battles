// FUN-1 (docs/rep-myths-plan): the dice game "Liar" with three men of the crew, while the ship sails on.
//   Everyone has five dice under a cup and sees only his own. In turn each says a word: "five fours" = under all the cups there are at least five
//   dice that show a four. The next one says more (a higher number, or as many of a higher face) or cries LIAR! Then the cups go up; who was wrong
//   loses a die. A one counts as any face, so nobody says "ones". The last man with dice takes the pot.
// The sailors never look under another cup: they know their own dice, the word that was said, and how likely the rest is (`chanceOf`).
// An enemy in sight, a hit, a boarding: SAIL! The game is off and the stake goes back. The game has its own dice (`DiceGame.rngState`).
// For living captains only. Pure: no Phaser, no Math.random.
import diceJson from '../data/dice.json';
import { allHands, busy, diceAt, foeInSight } from './aboard';
import { goldOf } from './boarding';
import { isHuman } from './captains';
import { safePortIndex } from './law';
import { nextRandom } from './random';
import type { DiceBid, DiceGame, DiceSeat, DiceSeatKey, SailorKey, ShipState, World } from './types';

const TPS = 30;
export const DICE = diceJson;
export type SailorNature = (typeof diceJson.sailors)[SailorKey];
/** The turn goes round in this order: Jack, who believes all, answers the captain; Pierre, who lies, speaks just before him. */
export const SEATS: readonly DiceSeatKey[] = ['captain', 'jack', 'tom', 'pierre'];
export const LOW_FACE = 2;
export const HIGH_FACE = 6;

/** Does this die help the word "so many `face`s"? A one always does. */
export const fits = (die: number, face: number): boolean => die === face || die === 1;
export const matching = (dice: readonly number[], face: number): number => dice.filter((d) => fits(d, face)).length;
export const diceLeft = (g: Pick<DiceGame, 'seats'>): number => g.seats.reduce((n, s) => n + s.left, 0);

/** The chance that at least `need` of `unknown` dice help (each does one time in three): the binomial formula, added up. */
export function chanceOf(need: number, unknown: number, p = DICE.wildShare): number {
  if (need <= 0) return 1;
  if (need > unknown) return 0;
  let term = (1 - p) ** unknown; // exactly none
  let less = 0;
  for (let k = 0; k < need; k++) {
    less += term;
    term *= ((unknown - k) / (k + 1)) * (p / (1 - p));
  }
  return Math.max(0, 1 - less);
}

/** Is this word more than the last one, and possible at all? */
export function mayBid(g: Pick<DiceGame, 'bid' | 'seats'>, b: DiceBid): boolean {
  if (!Number.isInteger(b.count) || !Number.isInteger(b.face) || b.face < LOW_FACE || b.face > HIGH_FACE || b.count < 1 || b.count > diceLeft(g)) return false;
  return !g.bid || b.count > g.bid.count || (b.count === g.bid.count && b.face > g.bid.face);
}

/** The least word he may say with each face. */
export function leastBids(g: Pick<DiceGame, 'bid' | 'seats'>): DiceBid[] {
  const out: DiceBid[] = [];
  for (let face = LOW_FACE; face <= HIGH_FACE; face++) {
    const b = { face, count: !g.bid ? 1 : face > g.bid.face ? g.bid.count : g.bid.count + 1 };
    if (mayBid(g, b)) out.push(b);
  }
  return out;
}

/** What a sailor says: LIAR (null) or a word. He knows `dice`, the last word and how many dice there are; nothing else. */
export function sailorWord(g: Pick<DiceGame, 'bid' | 'seats'>, dice: readonly number[], n: SailorNature, r: { rngState: number }): DiceBid | null {
  const unknown = diceLeft(g) - dice.length;
  const chance = (b: DiceBid): number => chanceOf(b.count - matching(dice, b.face), unknown);
  const words = leastBids(g);
  if (!g.bid) {
    // the first word: what he has and a careful share of the rest
    // (AU2-1a: the lots are drawn before the sorting: inside it every browser would draw another number of them)
    const faces = words.map((w) => ({ face: w.face, have: matching(dice, w.face), lot: nextRandom(r) })).sort((a, b) => b.have - a.have || a.lot - b.lot).map((w) => w.face);
    const face = nextRandom(r) < n.bluff ? faces[faces.length - 1]! : faces[0]!;
    return { face, count: Math.max(1, Math.min(diceLeft(g), Math.floor(unknown / 3) - 2 + (nextRandom(r) < 0.5 ? 0 : 1) + n.boast + Math.min(2, matching(dice, face)))) };
  }
  // `trust`: he takes it that who spoke has so many of them himself
  const believed = chanceOf(g.bid.count - matching(dice, g.bid.face) - n.trust, unknown - n.trust);
  const best = words.reduce<DiceBid | null>((a, w) => (!a || chance(w) > chance(a) + 1e-9 ? w : a), null);
  if (!best || believed < n.doubt) return null;
  if (nextRandom(r) < n.bluff) {
    const bold = words.filter((w) => chance(w) > 0.12);
    if (bold.length > 0) return bold[Math.floor(nextRandom(r) * bold.length)]!;
  }
  // crying LIAR is the better half of a bad choice
  return 1 - believed > chance(best) + 0.12 ? null : best;
}

export const gameOf = (world: Pick<World, 'dice'>, shipId: number): DiceGame | undefined => world.dice?.find((g) => g.shipId === shipId);

export type NoDice = 'busy' | 'foe' | 'gold' | 'playing';
/** Why he cannot sit down to a game now; null: he can. */
export function diceProblem(world: World, me: ShipState): NoDice | null {
  if (world.arena || busy(world, me)) return 'busy';
  const g = gameOf(world, me.id);
  if (g && g.phase !== 'over') return 'playing';
  if (disturbed(world, me)) return 'foe';
  return goldOf(world, me) < DICE.stake ? 'gold' : null;
}

/** An enemy in sight (in the safe water of a port nobody fights). */
function disturbed(world: World, me: ShipState): boolean {
  return safePortIndex(me.x, me.y) < 0 && (foeInSight(world, me, DICE.foeM) || allHands(world, me)); // FUN-2: and no song, no bad sign
}

const seconds = (g: DiceGame, [min, max]: readonly number[]): number => min! + nextRandom(g) * (max! - min!);

/** It is this seat's turn. */
function giveTurn(world: World, g: DiceGame, seat: number): void {
  g.turn = seat;
  g.since = world.tick;
  g.dueTick = world.tick + Math.round((seat === 0 ? DICE.captainSeconds : seconds(g, DICE.thinkSeconds)) * TPS);
}

const nextSeat = (g: DiceGame, seat: number): number => {
  for (let i = 1; i <= g.seats.length; i++) {
    const k = (seat + i) % g.seats.length;
    if (g.seats[k]!.left > 0) return k;
  }
  return seat;
};

function shake(world: World, g: DiceGame, first: number): void {
  g.round++;
  g.phase = 'bid';
  delete g.bid;
  delete g.show;
  for (const s of g.seats) {
    s.dice = Array.from({ length: s.left }, () => 1 + Math.floor(nextRandom(g) * 6)).sort((a, b) => b - a);
    delete s.said;
  }
  giveTurn(world, g, g.seats[first]!.left > 0 ? first : nextSeat(g, first));
}

/** The command `diceStart`: he puts his gold on the table. A sailor has the first word, so that there is something to answer. */
export function startDice(world: World, me: ShipState): boolean {
  if (!isHuman(world, me.id) || diceProblem(world, me)) return false;
  me.gold = goldOf(world, me) - DICE.stake;
  const g: DiceGame = {
    shipId: me.id, stake: DICE.stake, round: 0, turn: 1, phase: 'bid', dueTick: 0, since: world.tick, rngState: diceAt(world, me.id, 7).rngState,
    seats: SEATS.map((key): DiceSeat => ({ key, dice: [], left: DICE.dice })),
  };
  world.dice = [...(world.dice ?? []).filter((q) => q.shipId !== me.id), g];
  shake(world, g, 1);
  world.events.push({ type: 'dice', shipId: me.id, what: 'start', gold: g.stake });
  return true;
}

function endGame(world: World, g: DiceGame): void {
  world.dice = (world.dice ?? []).filter((q) => q !== g);
  if (world.dice.length === 0) delete world.dice;
}

/** Say a word, or cry LIAR (null). */
function speak(world: World, g: DiceGame, seat: number, word: DiceBid | null): boolean {
  if (g.phase !== 'bid' || g.turn !== seat) return false;
  const s = g.seats[seat]!;
  if (word) {
    if (!mayBid(g, word)) return false;
    s.said = { count: word.count, face: word.face };
    g.bid = { ...s.said, by: seat };
    giveTurn(world, g, nextSeat(g, seat));
    return true;
  }
  const bid = g.bid;
  if (!bid) return false;
  const count = g.seats.reduce((n, q) => n + matching(q.dice, bid.face), 0);
  g.show = { caller: seat, count, loser: count >= bid.count ? seat : bid.by };
  g.phase = 'show';
  g.since = world.tick;
  g.dueTick = world.tick + DICE.showSeconds * TPS;
  return true;
}

/** The commands `diceBid` and `diceCall`. */
export function captainSays(world: World, me: ShipState, word: DiceBid | null): boolean {
  const g = gameOf(world, me.id);
  return !!g && speak(world, g, 0, word);
}

/** The cups go down: the loser puts a die away, a new round or the end. */
function goOn(world: World, g: DiceGame): void {
  const loser = g.show?.loser ?? 0;
  g.seats[loser]!.left--;
  const alive = g.seats.filter((s) => s.left > 0);
  if (g.seats[0]!.left > 0 && alive.length > 1) return shake(world, g, loser);
  const won = g.seats[0]!.left > 0;
  const pot = g.stake * g.seats.length;
  g.phase = 'over';
  g.winner = won ? 0 : alive.length === 1 ? g.seats.indexOf(alive[0]!) : -1;
  g.since = world.tick;
  g.dueTick = world.tick + DICE.captainSeconds * TPS;
  delete g.bid;
  delete g.show;
  for (const s of g.seats) {
    s.dice = [];
    delete s.said;
  }
  const me = world.ships.find((s) => s.id === g.shipId);
  if (won && me) me.gold = goldOf(world, me) + pot;
  world.events.push({ type: 'dice', shipId: g.shipId, what: won ? 'won' : 'lost', gold: won ? pot : g.stake });
}

/** The command `diceNext`: he has seen the dice. */
export function nextRound(world: World, me: ShipState): boolean {
  const g = gameOf(world, me.id);
  if (!g || g.phase !== 'show' || world.tick < g.since + DICE.showLeastSeconds * TPS) return false;
  goOn(world, g);
  return true;
}

/** The command `diceLeave`: he gets up; what he staked stays on the table. */
export function leaveDice(world: World, me: ShipState): boolean {
  const g = gameOf(world, me.id);
  if (!g) return false;
  if (g.phase !== 'over') world.events.push({ type: 'dice', shipId: me.id, what: 'left', gold: g.stake });
  endGame(world, g);
  return true;
}

/** Every step. */
export function stepDice(world: World): void {
  for (const g of [...(world.dice ?? [])]) {
    const me = world.ships.find((s) => s.id === g.shipId);
    if (!me || !isHuman(world, g.shipId)) {
      endGame(world, g);
      continue;
    }
    const hit = world.events.some((e) => (e.type === 'hit' && e.shipId === me.id) || (e.type === 'villageFired' && e.targetId === me.id));
    if (g.phase !== 'over' && (hit || busy(world, me) || (world.tick % 10 === 0 && disturbed(world, me)))) {
      if (!me.sunk) me.gold = goldOf(world, me) + g.stake;
      world.events.push({ type: 'dice', shipId: me.id, what: 'sail', gold: g.stake });
      endGame(world, g);
      continue;
    }
    if (world.tick < g.dueTick) continue;
    if (g.phase === 'over') endGame(world, g);
    else if (g.phase === 'show') goOn(world, g);
    else if (g.turn > 0) {
      const s = g.seats[g.turn]!;
      speak(world, g, g.turn, sailorWord(g, s.dice, DICE.sailors[s.key as SailorKey], g));
    } else if (world.net) {
      // on a LAN the men do not wait for ever
      world.events.push({ type: 'dice', shipId: me.id, what: 'late', gold: g.stake });
      endGame(world, g);
    }
  }
}

/** For the wire: what is under a cup stays on the host until the cups go up; a captain sees his own. */
export function hideDice(g: DiceGame): DiceGame {
  return { ...g, rngState: 0, seats: g.phase === 'bid' ? g.seats.map((s, i) => (i === 0 ? s : { ...s, dice: [] })) : g.seats };
}
