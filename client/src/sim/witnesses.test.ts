// CR-1: a side learns of an attack only from a witness who came home.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { newBot } from './bot';
import { addCaptain } from './captains';
import { CAREER, neutralTo, reputation, startCareer, stepCareer } from './career';
import { isFoe } from './fleet';
import { stepLifeboats } from './lifeboat';
import { PORTS } from './port';
import type { BotState, ShipState, SightLevel, World } from './types';
import { Simulation } from './simulation';
import { createWorld } from './world';
import { carriesNews, secondsLeft, seenFromShore, tellTicks } from './witnesses';

const W = CAREER.witness;
/** A place on the chart far from every port and village (the rules here look at distances only). */
const FAR = { x: -50000, y: -50000 };

/** Ship 1 the captain; 2 and 3 Spanish, 4 English; all on the open sea. */
function sea(): { w: World; me: ShipState; ship: (id: number) => ShipState; bot: (id: number) => BotState } {
  const w = createWorld(5, 3);
  addCaptain(w, 1, 'YOU', true);
  const ship = (id: number): ShipState => w.ships.find((s) => s.id === id)!;
  startCareer(w, ship(1));
  w.bots = [2, 3, 4].map((id) => newBot(id, -1, w));
  ['spain', 'spain', 'england'].forEach((n, i) => Object.assign(ship(i + 2), { nation: n, team: i + 2, x: FAR.x + 300 * (i + 1), y: FAR.y }));
  Object.assign(ship(1), FAR);
  return { w, me: ship(1), ship, bot: (id) => w.bots.find((b) => b.shipId === id)! };
}
const hit = (byShipId: number, shipId: number): World['events'][number] => ({ type: 'hit', shipId, byShipId, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 5, sailsLost: 0, crewLost: 0 });
const step = (w: World, ...events: World['events']): void => {
  w.events = events;
  stepCareer(w);
};
const attack = (w: World, id: number): void => step(w, hit(1, id), hit(1, id), hit(1, id));
const sees = (w: World, id: number, levelNow: SightLevel, visible = true): void => {
  (w.sight ??= []).push({ shipId: id, contacts: [{ id: 1, level: levelNow, levelNow, visible, x: 0, y: 0, seenTick: 0, firstTick: 0 }] });
};
const states = (w: World): string[] => w.events.flatMap((e) => (e.type === 'standing' ? [e.state] : []));
/** Ship `id` goes down now with her crew: her boat is launched as the world does it. */
const sink = (w: World, id: number, ...before: World['events']): void => {
  const s = w.ships.find((q) => q.id === id)!;
  s.sunk = true;
  w.events = [...before, { type: 'sunk', shipId: id, byShipId: 1, x: s.x, y: s.y }];
  stepLifeboats(w, 1 / 30);
  stepCareer(w);
};

