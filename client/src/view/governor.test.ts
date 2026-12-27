// CR-3a: the governor's window.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { addCaptain } from '../sim/captains';
import { FACTIONS, startCareer } from '../sim/career';
import { GOVERNOR, governorDeal } from '../sim/governor';
import { PORTS } from '../sim/port';
import type { ShipState, World } from '../sim/types';
import { createWorld } from '../sim/world';
import { HOST_WORDS, dealOf, governorMessage, governorView, peaceHere } from './governor';
import { HOSTS, HOST_H, HOST_W, hostPicture } from './governorPicture';
import { portTiles } from './portTiles';
import type { CardView } from './portCard';

const at = (owner: string): number => PORTS.findIndex((q) => (owner === 'pirates' ? q.haven : q.owner === owner && !q.haven));
function port(owner: string, foes: string[] = [], gold = 1000): { w: World; me: ShipState; i: number } {
  const w = createWorld(5, 2);
  addCaptain(w, 1, 'YOU', true);
  const me = w.ships.find((s) => s.id === 1)!;
  startCareer(w, me);
  const i = at(owner);
  Object.assign(me, { gold, x: PORTS[i]!.x, y: PORTS[i]!.y });
  if (foes.length > 0) me.foes = foes;
  return { w, me, i };
}

describe('CR-3a: the window', () => {
  it('two men in a port of a nation, the chief alone in a haven; letters from the governor only', () => {
    const a = port('england');
    const v = governorView(a.w, a.me, a.i, '')!;
    expect(v.title).toBe(HOST_WORDS.england.name);
    expect(v.tabs!.map((t) => t.key)).toEqual(['england', 'netherlands']);
    expect(v.rows.map((r) => r.key)).toEqual(['job:england', 'letter:spain', 'letter:france']); // CR-3b: his work of the day first
    expect(v.rows.every((r) => r.canBuy)).toBe(true);
    expect(governorView(a.w, a.me, a.i, 'netherlands')!.rows).toEqual([]);
    const h = port('pirates');
    expect(governorView(h.w, h.me, h.i, '')!.tabs).toBeUndefined();
  });
  it('an angry governor asks for peace first, and the rows tell why not', () => {
    const a = port('france', ['france', 'pirates'], 50);
    const v = governorView(a.w, a.me, a.i, '')!;
    expect(v.speech).toBe(HOST_WORDS.france.angry);
    expect(v.rows[0]).toMatchObject({ key: 'pardon:france', canBuy: false, note: 'NOT ENOUGH GOLD', button: `${GOVERNOR.pardonGold} GOLD` });
    expect(v.rows[1]).toMatchObject({ key: 'letter:england', note: 'MAKE PEACE FIRST' });
    expect(governorView(a.w, a.me, a.i, 'netherlands')!.rows.map((r) => r.key)).toEqual(['pardon:pirates']);
    expect(v.tabs!.map((t) => t.alert)).toEqual([true, true]);
    expect(peaceHere(a.me, PORTS[a.i])).toBe(true);
    expect(peaceHere({}, PORTS[a.i])).toBe(false);
  });
  it('the letter you hold: what it brought, and GIVE BACK', () => {
    const a = port('spain');
    governorDeal(a.w, a.me, 'letter', 'england');
    const v = governorView(a.w, a.me, a.i, '')!;
    expect(v.speech).toBe(HOST_WORDS.spain.ours);
    expect(v.rows.map((r) => r.key)).toEqual(['job:spain', 'return:england']);
    expect(dealOf('return:england')).toEqual({ deal: 'return', faction: 'england' });
    expect(dealOf('hull')).toBeNull();
  });
  it('CR-3b: the hunt of the day; while you are on it the row says so', () => {
    const a = port('england');
    const row = governorView(a.w, a.me, a.i, '')!.rows[0]!;
    expect(row).toMatchObject({ canBuy: true, button: 'TAKE IT' });
    expect(governorDeal(a.w, a.me, 'job', 'england')).toBeNull();
    expect(governorView(a.w, a.me, a.i, '')!.rows[0]).toMatchObject({ canBuy: false, button: 'UNDER WAY', note: 'SEE YOUR GOALS' });
  });
  it('a message for every event', () => {
    for (const state of ['given', 'returned', 'lost', 'paid'] as const) expect(governorMessage({ type: 'letter', shipId: 1, state, from: 'england', against: 'spain', gold: 120 }, 1)!.title).not.toBe('');
    expect(governorMessage({ type: 'letter', shipId: 1, state: 'paid', from: 'england', against: 'spain', gold: 120 }, 1)!.line).toBe('120 GOLD FOR THE SPANISH SHIP');
    expect(governorMessage({ type: 'peaceBought', shipId: 1, faction: 'pirates', gold: 200, port: 0 }, 1)!.good).toBe(true);
  });
  it('a ninth square on a touch screen, only in a career', () => {
    const card = { title: '', nation: 'spain', ownerName: '', caption: '', tabs: [] } as CardView;
    expect(portTiles(card).some((t) => t.id === 'governor')).toBe(false);
    expect(portTiles({ ...card, governor: { sign: true } }).find((t) => t.id === 'governor')).toMatchObject({ word: 'GOVERNOR', badge: '!' });
  });
});

describe('CR-3a: five portraits', () => {
  it('each side has its own man, the picture fills any frame', () => {
    expect([...HOSTS].sort()).toEqual([...FACTIONS].sort());
    const seen = new Set<string>();
    for (const f of HOSTS) {
      for (const h of [HOST_H, 400]) {
        const p = hostPicture(f, h);
        expect(p.rgba.length).toBe(HOST_W * h * 4);
        for (let i = 3; i < p.rgba.length; i += 4) if (p.rgba[i] !== 255) throw new Error(`${f}: a hole at ${i}`);
        if (h === HOST_H) seen.add(p.rgba.join());
      }
    }
    expect(seen.size).toBe(HOSTS.length);
  });
});
