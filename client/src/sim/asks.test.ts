// FUN-2: what a peaceful ship asks of a captain: water, a letter, a lost brother.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { ABOARD, ASK_KINDS, answerIncident, askerNear, stepAboard } from './aboard';
import { applyCommand } from './commands';
import { stepHappenings } from './happenings';
import { PORTS } from './port';
import { standingOf } from './standing';
import type { AskKind, ShipState, World } from './types';
import { createWorld } from './world';
import { aboardMessage, errandPins, incidentView } from '../view/aboard';

let w: World;
let me: ShipState;
let her: ShipState;

beforeEach(() => {
  w = createWorld(4242, 4);
  w.events = [];
  [me, her] = [w.ships[0]!, w.ships[1]!];
  Object.assign(me, { x: 6500, y: 1800, team: 0, nation: 'england', gold: 100, crew: 40, aground: false });
  w.ships.slice(1).forEach((s, i) => Object.assign(s, { x: -6000, y: -3000 + i * 300, team: 1, nation: 'spain' }));
  Object.assign(her, { x: 6700, y: 1900, team: 0, nation: 'england', shipClass: 'fluyt' });
  delete w.sight;
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
  applyCommand(w, { type: 'setBot', shipId: her.id, enemyId: -1 });
});

function run(seconds: number, each: () => void = () => undefined): void {
  for (let i = 0; i < seconds; i++) {
    w.tick += 30 - (w.tick % 30);
    w.events = [];
    stepAboard(w);
    each();
  }
}
const open = (kind: AskKind, more: object = {}): void => {
  w.aboard = { [me.id]: { nextTick: w.tick + 1e6, askTick: w.tick + 1e6, last: {}, card: { kind, untilTick: w.tick + 1e6, from: her.id, side: 'england', ...more } } };
};

describe('a ship hails him', () => {
  it('only a merchant who is no enemy, close by', () => {
    expect(askerNear(w, me)?.id).toBe(her.id);
    her.x += 3000;
    expect(askerNear(w, me)).toBeUndefined();
    her.x -= 3000;
    her.shipClass = 'frigate';
    expect(askerNear(w, me)).toBeUndefined();
    Object.assign(her, { shipClass: 'fluyt', team: 1, nation: 'spain' });
    expect(askerNear(w, me)).toBeUndefined();
    her.nation = 'netherlands';
    expect(askerNear(w, me)?.id).toBe(her.id);
    me.nation = 'pirates';
    expect(askerNear(w, me)).toBeUndefined();
  });

  it('all three kinds come, 10-15 minutes apart, none twice in 25 minutes; nobody asks an empty sea', () => {
    const at: { s: number; kind: string }[] = [];
    const watch = (): void => {
      const e = w.events.find((q) => q.type === 'incident');
      if (e?.type !== 'incident') return;
      if (ASK_KINDS.some((k) => k === e.kind)) at.push({ s: w.tick / 30, kind: e.kind });
      answerIncident(w, me, 'none');
    };
    run(4 * 3600, watch);
    expect(new Set(at.map((a) => a.kind)).size).toBe(3);
    expect(at[0]!.s).toBeGreaterThanOrEqual(ABOARD.askFirstSeconds[0]!);
    at.slice(1).forEach((a, i) => expect(a.s - at[i]!.s).toBeGreaterThanOrEqual(ABOARD.askGapSeconds[0]! - 1));
    at.length = 0;
    her.x = -6000;
    run(3600, watch);
    expect(at).toHaveLength(0);
  });
});

describe('the answers', () => {
  it('water: a gift for the name, or gold; a refusal costs nothing', () => {
    open('water');
    expect(incidentView(w, me)!.answers.map((a) => a.does)).toEqual(['YOUR NAME WITH ENGLAND +1', '+15 GOLD', 'IT COSTS NOTHING']);
    answerIncident(w, me, 'give');
    expect([standingOf(me, 'england'), me.gold]).toEqual([1, 100]);
    open('water');
    answerIncident(w, me, 'sell');
    expect([standingOf(me, 'england'), me.gold]).toEqual([1, 100 + ABOARD.waterGold]);
    open('water');
    answerIncident(w, me, 'no');
    expect([standingOf(me, 'england'), me.gold]).toEqual([1, 100 + ABOARD.waterGold]);
  });

  it('a letter: a pin, gold and a good name in its port; too late: nothing', () => {
    const port = PORTS.findIndex((p) => p.owner === 'england' && !p.haven);
    open('letter', { port });
    answerIncident(w, me, 'take');
    expect(errandPins(w, me.id)[0]).toMatchObject({ x: PORTS[port]!.x, note: 'THE LETTER 25 MIN' });
    run(2);
    expect(w.aboard![me.id]!.errand).toBeDefined();
    Object.assign(me, { x: PORTS[port]!.x, y: PORTS[port]!.y });
    run(1);
    expect(aboardMessage(w.events.find((e) => e.type === 'aboardNews')!, me.id)!.title).toBe('LETTER DELIVERED');
    expect([standingOf(me, 'england'), me.gold]).toEqual([1, 100 + ABOARD.letterGold]);
    expect(errandPins(w, me.id)).toEqual([]);
    me.x = 6500;
    me.y = 1800;
    open('letter', { port });
    answerIncident(w, me, 'take');
    let late = false;
    run(ABOARD.letterSeconds + 2, () => {
      late ||= w.events.some((e) => e.type === 'aboardNews' && e.what === 'letterLate');
    });
    expect(late).toBe(true);
    expect(standingOf(me, 'england')).toBe(1);
  });

  it('the brother: a beach on the chart; his men aboard: gold and a good name; another ship first: nothing', () => {
    for (const mine of [true, false]) {
      w.happenings = [];
      me.gold = 100;
      delete me.repute;
      open('brother', { x: 7500, y: 1800 });
      answerIncident(w, me, 'look');
      const h = w.happenings![0]!;
      expect(h.seenBy).toEqual([me.id]);
      const taker = mine ? me : her;
      Object.assign(taker, { x: h.x, y: h.y, speed: 0, crew: 10 });
      w.tick += 1;
      w.events = [];
      stepHappenings(w, []);
      stepAboard(w);
      run(1);
      expect(w.events.some((e) => e.type === 'aboardNews' && e.what === (mine ? 'brotherFound' : 'brotherLost'))).toBe(true);
      expect([standingOf(me, 'england'), me.gold]).toEqual(mine ? [1, 100 + ABOARD.brotherGold] : [0, 100]);
      Object.assign(me, { x: 6500, y: 1800 });
      Object.assign(her, { x: 6700, y: 1900 });
    }
  });
});
