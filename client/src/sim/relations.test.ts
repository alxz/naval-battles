// E1-4: how a port sees a ship by her flag: dues, and no powder or hands for an enemy.
import { describe, expect, it } from 'vitest';
import { createLanWorld } from '../net/lanBattle';
import { createArenaWorld } from './arena';
import { SHIP_CLASSES } from './data';
import { ECONOMY, newEconomy, stepEconomy } from './economy';
import { PORTS, type Port, stepPortRepair } from './port';
import { atWar, feeFor, relationOf, serves } from './relations';
import type { ShipState } from './types';

const spain = { owner: 'spain' };
const nat = (nation: string, shipClass = 'sloop'): Pick<ShipState, 'nation' | 'shipClass'> => ({ nation, shipClass });

describe('E1-4: relations', () => {
  it('the three nations are at war with each other, nobody with the Dutch', () => {
    expect(atWar('england', 'spain')).toBe(true);
    expect(atWar('spain', 'england')).toBe(true);
    expect(atWar('france', 'spain')).toBe(true);
    expect(atWar('netherlands', 'spain')).toBe(false);
  });

  it('own, friend (Dutch), enemy and a pirate in a nation port; a haven', () => {
    expect(relationOf(nat('spain'), spain)).toBe('own');
    expect(relationOf(nat('netherlands'), spain)).toBe('friend');
    expect(relationOf(nat('england'), spain)).toBe('enemy');
    expect(relationOf(nat('pirates'), spain)).toBe('enemy');
    expect(relationOf(nat('pirates'), { owner: 'pirates' })).toBe('own');
    expect(relationOf(nat('france'), { owner: 'pirates' })).toBe('neutral');
    expect(relationOf(nat('france'), {})).toBe('friend'); // a port with no owner
  });

  it('dues: half for her own, the plain fee for the Dutch, three times for an enemy; by class', () => {
    const base = ECONOMY.entryFee;
    expect(feeFor(nat('spain'), spain, base)).toBe(base / 2);
    expect(feeFor(nat('netherlands'), spain, base)).toBe(base);
    expect(feeFor(nat('england'), spain, base)).toBe(base * 3);
    expect(feeFor(nat('netherlands', 'fluyt'), spain, base)).toBe(base * 2);
    expect(feeFor(nat('england', 'frigate'), spain, base)).toBe(base * 9);
  });

  it('a neutral flag (a treaty in the table) pays one and a half times', () => {
    const peace = { war: [], dues: { own: 0.5, friend: 1, neutral: 1.5, enemy: 3 }, refuse: {}, classFee: {} };
    expect(relationOf(nat('england'), spain, peace)).toBe('neutral');
    expect(feeFor(nat('england'), spain, 20, peace)).toBe(30);
    expect(serves(nat('england'), spain, 'ammo', peace)).toBe(true);
  });

  it('an enemy is mended but gets no powder and no hands', () => {
    expect(serves(nat('spain'), spain, 'ammo')).toBe(true);
    expect(serves(nat('netherlands'), spain, 'crew')).toBe(true);
    expect(serves(nat('england'), spain, 'ammo')).toBe(false);
    expect(serves(nat('england'), spain, 'crew')).toBe(false);
  });
});

describe('E1-4: the fee at the gate and the service in port', () => {
  const ports: Port[] = [{ ...PORTS[0]!, owner: 'spain', haven: false, harbourR: undefined }, { ...PORTS[1]!, owner: 'england', haven: false, harbourR: undefined }];

  function lie(nation: string, at: number) {
    const w = createArenaWorld(5150, 20);
    w.economy = newEconomy(ports.length);
    const ship = w.ships.find((s) => s.shipClass === 'sloop' && s.nation !== 'netherlands')!;
    Object.assign(ship, { nation, x: ports[at]!.x, y: ports[at]!.y, speed: 0, gold: 500, sunk: false });
    delete ship.prizeOf;
    w.economy.calls[ship.id] = { port: -1, served: false, until: {} };
    return { w, ship };
  }

  it('the Spanish pay 10 at Havana of Spain, the English 60 (three times the 20, by a sloop)', () => {
    const own = lie('spain', 0);
    stepEconomy(own.w, ports);
    expect(own.ship.gold).toBe(500 - ECONOMY.entryFee / 2);
    const foe = lie('england', 0);
    stepEconomy(foe.w, ports);
    expect(foe.ship.gold).toBe(500 - ECONOMY.entryFee * 3);
  });

  it('a hurt enemy sloop gets her hull mended but no hands and no powder', () => {
    const { w, ship } = lie('england', 0);
    stepEconomy(w, ports);
    const params = SHIP_CLASSES['sloop']!;
    Object.assign(ship, { hull: params.hullPoints * 0.3, crew: 10 });
    for (let i = 0; i < 90; i++) stepPortRepair(w, 1 / 30, ports);
    expect(ship.hull).toBeGreaterThan(params.hullPoints * 0.3);
    expect(ship.crew).toBe(10);
    const own = lie('spain', 0);
    stepEconomy(own.w, ports);
    Object.assign(own.ship, { crew: 10 });
    for (let i = 0; i < 90; i++) stepPortRepair(own.w, 1 / 30, ports);
    expect(own.ship.crew).toBeGreaterThan(10);
  });
});

describe('E1-4: a LAN or Solo host world has Dutch merchants (bug of 15 Dec: no Dutch in the log)', () => {
  it('the honest merchants of a LAN world are mostly Dutch, no warship is', () => {
    let dutch = 0;
    let merchants = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { world } = createLanWorld({ seed, side: 'pirate', bots: 12 });
      for (const s of world.ships.slice(1)) {
        if (SHIP_CLASSES[s.shipClass]?.trader) {
          merchants++;
          if (s.nation === 'netherlands') dutch++;
        } else expect(s.nation).not.toBe('netherlands');
      }
    }
    expect(merchants).toBeGreaterThan(10);
    expect(dutch).toBeGreaterThan(merchants * 0.4);
  });
});
