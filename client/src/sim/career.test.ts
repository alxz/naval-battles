// CR-0: the free captain: at peace with all, until he makes enemies himself.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { newBot } from './bot';
import { atPeace, CAREER, neutralTo, startCareer, stepCareer } from './career';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { SHIP_CLASSES } from './data';
import { isFoe } from './fleet';
import { outlawRenegades } from './law';
import { PORTS } from './port';
import { takeShip } from './prize';
import { relationOf, serves } from './relations';
import type { BotState, ShipState, World } from './types';
import { villageHostile } from './villageGuns';
import { createWorld } from './world';

/** Ship 1 the captain; 2 a Spanish warship, 3 an English one, 4 a pirate, 5 a renegade. */
function sea(): { w: World; me: ShipState; ship: (id: number) => ShipState; bot: (id: number) => BotState } {
  const w = createWorld(5, 4);
  addCaptain(w, 1, 'YOU', true);
  const ship = (id: number): ShipState => w.ships.find((s) => s.id === id)!;
  startCareer(w, ship(1));
  w.bots = [2, 3, 4, 5].map((id) => newBot(id, -1, w));
  ['spain', 'england', 'pirates', 'pirates'].forEach((n, i) => Object.assign(ship(i + 2), { nation: n, team: i + 2, x: 200 * (i + 1), y: 0 }));
  const bot = (id: number): BotState => w.bots.find((b) => b.shipId === id)!;
  bot(5).renegade = true;
  return { w, me: ship(1), ship, bot };
}
const hit = (byShipId: number, shipId: number): World['events'][number] => ({ type: 'hit', shipId, byShipId, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 5, sailsLost: 0, crewLost: 0 });
const step = (w: World, ...events: World['events']): void => {
  w.events = events;
  stepCareer(w);
};
/** CR-1: time enough for every witness to come home. */
const tell = (w: World): void => {
  w.tick += CAREER.witness.maxSeconds * 30;
  step(w);
};

describe('CR-0: a free captain', () => {
  it('starts with a purse and half a crew, under the neutral flag, and nobody hunts him but the renegades', () => {
    const { w, me, ship, bot } = sea();
    expect(me).toMatchObject({ nation: 'netherlands', gold: CAREER.startGold, crew: Math.round(SHIP_CLASSES[me.shipClass]!.crew * CAREER.startCrewShare) });
    for (const id of [2, 3, 4]) {
      expect(isFoe(w, ship(id), bot(id), { ...me }, me), String(id)).toBe(false);
      expect(neutralTo(w, me, ship(id))).toBe(true);
    }
    expect(isFoe(w, ship(5), bot(5), { ...me }, me)).toBe(true);
    expect(neutralTo(w, me, ship(5))).toBe(false);
  });

  it('every port serves him, the haven too', () => {
    const { w, me } = sea();
    for (const port of PORTS) {
      expect(serves(me, port, 'ammo'), port.name).toBe(true);
      Object.assign(me, { x: port.x, y: port.y });
      delete me.offender;
      outlawRenegades(w);
      expect(me.offender, port.name).toBeUndefined();
    }
  });

  it('two stray balls are forgiven, the third makes an enemy of the whole side, its ports and villages', () => {
    const { w, me, ship, bot } = sea();
    step(w, hit(1, 2));
    expect(w.events.at(-1)).toMatchObject({ type: 'standing', faction: 'spain', state: 'warned' });
    step(w, hit(1, 2));
    expect(atPeace(me, 'spain')).toBe(true);
    step(w, hit(1, 2));
    expect(atPeace(me, 'spain')).toBe(true); // CR-1: they do not know it yet
    tell(w);
    expect(me.foes).toEqual(['spain']);
    expect(isFoe(w, ship(2), bot(2), { ...me }, me)).toBe(true);
    expect(isFoe(w, ship(3), bot(3), { ...me }, me)).toBe(false);
    expect(relationOf(me, { owner: 'spain' })).toBe('enemy');
    expect(relationOf(me, { owner: 'england' })).not.toBe('enemy');
    const v = w.villages![0]!;
    v.owner = 'spain';
    expect(villageHostile(w, v, me)).toBe(true);
    v.owner = 'england';
    expect(villageHostile(w, v, me)).toBe(false);
  });

  it('self-defence, a renegade and the ship of his job cost him nothing', () => {
    const { w, me } = sea();
    step(w, hit(2, 1));
    for (let i = 0; i < 5; i++) step(w, hit(1, 2), hit(1, 5));
    w.contracts = [{ shipId: 1, kind: 'hunt', fromPort: 0, toPort: -1, pay: 100, acceptedTick: 0, targetId: 4 }];
    for (let i = 0; i < 5; i++) step(w, hit(1, 4));
    expect(me.foes).toBeUndefined();
  });

  it('a boarding and a storm need no third warning', () => {
    const { w, me } = sea();
    step(w, { type: 'boarding', shipId: 1, targetId: 3, attackers: 20, defenders: 10, struck: false });
    tell(w);
    expect(me.foes).toEqual(['england']);
    step(w, { type: 'villageStormed', shipId: 1, villageId: 1, men: 20, items: 0, chance: 1, won: true, lostAttackers: 0, lostDefenders: 0, ownerBefore: 'france', gold: 0 });
    expect(me.foes).toEqual(['england', 'france']);
    expect(w.career!.villages).toBe(1);
  });

  it('another ship clears the name, but not with a side that saw him change', () => {
    const { w, me, ship } = sea();
    me.foes = ['spain', 'pirates'];
    me.crew = 40;
    Object.assign(ship(3), { x: me.x + 20, y: me.y, crew: 5, struck: true });
    Object.assign(ship(2), { x: me.x + 5000, y: me.y });
    Object.assign(ship(4), { x: me.x + 600, y: me.y });
    w.events = [];
    expect(takeShip(w, me, ship(3))).toBe(true);
    stepCareer(w);
    expect(me.foes).toEqual(['pirates']);
    expect(ship(3).foes).toBeUndefined();
    expect(w.events).toContainEqual({ type: 'standing', shipId: 1, faction: 'spain', state: 'peace' });
  });

  it('a lost ship costs half the gold; a new sloop, no enemies, the same sea', () => {
    const { w, me } = sea();
    me.gold = 901;
    me.foes = ['spain'];
    applyCommand(w, { type: 'newLife', shipId: 1, headingRad: 0 });
    expect(me.gold).toBe(901); // not while he is afloat
    me.sunk = true;
    step(w, { type: 'sunk', shipId: 1, byShipId: 2, x: 0, y: 0 });
    applyCommand(w, { type: 'newLife', shipId: 1, headingRad: 0 });
    expect(me).toMatchObject({ sunk: false, shipClass: 'sloop', gold: 450, nation: 'netherlands' });
    expect(me.foes).toBeUndefined();
    expect(w.career).toMatchObject({ lost: 1, bestGold: 150 });
    expect(PORTS.some((p) => !p.haven && Math.hypot(p.x - me.x, p.y - me.y) < 900)).toBe(true);
  });
});
