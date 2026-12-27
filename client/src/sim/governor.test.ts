// CR-3a: letters of marque and pardons.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { newBot } from './bot';
import { reputation, startCareer, stepCareer } from './career';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { GUILD, newEconomy, crownOf, purseAt } from './economy';
import { GOVERNOR, governorDeal, governorProblem, hostsOf, letterFoes, pardonPrice, rewardGold, speaksFor } from './governor';
import { PORTS } from './port';
import { takeShip } from './prize';
import { feeFor, relationOf } from './relations';
import type { ShipState, SimEvent, World } from './types';
import { createWorld } from './world';

const at = (owner: string): number => PORTS.findIndex((q) => (owner === 'pirates' ? q.haven : q.owner === owner && !q.haven));

/** Ship 1 the captain with 2000 gold in a port of `owner`; 2 Spanish, 3 English, 4 French. */
function port(owner: string, foes: string[] = []): { w: World; me: ShipState; ship: (id: number) => ShipState } {
  const w = createWorld(5, 4);
  addCaptain(w, 1, 'YOU', true);
  w.economy = newEconomy(PORTS.length);
  const ship = (id: number): ShipState => w.ships.find((s) => s.id === id)!;
  const me = ship(1);
  startCareer(w, me);
  me.gold = 2000;
  const q = PORTS[at(owner)]!;
  Object.assign(me, { x: q.x, y: q.y });
  if (foes.length > 0) me.foes = foes;
  w.bots = [2, 3, 4].map((id) => newBot(id, -1, w));
  ['spain', 'england', 'france'].forEach((n, i) => Object.assign(ship(i + 2), { nation: n, team: i + 2, x: q.x + 5000, y: q.y, shipClass: 'brigantine' }));
  return { w, me, ship };
}
const step = (w: World, ...events: SimEvent[]): SimEvent[] => {
  w.events = events;
  stepCareer(w);
  return w.events;
};
const sunk = (id: number): SimEvent => ({ type: 'sunk', shipId: id, byShipId: 1 }) as SimEvent;
const captured = (id: number, retaken = false): SimEvent => ({ type: 'captured', shipId: id, byShipId: 1, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 0, cargoT: 0, joined: 0, ...(retaken ? { retaken } : {}) });
const chose = (id: number, choice: 'send' | 'release' | 'sink'): SimEvent => ({ type: 'prizeChoice', shipId: id, byShipId: 1, choice, prizeCrew: 0 }) as SimEvent;

describe('who receives a captain', () => {
  it('a governor and a Dutch agent in every nation port, the chief in a haven', () => {
    for (const q of PORTS) expect(hostsOf(q)).toEqual(q.haven ? ['pirates'] : [q.owner, 'netherlands']);
    expect(hostsOf({})).toEqual([]);
  });
  it('letters against the enemies of the nation; the Dutch and the pirates give none', () => {
    expect(letterFoes('england')).toEqual(['spain', 'france']);
    expect(letterFoes('netherlands')).toEqual([]);
    expect(letterFoes('pirates')).toEqual([]);
  });
  it('a go-between speaks only while he is at peace with you', () => {
    expect(speaksFor('england', {}).map((s) => s.faction)).toEqual(['england', 'spain', 'france']);
    expect(speaksFor('england', { foes: ['england'] })).toEqual([{ faction: 'england', broker: false }]);
    expect(speaksFor('netherlands', {})).toEqual([{ faction: 'netherlands', broker: false }, { faction: 'pirates', broker: true }]);
  });
});

