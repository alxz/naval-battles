// FUN-1 (docs/rep-myths-plan): life on board. Now and then, on a quiet sea, something small happens on a captain's ship: a boy behind the
// biscuits, a rat in the soup, a quarrel about a parrot. A card asks; the captain answers with the command `incident`; what follows is small and
// mostly good. The most of it is good cheer: for some minutes the gunners load faster, or the carpenters mend faster.
//   - never with an enemy in sight, in a fight, in a squall, aground or in a port; not oftener than data/aboard.json says;
//   - for living captains only; bots have none. Its own dice (made from the ship and the step), so the other dice of the world stay as they were;
//   - in Solo the sea stands still under the card; on a LAN it does not, and a card nobody answers goes away by itself.
// Pure: no Phaser, no Math.random.
import aboardJson from '../data/aboard.json';
import { boardingOf } from './boarding';
import { goldOf } from './purse';
import { humanIds } from './captains';
import { neutralTo } from './career';
import { crewOf } from './condition';
import { SHIP_CLASSES } from './data';
import { SEA_EVENTS, makeHappening, placeFor, roomFor } from './happenings';
import { hostsOf } from './governor';
import { safePortIndex } from './law';
import { contactOf } from './perception';
import { PORTS } from './port';
import type { Port } from './port';
import { nextRandom } from './random';
import { relationOf } from './relations';
import { addStanding } from './standing';
import type { Aboard, AskKind, IncidentAnswer, IncidentKind, ShipState, World } from './types';
import { landingOf } from './villages';
import { inSquall } from './weather';

const TPS = 30;
export const ABOARD = aboardJson;
export const INCIDENT_KINDS: readonly IncidentKind[] = ['stowaway', 'rat', 'parrot'];
/** FUN-2: what a peaceful ship may ask when she meets him. A refusal costs nothing. */
export const ASK_KINDS: readonly AskKind[] = ['water', 'letter', 'brother'];

/** What an answer does (data/aboard.json). */
export interface AnswerDoes {
  men?: number;
  rumour?: boolean;
  guest?: boolean;
  costs?: boolean; // fresh food: `freshFoodGold`
  rat?: boolean;
  guns?: number; // seconds of good cheer
  mend?: number;
  thanks?: boolean; // FUN-2: +1 with the side of the ship that asked
  pays?: boolean; // `waterGold`
  errand?: boolean; // a promise: the letter, the brother
}
const ANSWERS: Record<IncidentKind, Partial<Record<IncidentAnswer, AnswerDoes>>> = aboardJson.answers;
export const answersOf = (kind: IncidentKind): IncidentAnswer[] => Object.keys(ANSWERS[kind]) as IncidentAnswer[];
export const answerDoes = (kind: IncidentKind, answer: IncidentAnswer): AnswerDoes | undefined => ANSWERS[kind][answer];

/** Numbers of this ship at this step: the same world gives the same ones, and no other dice are touched. */
export function diceAt(world: Pick<World, 'rngState' | 'tick'>, shipId: number, salt: number): { rngState: number } {
  const r = { rngState: (world.rngState ^ Math.imul(world.tick + 1, 0x9e3779b1) ^ Math.imul(shipId + 1, 0x85ebca6b) ^ salt) | 0 };
  nextRandom(r);
  return r;
}
const between = (r: { rngState: number }, [min, max]: readonly number[]): number => min! + nextRandom(r) * (max! - min!);

/** Does he see somebody within `m` metres who may mean him harm? (Merchants, prizes, neutral ships and the Dutch, who are at war with nobody, do not count.) */
export function foeInSight(world: World, me: ShipState, m: number): boolean {
  return world.ships.some((o) => {
    if (o.id === me.id || o.sunk || o.team === me.team || o.struck || o.prizeOf || o.abandoned) return false;
    if (SHIP_CLASSES[o.shipClass]?.trader || Math.hypot(o.x - me.x, o.y - me.y) > m) return false;
    if (world.sight && !contactOf(world, me.id, o.id)?.visible) return false;
    if (o.nation === 'netherlands' && world.bots.find((b) => b.shipId === o.id)?.enemyId !== me.id) return false;
    return !neutralTo(world, me, o);
  });
}

