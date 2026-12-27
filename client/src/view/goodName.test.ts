// REP-1: the words about a captain's name.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { addCaptain } from '../sim/captains';
import { startCareer } from '../sim/career';
import { newEconomy } from '../sim/economy';
import { PORTS } from '../sim/port';
import { houseKey } from '../sim/standing';
import type { ShipState, World } from '../sim/types';
import { createWorld } from '../sim/world';
import { captainView } from './captain';
import { dropWords, levelWords, nameMessage, nameRow, nameRows, scaleAt, scaleZones } from './goodName';
import { governorView } from './governor';
import { portCardView } from './portCard';

const spain = PORTS.findIndex((p) => p.owner === 'spain');
function sea(career = false): { w: World; me: ShipState } {
  const w = createWorld(5, 3);
  addCaptain(w, 1, 'YOU', true);
  w.economy = newEconomy(PORTS.length);
  const me = w.ships[0]!;
  if (career) startCareer(w, me);
  else me.nation = 'netherlands';
  Object.assign(me, { x: PORTS[spain]!.x, y: PORTS[spain]!.y, gold: 1000 });
  return { w, me };
}
const card = (w: World, me: ShipState) => portCardView({ world: w, ports: PORTS, index: spain, viewer: me, finance: false });
const board = (w: World, me: ShipState) => card(w, me).tabs.find((t) => t.id === 'board')!.rows;

describe('REP-1: the page of his name', () => {
  it('five sides, in every mode; a career has the skills beside it', () => {
    const { w, me } = sea();
    me.repute = { points: { spain: -7, england: 8 }, words: [{ side: 'spain', by: -2, why: 'dropped' }] };
    const v = captainView(w, me);
    expect(v.tabs).toBeUndefined();
    expect(v.scales!.map((s) => [s.name, s.value, s.word])).toEqual([['ENGLAND', 8, 'HERO'], ['SPAIN', -7, 'CHEAT'], ['FRANCE', 0, 'STRANGER'], ['DUTCH GUILD', 0, 'STRANGER'], ['BROTHERHOOD', 0, 'STRANGER']]);
    expect(v.foot![0]).toEqual({ text: 'JOB DROPPED: SPAIN -2', good: false });
    const c = sea(true);
    expect(captainView(c.w, c.me).scales).toBeUndefined();
    expect(captainView(c.w, c.me, 'name').scales).toHaveLength(5);
    c.me.foes = ['france'];
    expect(nameRows(c.w, c.me)[2]).toMatchObject({ word: 'ENEMY', good: false });
  });

  it('says what a level gives, and nothing of governors where there are none', () => {
    expect(levelWords('spain', 'hero', true)).toBe('PRICES -20%, JOBS +25%');
    expect(levelWords('spain', 'bad', true)).toBe("PRICES +25%, NO GOVERNOR'S WORK");
    expect(levelWords('spain', 'bad', false)).toBe('PRICES +25%');
    expect(levelWords('spain', 'cheat', false)).toBe('PRICES X2, NO WORK');
    expect(levelWords('netherlands', 'hero', true)).toBe('GUARD PAY +25%, PEACE -25%');
    expect(levelWords('pirates', 'hero', true)).toBe('PRICES -20%, FENCES 75%');
  });

  it('the zones cover the scale without a gap, and every number lies in its own', () => {
    const z = scaleZones();
    expect([z[0]!.from, z[4]!.to]).toEqual([-10.5, 10.5]);
    for (let i = 1; i < z.length; i++) expect(z[i]!.from).toBe(z[i - 1]!.to);
    expect([scaleAt(-10.5), scaleAt(0), scaleAt(10.5)]).toEqual([0, 0.5, 1]);
  });
});