describe('the letter of marque', () => {
  it('costs gold, makes the ports treat you as their own, one at a time', () => {
    const { w, me } = port('england');
    const q = PORTS[at('england')]!;
    const before = feeFor(me, q, 20);
    const crown = crownOf(w, 'england')!.treasury;
    applyCommand(w, { type: 'governor', shipId: 1, deal: 'letter', faction: 'spain' });
    expect(me.gold).toBe(2000 - GOVERNOR.letterGold);
    expect(crownOf(w, 'england')!.treasury).toBe(crown + GOVERNOR.letterGold);
    expect(w.career!.letter).toEqual({ from: 'england', against: 'spain', paid: 0, ships: 0 });
    expect(relationOf(me, q)).toBe('own');
    expect(feeFor(me, q, 20)).toBe(before / 2);
    expect(relationOf(me, PORTS[at('france')]!)).toBe('friend');
    expect(governorDeal(w, me, 'letter', 'france')).toBe('have');
    expect(reputation(me)).toBe('PRIVATEER');
  });
  it('is refused by an enemy, against a friend of theirs, without gold, at sea', () => {
    const e = port('england', ['england']);
    expect(governorDeal(e.w, e.me, 'letter', 'spain')).toBe('foe');
    const a = port('england');
    expect(governorDeal(a.w, a.me, 'letter', 'england')).toBe('here');
    expect(governorDeal(a.w, a.me, 'letter', 'pirates')).toBe('here');
    a.me.gold = GOVERNOR.letterGold - 1;
    expect(governorDeal(a.w, a.me, 'letter', 'spain')).toBe('gold');
    a.me.x += 3000;
    expect(governorDeal(a.w, a.me, 'letter', 'spain')).toBe('port');
    expect(a.me.gold).toBe(GOVERNOR.letterGold - 1);
  });
  it('pays for a ship of that enemy only, sunk or taken and kept', () => {
    const { w, me } = port('england');
    governorDeal(w, me, 'letter', 'spain');
    const gold = me.gold!;
    const pay = rewardGold('brigantine');
    expect(pay).toBeGreaterThan(0);
    step(w, sunk(4)); // French
    expect(me.gold).toBe(gold);
    const events = step(w, sunk(2));
    expect(me.gold).toBe(gold + pay);
    expect(events).toContainEqual({ type: 'letter', shipId: 1, state: 'paid', from: 'england', against: 'spain', gold: pay, victimId: 2 });
    step(w, captured(2));
    expect(me.gold).toBe(gold + pay); // not yet decided
    step(w, chose(2, 'send'));
    expect(me.gold).toBe(gold + 2 * pay);
    expect(w.career!.letter).toMatchObject({ paid: 2 * pay, ships: 2 });
  });
  it('pays nothing for a ship let go, retaken, or scuttled twice over', () => {
    const { w, me } = port('england');
    governorDeal(w, me, 'letter', 'spain');
    const gold = me.gold!;
    step(w, captured(2), chose(2, 'release'));
    step(w, captured(2, true), chose(2, 'send'));
    expect(me.gold).toBe(gold);
    step(w, captured(2), chose(2, 'sink'), sunk(2));
    expect(me.gold).toBe(gold + rewardGold('brigantine'));
  });
  it('pays when he moves to the ship he took', () => {
    const { w, me, ship } = port('england');
    governorDeal(w, me, 'letter', 'spain');
    const gold = me.gold!;
    Object.assign(ship(2), { x: me.x + 20, y: me.y, struck: true });
    step(w, captured(2));
    w.events = [];
    expect(takeShip(w, me, ship(2))).toBe(true);
    stepCareer(w);
    expect(me.gold).toBe(gold + rewardGold('brigantine'));
    expect(me.patron).toBe('england');
    expect(ship(2).patron).toBeUndefined();
  });
  it('the Crown pays no more than it has', () => {
    const { w, me } = port('england');
    governorDeal(w, me, 'letter', 'spain');
    crownOf(w, 'england')!.treasury = 30;
    const gold = me.gold!;
    step(w, sunk(2));
    expect(me.gold).toBe(gold + 30);
    expect(crownOf(w, 'england')!.treasury).toBe(0);
  });
  it('is gone when its nation becomes your enemy; it can be given back', () => {
    const { w, me } = port('england');
    governorDeal(w, me, 'letter', 'spain');
    const events = step(w, { type: 'villageStormed', shipId: 1, ownerBefore: 'england', men: 5, won: true } as SimEvent);
    expect(me.foes).toEqual(['england']);
    expect(w.career!.letter).toBeUndefined();
    expect(me.patron).toBeUndefined();
    expect(events.some((e) => e.type === 'letter' && e.state === 'lost')).toBe(true);
    const b = port('france');
    governorDeal(b.w, b.me, 'letter', 'spain');
    expect(governorDeal(b.w, b.me, 'return', 'spain')).toBeNull();
    expect(b.me.patron).toBeUndefined();
  });
});

describe('a pardon', () => {
  it('the side forgets, the next time is dearer, the gold goes to their Crown', () => {
    const { w, me } = port('england', ['england', 'pirates']);
    w.bots[1]!.enemyId = 1;
    me.offender = { port: at('england'), forgiveLeft: 60 };
    const crown = crownOf(w, 'england')!.treasury;
    expect(governorDeal(w, me, 'pardon', 'england')).toBeNull();
    expect(me.gold).toBe(2000 - GOVERNOR.pardonGold);
    expect(crownOf(w, 'england')!.treasury).toBe(crown + GOVERNOR.pardonGold);
    expect(me.foes).toEqual(['pirates']);
    expect(w.bots[1]!.enemyId).toBe(-1);
    expect(me.offender).toBeUndefined();
    expect(pardonPrice(w.career!, 'england', false).gold).toBe(GOVERNOR.pardonGold * (1 + GOVERNOR.pardonMore));
    expect(governorDeal(w, me, 'pardon', 'england')).toBe('peace');
  });
  it('another governor speaks for them for more, and his port keeps the difference', () => {
    const { w, me } = port('france', ['spain']);
    const money = w.economy!.ports[at('france')]!;
    const had = money.treasury;
    expect(governorDeal(w, me, 'pardon', 'spain')).toBeNull();
    const fee = GOVERNOR.pardonGold * GOVERNOR.brokerShare;
    expect(me.gold).toBe(2000 - GOVERNOR.pardonGold - fee);
    expect(money.treasury).toBe(had + fee);
    expect(me.foes).toBeUndefined();
  });
  it('the Dutch agent: his guild at the plain price, the Brotherhood as a go-between', () => {
    const { w, me } = port('spain', ['netherlands', 'pirates']);
    const guild = purseAt(w, GUILD)!.treasury;
    expect(governorDeal(w, me, 'pardon', 'pirates')).toBe('here'); // he does not speak while his guild is angry
    expect(governorDeal(w, me, 'pardon', 'netherlands')).toBeNull();
    expect(purseAt(w, GUILD)!.treasury).toBe(guild + GOVERNOR.pardonGold);
    expect(governorDeal(w, me, 'pardon', 'pirates')).toBeNull();
    expect(me.gold).toBe(2000 - GOVERNOR.pardonGold - GOVERNOR.pardonGold * (1 + GOVERNOR.brokerShare));
    const h = port('pirates', ['pirates', 'spain']);
    expect(governorDeal(h.w, h.me, 'pardon', 'spain')).toBe('here');
    expect(governorDeal(h.w, h.me, 'pardon', 'pirates')).toBeNull();
  });
  it('not from the side your letter is against', () => {
    const { w, me } = port('england');
    governorDeal(w, me, 'letter', 'spain');
    me.foes = ['spain'];
    expect(governorProblem(w, me, at('england'), 'pardon', 'spain', 2000)).toBe('letter');
  });
});