/** Is she in the middle of something: sunk, a boarding, men ashore, hunted by a port? */
export function busy(world: World, me: ShipState): boolean {
  return me.sunk || !!me.struck || !!me.offender || boardingOf(world, me.id) !== undefined || landingOf(world, me.id) !== undefined;
}

/** A legend close by: nobody looks into the soup then. */
function legendClose(world: World, me: ShipState, m: number): boolean {
  const l = world.legends;
  return [l?.dutchman, l?.ghost, ...(l?.kraken?.tentacles ?? []), l?.hydra].some((q) => q && Math.hypot(q.x - me.x, q.y - me.y) <= m);
}

/** FUN-2: all hands on deck: the sirens are near, or one light burns on the masts. */
export function allHands(world: World, me: ShipState): boolean {
  const s = world.sirens?.now;
  return (!!s && Math.hypot(s.x - me.x, s.y - me.y) <= ABOARD.sirensM) || !!world.elmo?.fires.some((f) => f.shipId === me.id && f.lights === 1);
}

/** Has the crew time for small things? */
export function quietAboard(world: World, me: ShipState): boolean {
  return !busy(world, me) && !allHands(world, me) && !me.aground && safePortIndex(me.x, me.y) < 0 && !inSquall(world, me) && !foeInSight(world, me, ABOARD.foeM) && !legendClose(world, me, ABOARD.foeM);
}

/** FUN-2: good cheer from elsewhere (a good sign on the masts): the gunners, for so many seconds. */
export function cheerCrew(world: World, me: ShipState, seconds: number, mend = false): void {
  const a = ((world.aboard ??= {})[me.id] ??= newAboard(world, me.id));
  cheer(world, a, 'guns', seconds);
  if (mend) cheer(world, a, 'mend', seconds);
  markCheer(world, me, a);
}

function newAboard(world: World, shipId: number): Aboard {
  return { nextTick: world.tick + Math.round(between(diceAt(world, shipId, 1), ABOARD.firstSeconds) * TPS), last: {} };
}

/** The incident this ship has not had for long enough; undefined: all of them are too fresh. */
function pickKind(world: World, a: Aboard, shipId: number): IncidentKind | undefined {
  const free = INCIDENT_KINDS.filter((k) => a.last[k] === undefined || world.tick - a.last[k] >= ABOARD.againSeconds * TPS);
  return free[Math.floor(nextRandom(diceAt(world, shipId, 2)) * free.length)];
}

/** Good cheer until so many seconds from now (it never makes a longer one shorter). */
function cheer(world: World, a: Aboard, key: 'guns' | 'mend', seconds: number | undefined): void {
  if (seconds) a[key] = Math.max(a[key] ?? 0, world.tick + seconds * TPS);
}

/** The boy has seen a wreck drifting: the nearest one the captain does not know of, or a new one. */
function tellOfWreck(world: World, me: ShipState): boolean {
  const known = (world.happenings ?? []).filter((h) => h.kind === 'flotsam' && !h.seenBy.includes(me.id) && Math.hypot(h.x - me.x, h.y - me.y) <= SEA_EVENTS.nearMaxM);
  let told = known.sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y))[0];
  if (!told) {
    const at = placeFor(world, 'flotsam', me);
    if (!at) return false;
    told = makeHappening(world, 'flotsam', at);
    (world.happenings ??= []).push(told);
    world.events.push({ type: 'happeningBorn', id: told.id, kind: told.kind, x: told.x, y: told.y });
  }
  told.seenBy.push(me.id);
  world.events.push({ type: 'rumour', shipId: me.id, fromId: 0, boy: true, targetId: told.id, kind: told.kind, x: told.x, y: told.y });
  return true;
}

