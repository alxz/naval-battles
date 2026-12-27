// FUN-1: life on board: when an incident comes, what the answers do, the good cheer of the crew.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { ABOARD, INCIDENT_KINDS, answerIncident, answersOf, canAnswer, cheerMend, cheerReload, foeInSight, quietAboard, stepAboard } from './aboard';
import { applyCommand } from './commands';
import { crewCap } from './data';
import { startDice } from './dice';
import { reloadSecondsOf } from './guns';
import { PORTS } from './port';
import { takeShip } from './prize';
import { standingOf } from './standing';
import type { IncidentKind, ShipState, World } from './types';
import { createWorld } from './world';

let w: World;
let me: ShipState;
let foe: ShipState;

beforeEach(() => {
  w = createWorld(4242, 3);
  w.events = [];
  [me, foe] = [w.ships[0]!, w.ships[1]!];
  Object.assign(me, { x: 6500, y: 1800, team: 0, nation: 'england', gold: 100, crew: 40, aground: false });
  w.ships.slice(1).forEach((s, i) => Object.assign(s, { x: -6000, y: -3000 + i * 300, team: 1, nation: 'spain', shipClass: 'brigantine' }));
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
});

/** Runs the clock in seconds. */
function run(seconds: number, each: () => void = () => undefined): void {
  for (let i = 0; i < seconds; i++) {
    w.tick += 30 - (w.tick % 30);
    w.events = [];
    stepAboard(w);
    each();
  }
}
const open = (kind: IncidentKind): void => {
  w.aboard = { [me.id]: { nextTick: w.tick + 1e6, last: {}, card: { kind, untilTick: w.tick + 1e6 } } };
};

describe('when something happens on board', () => {
  it('the first after 5-7 minutes, then 9-13 apart, and no kind again within 40 minutes', () => {
    const at: { s: number; kind: IncidentKind }[] = [];
    run(4 * 3600, () => {
      const e = w.events.find((q) => q.type === 'incident');
      if (e?.type !== 'incident') return;
      at.push({ s: w.tick / 30, kind: e.kind });
      answerIncident(w, me, 'none');
    });
    expect(at[0]!.s).toBeGreaterThanOrEqual(ABOARD.firstSeconds[0]!);
    expect(at[0]!.s).toBeLessThanOrEqual(ABOARD.firstSeconds[1]! + 2);
    expect(new Set(at.map((a) => a.kind)).size).toBe(INCIDENT_KINDS.length);
    at.slice(1).forEach((a, i) => expect(a.s - at[i]!.s).toBeGreaterThanOrEqual(ABOARD.gapSeconds[0]! - 1));
    for (const k of INCIDENT_KINDS) {
      const mine = at.filter((a) => a.kind === k);
      mine.slice(1).forEach((a, i) => expect(a.s - mine[i]!.s).toBeGreaterThanOrEqual(ABOARD.againSeconds));
    }
  });

  it('not with an enemy in sight, in a port, aground or in the arena; a merchant does not matter', () => {
    expect(quietAboard(w, me)).toBe(true);
    Object.assign(foe, { x: me.x + 500, y: me.y });
    expect(foeInSight(w, me, ABOARD.foeM)).toBe(true);
    expect(quietAboard(w, me)).toBe(false);
    foe.shipClass = 'fluyt';
    expect(quietAboard(w, me)).toBe(true);
    me.aground = true;
    expect(quietAboard(w, me)).toBe(false);
    Object.assign(me, { aground: false, x: PORTS[0]!.x, y: PORTS[0]!.y });
    expect(quietAboard(w, me)).toBe(false);
    w.arena = {} as World['arena'];
    run(3000);
    expect(w.aboard).toBeUndefined();
  });

  it('an open card goes away when an enemy comes, and by itself when nobody answers', () => {
    open('rat');
    run(1);
    expect(w.aboard![me.id]!.card).toBeDefined();
    Object.assign(foe, { x: me.x + 500, y: me.y });
    run(1);
    expect(w.aboard![me.id]!.card).toBeUndefined();
    foe.x = -6000;
    w.aboard![me.id]!.card = { kind: 'rat', untilTick: w.tick + 60 };
    run(3);
    expect(w.aboard![me.id]!.card).toBeUndefined();
  });

  it('the dice of the world stay as they were', () => {
    const before = w.rngState;
    run(3600);
    expect(w.rngState).toBe(before);
  });
});