describe('REP-1: the price of a word is told before', () => {
  it('in words', () => {
    const c = { side: 'spain', free: false, by: -1, cheat: false, gold: 0, theft: false };
    expect(dropWords(c)).toBe('SPAIN -1, NO WORK THERE FOR A DAY');
    expect(dropWords({ ...c, gold: 320 })).toBe('320 GOLD FOR THE LOAD. SPAIN -1, NO WORK THERE FOR A DAY');
    expect(dropWords({ ...c, by: -4, gold: 320, theft: true })).toBe('YOU CANNOT PAY 320 GOLD FOR THE LOAD: THEFT. SPAIN -4, NO WORK THERE FOR A DAY');
    expect(dropWords({ ...c, free: true })).toBe('NOBODY MINDS IN THE FIRST MINUTE');
  });

  it('on the board: with the offer, with the running job, on the button', () => {
    const { w, me } = sea();
    expect(board(w, me).find((r) => r.act)!.warn).toContain('IF YOU DROP IT LATER: SPAIN -1');
    w.contracts = [{ shipId: 1, kind: 'spy', fromPort: spain, toPort: spain, pay: 300, acceptedTick: -9000 }];
    expect(board(w, me).some((r) => r.label === 'If you give it up: spain -1, no work there for a day')).toBe(true);
    expect(card(w, me).boardActions![0]!.ask!.what).toContain('SPAIN -1');
  });

  it('a hero sees his part, a cheat why there is nothing, and how to mend it', () => {
    const { w, me } = sea();
    me.repute = { points: { spain: 7 } };
    expect(board(w, me).filter((r) => r.act).every((r) => /^\d+ \+\d+ gold/.test(r.value))).toBe(true);
    me.repute = { points: { spain: -6 } };
    expect(board(w, me).some((r) => r.act)).toBe(false);
    expect(card(w, me).boardActions).toEqual([{ id: 'mend:spain', label: 'MEND YOUR NAME: 200 GOLD', enabled: true, ask: { q: 'PAY FOR A BETTER NAME?', what: '200 GOLD: SPAIN -6 BECOMES -5' } }]);
    me.repute = { points: { spain: -1 }, shut: { [houseKey(spain)]: w.tick + 90 * 30 } };
    expect(board(w, me).some((r) => r.label === 'You dropped a job here: no work for 2 min')).toBe(true);
  });

  it('in the overview of the port and in the prices', () => {
    const { w, me } = sea();
    expect(nameRow(me, 'spain')).toEqual({ value: 'Stranger 0' });
    me.repute = { points: { spain: 4 } };
    expect(nameRow(me, 'spain')).toEqual({ value: 'Friend +4: prices -10%', tone: 'good' });
    const services = card(w, me).tabs.find((t) => t.id === 'services')!.rows;
    expect(services.find((r) => r.label === 'Hull repair')!.value).toBe('0.27 gold a point');
  });
});

describe('REP-1: the governor', () => {
  it('sells the way back, and tells of the share', () => {
    const { w, me } = sea(true);
    const letter = governorView(w, me, spain, '')!.rows.find((r) => r.key.startsWith('letter:'))!;
    expect(letter.button).toBe('400 GOLD');
    expect(letter.next.some((n) => n.text.endsWith('10-15%'))).toBe(true);
    me.repute = { points: { spain: -3 } };
    const v = governorView(w, me, spain, '')!;
    expect(v.rows[0]).toMatchObject({ key: 'mend:spain', button: '120 GOLD', canBuy: true });
    expect(v.rows.find((r) => r.key.startsWith('letter:'))!.note).toBe('YOUR NAME IS BAD HERE');
  });

  it('messages: a new level is said loudly', () => {
    const e = { type: 'repute', shipId: 1, side: 'spain', by: 1, now: 3, why: 'job' } as const;
    expect(nameMessage(e, 1)).toEqual({ title: 'SPAIN: FRIEND', line: 'JOB DONE: +1, NOW +3', good: true, toast: true });
    expect(nameMessage({ ...e, now: 2 }, 1)).toMatchObject({ title: 'YOUR NAME', toast: false });
    expect(nameMessage(e, 2)).toBeNull();
  });
});