/** May he give this answer now? (Fresh food must be paid for.) */
export function canAnswer(world: World, me: ShipState, kind: IncidentKind, answer: IncidentAnswer): boolean {
  if (answer === 'none') return true;
  const does = answerDoes(kind, answer);
  return !!does && !(does.costs && goldOf(world, me) < ABOARD.freshFoodGold);
}

/** Is she a peaceful ship to him: a merchant of his own side, a Dutch one (at war with nobody; but no pirate hears a word from her), or one a free captain is at peace with? */
function peaceful(world: World, me: ShipState, o: ShipState): boolean {
  if (o.id === me.id || o.sunk || o.struck || o.prizeOf || o.abandoned || o.aground || !o.nation || o.nation === 'pirates' || !SHIP_CLASSES[o.shipClass]?.trader) return false;
  const bot = world.bots.find((b) => b.shipId === o.id);
  if (!bot || bot.enemyId === me.id || boardingOf(world, o.id) || me.foes?.includes(o.nation)) return false;
  return o.team === me.team || neutralTo(world, me, o) || (o.nation === 'netherlands' && me.nation !== 'pirates');
}

/** The merchant close by who may ask him something. */
export function askerNear(world: World, me: ShipState): ShipState | undefined {
  return world.ships
    .filter((o) => Math.hypot(o.x - me.x, o.y - me.y) <= ABOARD.askM && peaceful(world, me, o) && (!world.sight || contactOf(world, me.id, o.id)?.visible === true))
    .sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y))[0];
}

/** Where a letter of this side goes: one of its ports (for the Dutch any port of a nation) not too near and not too far, where he is no enemy. */
function letterPort(world: World, me: ShipState, side: string, ports: readonly Port[]): number | undefined {
  const good = ports.map((q, i) => ({ q, i })).filter(({ q }) => {
    const d = Math.hypot(q.x - me.x, q.y - me.y);
    return d >= ABOARD.letterMinM && d <= ABOARD.letterMaxM && hostsOf(q).some((h) => h === side) && relationOf(me, q) !== 'enemy';
  });
  return good[Math.floor(nextRandom(diceAt(world, me.id, 7)) * good.length)]?.i;
}

/** A ship hails him. */
function ask(world: World, me: ShipState, a: Aboard, ports: readonly Port[]): void {
  const from = askerNear(world, me);
  const side = from?.nation;
  if (!from || !side) return;
  const port = letterPort(world, me, side, ports);
  const free = ASK_KINDS.filter((k) => {
    if (a.last[k] !== undefined && world.tick - a.last[k] < ABOARD.askAgainSeconds * TPS) return false;
    return k === 'water' || (!a.errand && (k === 'letter' ? port !== undefined : roomFor(me) > 0));
  });
  let kind: AskKind | undefined = free[Math.floor(nextRandom(diceAt(world, me.id, 8)) * free.length)];
  const beach = kind === 'brother' ? placeFor(world, 'castaways', { x: me.x, y: me.y }) : null;
  if (kind === 'brother' && !beach) kind = free.find((k) => k !== 'brother'); // no beach for him near here: she wants something else
  a.askTick = world.tick + Math.round(kind ? between(diceAt(world, me.id, 9), ABOARD.askGapSeconds) * TPS : ABOARD.retrySeconds * TPS);
  if (!kind) return;
  a.card = { kind, untilTick: world.tick + ABOARD.openSeconds * TPS, from: from.id, side, ...(kind === 'letter' ? { port: port! } : {}), ...(beach ?? {}) };
  a.last[kind] = world.tick;
  a.nextTick = Math.max(a.nextTick, world.tick + ABOARD.apartSeconds * TPS); // one thing at a time
  world.events.push({ type: 'incident', shipId: me.id, kind });
}