describe('CR-1: witnesses', () => {
  it('the ship he attacked runs home with the news; only then her side is his enemy', () => {
    const { w, me, ship, bot } = sea();
    attack(w, 2);
    expect(me.foes).toBeUndefined();
    expect(states(w)).toEqual(['warned', 'seen']);
    expect(carriesNews(w, 2)).toBe(true);
    expect(bot(2).tells).toBeDefined();
    expect(bot(2).tradeTo).toEqual(bot(2).tells);
    expect(isFoe(w, ship(2), bot(2), { ...me }, me)).toBe(true); // she knows
    expect(isFoe(w, ship(3), bot(3), { ...me }, me)).toBe(false); // the other did not see it
    expect(neutralTo(w, me, ship(2))).toBe(false);
    Object.assign(ship(2), bot(2).tells);
    step(w);
    expect(me.foes).toEqual(['spain']);
    expect(w.career!.witnesses).toEqual([]);
    expect(bot(2).tells).toBeUndefined();
  });

  it('she tells at the latest when her time is over', () => {
    const { w, me } = sea();
    attack(w, 2);
    w.tick += W.maxSeconds * 30 - 1;
    step(w);
    expect(me.foes).toBeUndefined();
    w.tick += 1;
    step(w);
    expect(me.foes).toEqual(['spain']);
  });

  it('a ship of the same side that sees him well is a witness; one that sees a far sail, or of another side, is not', () => {
    const { w } = sea();
    sees(w, 3, (W.seeLevel - 1) as SightLevel);
    sees(w, 4, 4);
    attack(w, 2);
    expect(w.career!.witnesses!.map((x) => x.shipId)).toEqual([2]);
    w.sight = [];
    sees(w, 3, W.seeLevel as SightLevel);
    step(w, hit(1, 2));
    expect(w.career!.witnesses!.map((x) => x.shipId)).toEqual([2, 3]);
    expect(states(w)).toEqual(['seen']);
  });

  it('a port that sees it needs no witness; in the dark it sees less far', () => {
    const { w, me } = sea();
    const port = PORTS.find((p) => p.owner === 'spain')!;
    Object.assign(me, { x: port.x + W.placeM - 10, y: port.y });
    w.villages = [];
    expect(seenFromShore(w, me, 'spain', W)).toBe(true);
    expect(seenFromShore(w, FAR, 'spain', W)).toBe(false);
    attack(w, 2);
    expect(me.foes).toEqual(['spain']);
  });

  it('sunk with nobody left to row away: nobody will ever know', () => {
    const { w, me, ship } = sea();
    attack(w, 2);
    ship(2).crew = 1;
    sink(w, 2);
    expect(states(w)).toEqual(['unseen']);
    w.tick += 1e6;
    step(w);
    expect(me.foes).toBeUndefined();
    expect(w.career!.strikes).toEqual({});
  });

  it('the survivors are silent when he takes them up, and tell when a ship of theirs does', () => {
    for (const by of [1, 3]) {
      const { w, me, ship } = sea();
      attack(w, 2);
      ship(2).crew = 40;
      sink(w, 2);
      expect(w.career!.witnesses).toMatchObject([{ shipId: 2, boat: true }]);
      expect(states(w)).toEqual(['seen']);
      step(w, { type: 'rescued', shipId: 2, byShipId: by, men: 10 });
      expect(carriesNews(w, 3)).toBe(by === 3);
      w.tick += W.maxSeconds * 30;
      step(w);
      expect(me.foes).toEqual(by === 1 ? undefined : ['spain']);
    }
  });

  it('a ship of another side takes them home but has no quarrel with him', () => {
    const { w, me, ship } = sea();
    attack(w, 2);
    ship(2).crew = 40;
    sink(w, 2);
    step(w, { type: 'rescued', shipId: 2, byShipId: 4, men: 10 });
    expect(carriesNews(w, 4)).toBe(false);
    expect(neutralTo(w, me, ship(4))).toBe(true);
    w.tick += W.maxSeconds * 30;
    step(w);
    expect(me.foes).toEqual(['spain']);
  });

  it('a boat nobody took tells only when a coast with people is near', () => {
    for (const near of [true, false]) {
      const { w, me, ship } = sea();
      attack(w, 2);
      ship(2).crew = 40;
      sink(w, 2);
      const at = near ? { x: PORTS[0]!.x + W.boatShoreM - 10, y: PORTS[0]!.y } : FAR;
      step(w, { type: 'lifeboatLost', shipId: 2, men: 10, ...at });
      expect(me.foes).toEqual(near ? ['spain'] : undefined);
    }
  });

  it('one broadside sinks her: her boat still knows', () => {
    const { w, ship } = sea();
    ship(2).crew = 40;
    sink(w, 2, hit(1, 2), hit(1, 2), hit(1, 2));
    expect(w.career!.witnesses).toMatchObject([{ shipId: 2, boat: true }]);
  });

  it('a beaten ship waits for his word: let go she tells, taken she does not, sold at an auction she shows it to all', () => {
    const { w, me, ship } = sea();
    attack(w, 2);
    ship(2).struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    w.tick += W.maxSeconds * 30;
    step(w);
    expect(me.foes).toBeUndefined();
    ship(2).prizeOf = { captorId: 1, seconds: 0, valueGold: 100, team: 2, nation: 'spain' };
    step(w, { type: 'prizeChoice', shipId: 2, byShipId: 1, choice: 'prize' } as World['events'][number]);
    expect(w.career!.witnesses).toEqual([]);
    expect(me.foes).toBeUndefined();
    step(w, { type: 'auction', shipId: 2, byShipId: 1, x: 0, y: 0, port: 0 });
    expect(me.foes).toEqual(['spain']);
  });

  it('a prize under a prize crew belongs to her captor, not to her first owner (your log 25 Dec)', () => {
    const { w, me, ship } = sea();
    // ship 4 (here a pirate) has taken the Spanish ship 2
    ship(4).nation = 'pirates';
    Object.assign(ship(2), { nation: 'pirates', prizeOf: { captorId: 4, seconds: 0, valueGold: 100, team: 2, nation: 'spain' } });
    attack(w, 2);
    expect(w.events.flatMap((e) => (e.type === 'standing' ? [`${e.faction} ${e.state}`] : []))).toEqual(['pirates warned', 'pirates seen']);
    expect(w.career!.witnesses).toMatchObject([{ shipId: 2, faction: 'pirates' }]);
    // he takes her back and sells her: Spain does not mind
    step(w, { type: 'boarding', shipId: 1, targetId: 2, attackers: 20, defenders: 10, struck: false });
    Object.assign(ship(2), { nation: 'netherlands', prizeOf: { captorId: 1, seconds: 0, valueGold: 100, team: 2, nation: 'spain' } });
    step(w, { type: 'auction', shipId: 2, byShipId: 1, x: 0, y: 0, port: 0 });
    expect(me.foes).toBeUndefined();
  });

  it('the prize of the captain his job names is fair game: no word about it', () => {
    const { w, me, ship } = sea();
    ship(4).nation = 'pirates';
    Object.assign(ship(2), { nation: 'pirates', prizeOf: { captorId: 4, seconds: 0, valueGold: 100, team: 2, nation: 'spain' } });
    w.contracts = [{ shipId: 1, kind: 'hunt', fromPort: 0, toPort: -1, pay: 100, acceptedTick: 0, targetId: 4 }];
    attack(w, 2);
    attack(w, 2);
    expect(states(w)).toEqual([]);
    expect(me.foes).toBeUndefined();
  });

  it('a witness taken by others tells nothing: her men are prisoners', () => {
    const { w, me, ship } = sea();
    attack(w, 2);
    Object.assign(ship(2), { nation: 'pirates', prizeOf: { captorId: 4, seconds: 0, valueGold: 100, team: 2, nation: 'spain' } });
    step(w);
    expect(states(w)).toEqual(['unseen']);
    w.tick += W.maxSeconds * 30;
    step(w);
    expect(me.foes).toBeUndefined();
  });

  it('a renegade sold at an auction offends nobody', () => {
    const { w, me, ship, bot } = sea();
    bot(2).renegade = true;
    step(w, { type: 'boarding', shipId: 1, targetId: 2, attackers: 20, defenders: 10, struck: false });
    delete bot(2).renegade; // (the winner's men sail her now)
    ship(2).prizeOf = { captorId: 1, seconds: 0, valueGold: 100, team: 2, nation: 'spain' };
    step(w, { type: 'auction', shipId: 2, byShipId: 1, x: 0, y: 0, port: 0 });
    expect(me.foes).toBeUndefined();
  });

  it('she really sails home and leaves her caravan for it', () => {
    const { w, me, ship, bot } = sea();
    const [from, to] = PORTS.filter((p) => p.owner === 'spain').sort((a, b) => a.x - b.x);
    const off = { x: from!.x + 211, y: from!.y - 448 }; // the open water outside the harbour
    Object.assign(ship(2), off);
    Object.assign(ship(4), { x: off.x + 1200, y: off.y });
    Object.assign(ship(3), { x: off.x, y: off.y - 200, team: ship(2).team }); // her leader lies still and waits
    w.bots = w.bots.filter((b) => b.shipId !== 3);
    bot(2).caravanOf = 3;
    bot(2).tells = { x: to!.x, y: to!.y };
    w.career!.witnesses = [{ shipId: 2, faction: 'spain', tellTick: 1e9, home: { x: to!.x, y: to!.y } }];
    const way = (): number => Math.hypot(ship(2).x - to!.x, ship(2).y - to!.y);
    const before = way();
    const sim = new Simulation(w);
    for (let i = 0; i < 80 * 30; i++) {
      Object.assign(me, FAR);
      Object.assign(bot(2), { caravanOf: 3, enemyId: 4 }); // (they stay so for the whole test)
      sim.update(1 / 30);
    }
    expect(bot(2).tells).toBeDefined();
    expect(way()).toBeLessThan(before - 300);
  }, 300000);

  it('the news outlives a save (plain JSON)', () => {
    const { w, ship } = sea();
    attack(w, 2);
    ship(2).crew = 40;
    sink(w, 2);
    expect(JSON.parse(JSON.stringify(w.career))).toEqual(w.career);
    expect(secondsLeft(w, w.career!.witnesses!)).toBeGreaterThan(0);
  });

  it('the way home takes its time, between two bounds', () => {
    expect(tellTicks(0, W)).toBe(W.minSeconds * 30);
    expect(tellTicks(1000 * W.tellMps, { ...W, maxSeconds: 2000 })).toBe(1000 * 30);
    expect(tellTicks(Infinity, W)).toBe(W.maxSeconds * 30);
  });

  it('what the ports call him follows from his enemies', () => {
    expect([undefined, ['spain'], ['spain', 'england'], ['pirates'], ['pirates', 'spain']].map((foes) => reputation(foes ? { foes } : {}))).toEqual(['FREE CAPTAIN', 'RAIDER', 'PIRATE', 'PIRATE HUNTER', 'OUTCAST']);
  });
});