describe('the answers', () => {
  it('only an answer of this card counts, and only once', () => {
    open('rat');
    expect(answerIncident(w, me, 'stay')).toBe(false);
    expect(answerIncident(w, me, 'laugh')).toBe(true);
    expect(answerIncident(w, me, 'laugh')).toBe(false);
    for (const k of INCIDENT_KINDS) expect(answersOf(k)).toHaveLength(3);
  });

  it('the boy stays: a man more and a wreck on the chart; a full ship takes the news only', () => {
    open('stowaway');
    applyCommand(w, { type: 'incident', shipId: me.id, answer: 'stay' });
    expect(me.crew).toBe(41);
    const told = w.events.find((e) => e.type === 'rumour');
    expect(told?.type === 'rumour' && w.happenings?.find((h) => h.id === told.targetId)?.seenBy).toContain(me.id);
    me.crew = crewCap(me.shipClass);
    open('stowaway');
    answerIncident(w, me, 'stay');
    expect(me.crew).toBe(crewCap(me.shipClass));
  });

  it('the boy goes ashore in the next port that is no enemy: +1 there, once', () => {
    open('stowaway');
    answerIncident(w, me, 'ashore');
    run(5);
    expect(w.aboard![me.id]!.guest).toBe(true);
    const enemy = PORTS.find((p) => p.owner === 'spain')!;
    const home = PORTS.find((p) => p.owner === 'england')!;
    Object.assign(me, { x: enemy.x, y: enemy.y, foes: ['spain'] });
    run(5);
    expect(standingOf(me, 'spain')).toBe(0);
    Object.assign(me, { x: home.x, y: home.y });
    run(5);
    expect(standingOf(me, 'england')).toBe(1);
    expect(w.aboard![me.id]!.guest).toBeUndefined();
  });

  it('fresh food costs gold, and without gold it cannot be had', () => {
    open('rat');
    me.gold = ABOARD.freshFoodGold - 1;
    expect(canAnswer(w, me, 'rat', 'food')).toBe(false);
    expect(answerIncident(w, me, 'food')).toBe(false);
    me.gold = 100;
    expect(answerIncident(w, me, 'food')).toBe(true);
    expect(me.gold).toBe(100 - ABOARD.freshFoodGold);
  });

  it('the rat of the ship finds something once', () => {
    open('rat');
    answerIncident(w, me, 'keep');
    let found = 0;
    run(ABOARD.ratFindSeconds[1]! + 600, () => (found += w.events.filter((e) => e.type === 'aboardNews' && e.what === 'ratFound').length));
    expect(found).toBe(1);
    expect(me.gold).toBeGreaterThanOrEqual(100 + ABOARD.ratFindGold[0]!);
  });
});

describe('good cheer', () => {
  it('the gunners load faster, then it is over; a longer cheer is not cut short', () => {
    const plain = reloadSecondsOf(me);
    open('parrot');
    answerIncident(w, me, 'tom');
    expect(cheerReload(me)).toBe(ABOARD.cheerReload);
    expect(cheerMend(me)).toBe(1);
    expect(reloadSecondsOf(me)).toBeCloseTo(plain * ABOARD.cheerReload, 6);
    const until = w.aboard![me.id]!.guns!;
    w.aboard![me.id]!.card = { kind: 'parrot', untilTick: w.tick + 1e6 };
    answerIncident(w, me, 'ship');
    expect(w.aboard![me.id]!.guns).toBe(until);
    expect(cheerMend(me)).toBe(ABOARD.cheerMend);
    let over = 0;
    run(500, () => (over += w.events.filter((e) => e.type === 'aboardNews' && e.what === 'cheerOver').length));
    expect(over).toBe(1);
    expect(me.cheer).toBeUndefined();
    expect(reloadSecondsOf(me)).toBeCloseTo(plain, 6);
  });

  it('it goes with the captain to a prize, not with the old ship', () => {
    open('stowaway');
    answerIncident(w, me, 'cook');
    foe.struck = { byShipId: me.id, seconds: 0, aloneSeconds: 0 };
    foe.crew = 5;
    expect(takeShip(w, me, foe)).toBe(true);
    run(1);
    expect(me.cheer).toEqual({ guns: true, mend: true });
    expect(foe.cheer).toBeUndefined();
  });

  it('no incident comes over a game of dice', () => {
    run(1);
    w.aboard![me.id]!.nextTick = w.tick;
    expect(startDice(w, me)).toBe(true);
    run(30);
    expect(w.aboard![me.id]!.card).toBeUndefined();
  });
});