/** He promised something: the letter goes on board, or the beach is marked on his chart. */
function promise(world: World, me: ShipState, a: Aboard, card: NonNullable<Aboard['card']>, ports: readonly Port[]): void {
  const untilTick = world.tick + ABOARD.letterSeconds * TPS;
  const side = card.side ?? '';
  if (card.kind === 'letter') {
    const p = ports[card.port ?? -1];
    if (p) a.errand = { kind: 'letter', side, untilTick, port: card.port!, x: p.x, y: p.y };
    return;
  }
  const h = makeHappening(world, 'castaways', { x: card.x ?? me.x, y: card.y ?? me.y });
  h.seenBy.push(me.id);
  (world.happenings ??= []).push(h);
  world.events.push({ type: 'happeningBorn', id: h.id, kind: h.kind, x: h.x, y: h.y });
  a.errand = { kind: 'brother', side, untilTick: h.untilTick, findId: h.id, x: h.x, y: h.y };
}

/** Has he kept the promise, or is it too late? (Too late costs nothing.) */
function stepErrand(world: World, me: ShipState, a: Aboard, ports: readonly Port[]): void {
  const e = a.errand;
  if (!e) return;
  const news = (what: 'letterDone' | 'letterLate' | 'brotherFound' | 'brotherLost', gold = 0): void => {
    delete a.errand;
    if (gold > 0) me.gold = goldOf(world, me) + gold;
    world.events.push({ type: 'aboardNews', shipId: me.id, what, ...(e.port !== undefined ? { port: e.port } : {}), ...(gold > 0 ? { gold } : {}) });
    if (gold > 0) addStanding(world, me, e.side, 1, 'helped');
  };
  if (e.kind === 'brother') {
    if (world.happenings?.some((h) => h.id === e.findId)) return;
    return e.taken ? news('brotherFound', ABOARD.brotherGold) : news('brotherLost');
  }
  if (!me.offender && safePortIndex(me.x, me.y, ports) === e.port && relationOf(me, ports[e.port!]!) !== 'enemy') news('letterDone', ABOARD.letterGold);
  else if (world.tick >= e.untilTick) news('letterLate');
}

/** The command `incident`. */
export function answerIncident(world: World, me: ShipState, answer: IncidentAnswer): boolean {
  const a = world.aboard?.[me.id];
  const card = a?.card;
  const kind = card?.kind;
  if (!a || !card || !kind || !canAnswer(world, me, kind, answer)) return false;
  delete a.card;
  const does = answerDoes(kind, answer) ?? {};
  let men = 0;
  let gold = 0;
  if (does.men) {
    men = Math.min(does.men, roomFor(me));
    if (men > 0) me.crew = crewOf(me) + men;
  }
  if (does.rumour && !tellOfWreck(world, me)) gold = Math.round(between(diceAt(world, me.id, 3), ABOARD.boyGold)); // no wreck near: he gives what is in his pocket
  if (does.costs) gold = -ABOARD.freshFoodGold;
  if (does.pays) gold = ABOARD.waterGold;
  if (does.errand) promise(world, me, a, card, PORTS);
  const port = does.errand ? card.port : undefined;
  if (gold !== 0) me.gold = goldOf(world, me) + gold;
  if (does.guest) a.guest = true;
  if (does.rat) a.ratTick = world.tick + Math.round(between(diceAt(world, me.id, 4), ABOARD.ratFindSeconds) * TPS);
  cheer(world, a, 'guns', does.guns);
  cheer(world, a, 'mend', does.mend);
  markCheer(world, me, a);
  world.events.push({ type: 'incidentDone', shipId: me.id, kind, answer, ...(port !== undefined ? { port } : {}), ...(men > 0 ? { men } : {}), ...(gold !== 0 ? { gold } : {}), ...(does.guns ? { guns: does.guns / 60 } : {}), ...(does.mend ? { mend: does.mend / 60 } : {}) });
  if (does.thanks) addStanding(world, me, card.side, 1, 'helped');
  return true;
}

/** The rules of guns and repair read it on the ship. */
function markCheer(world: World, ship: ShipState, a: Aboard | undefined): void {
  const guns = (a?.guns ?? 0) > world.tick;
  const mend = (a?.mend ?? 0) > world.tick;
  if (!guns && !mend) delete ship.cheer;
  else if (!!ship.cheer?.guns !== guns || !!ship.cheer?.mend !== mend) ship.cheer = { ...(guns ? { guns } : {}), ...(mend ? { mend } : {}) };
}

/** Gunners in good cheer load faster. */
export const cheerReload = (ship: Pick<ShipState, 'cheer'>): number => (ship.cheer?.guns ? ABOARD.cheerReload : 1);
/** Carpenters in good cheer mend faster. */
export const cheerMend = (ship: Pick<ShipState, 'cheer'>): number => (ship.cheer?.mend ? ABOARD.cheerMend : 1);

/** Every step, but its rules once a second. */
export function stepAboard(world: World, ports: readonly Port[] = PORTS): void {
  if (world.arena) return;
  // (the men of the brother's beach are taken in one step: note it when it happens)
  for (const e of world.events) {
    const errand = e.type === 'happeningTaken' && e.men > 0 ? world.aboard?.[e.shipId]?.errand : undefined;
    if (errand && e.type === 'happeningTaken' && errand.findId === e.id) errand.taken = true;
  }
  if (world.tick % ABOARD.everyTicks !== 0) return;
  const mine = humanIds(world);
  // (a ship that another man took over, or a captain who left: the good cheer went with the crew)
  for (const s of world.ships) if (s.cheer && !mine.includes(s.id)) delete s.cheer;
  for (const id of mine) {
    const me = world.ships.find((s) => s.id === id);
    if (!me) continue;
    const all = (world.aboard ??= {});
    if (me.sunk) {
      delete all[id];
      delete me.cheer;
      continue;
    }
    const a = (all[id] ??= newAboard(world, id));
    // the end of good cheer
    const had = !!me.cheer;
    markCheer(world, me, a);
    if (had && !me.cheer) world.events.push({ type: 'aboardNews', shipId: id, what: 'cheerOver' });
    if (a.guns !== undefined && a.guns <= world.tick) delete a.guns;
    if (a.mend !== undefined && a.mend <= world.tick) delete a.mend;
    // the ship's rat
    if (a.ratTick !== undefined && world.tick >= a.ratTick) {
      delete a.ratTick;
      const gold = Math.round(between(diceAt(world, id, 5), ABOARD.ratFindGold));
      me.gold = goldOf(world, me) + gold;
      world.events.push({ type: 'aboardNews', shipId: id, what: 'ratFound', gold });
    }
    // the boy goes ashore in the first port that is no enemy's
    const port = a.guest ? safePortIndex(me.x, me.y, ports) : -1;
    const side = hostsOf(ports[port])[0];
    if (a.guest && side && !me.offender && relationOf(me, ports[port]!) !== 'enemy') {
      delete a.guest;
      world.events.push({ type: 'aboardNews', shipId: id, what: 'boyAshore', port });
      addStanding(world, me, side, 1, 'boy');
    }
    stepErrand(world, me, a, ports);
    // the card: it waits, and goes away when there are other things to do
    if (a.card) {
      if (world.tick >= a.card.untilTick || !quietAboard(world, me)) delete a.card;
      continue;
    }
    a.askTick ??= world.tick + Math.round(between(diceAt(world, id, 10), ABOARD.askFirstSeconds) * TPS);
    if (world.tick >= a.askTick && !world.dice?.some((g) => g.shipId === id) && quietAboard(world, me)) {
      ask(world, me, a, ports);
      if (a.card) continue;
    }
    if (world.tick < a.nextTick) continue;
    const kind = !world.dice?.some((g) => g.shipId === id) && quietAboard(world, me) ? pickKind(world, a, id) : undefined;
    if (!kind) {
      a.nextTick = world.tick + ABOARD.retrySeconds * TPS;
      continue;
    }
    a.card = { kind, untilTick: world.tick + ABOARD.openSeconds * TPS };
    a.last[kind] = world.tick;
    a.nextTick = world.tick + Math.round(between(diceAt(world, id, 6), ABOARD.gapSeconds) * TPS);
    a.askTick = Math.max(a.askTick, world.tick + ABOARD.apartSeconds * TPS);
    world.events.push({ type: 'incident', shipId: id, kind });
  }
}
