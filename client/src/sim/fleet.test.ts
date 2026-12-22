// LIFE-1: the living sea of Solo and LAN. It needs the owners of the ports, so these tests run on the real Caribbean map (the others on the test sea).
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { addCaptain } from './captains';
import { canPayRepair } from './bot';
import { escorteeOf } from './convoy';
import { ENEMY_CLASS_WEIGHTS, createWorld, enemiesFor } from './world';
import { SHIP_CLASSES } from './data';
import { FLEET, fleetLineup, homePorts, isFoe, launchFleet, pickName, replacementPorts, stepFleet, teamOf } from './fleet';
import { newEconomy } from './economy';
import { PORTS } from './port';
import { stepHappenings } from './happenings';
import type { PlayerSide } from './sides';
import type { ShipState, World } from './types';
import names from '../data/shipNames.json';

const AT = { x: 3085, y: 1645 };

function battle(side: PlayerSide = 'navy', bots = 26, seed = 11): World {
  const world = createWorld(seed, bots);
  world.ships[0]!.nation = side === 'navy' ? 'france' : 'pirates';
  world.ships[0]!.team = 0;
  world.ships[0]!.x = AT.x;
  world.ships[0]!.y = AT.y;
  addCaptain(world, 1, 'YOU', true);
  launchFleet(world, { seed, side, navy: 'france', at: AT, weights: ENEMY_CLASS_WEIGHTS });
  world.events = [];
  return world;
}
const bot = (w: World, s: ShipState) => w.bots.find((b) => b.shipId === s.id)!;

describe('the line-up', () => {
  it('holds merchants, pirates and warships of all three nations, the same for the same seed', () => {
    for (const seed of [1, 22, 333, 4444]) {
      const n = enemiesFor(seed, 0);
      const line = fleetLineup(seed, n, ENEMY_CLASS_WEIGHTS);
      expect(line).toHaveLength(n);
      expect(line).toEqual(fleetLineup(seed, n, ENEMY_CLASS_WEIGHTS));
      const traders = line.filter((l) => SHIP_CLASSES[l.shipClass]!.trader);
      const pirates = line.filter((l) => l.nation === 'pirates');
      expect(traders.length).toBe(Math.round(n * FLEET.traderShare));
      expect(pirates.length).toBe(Math.round(n * FLEET.pirateShare));
      expect(traders.every((l) => l.nation !== 'pirates')).toBe(true);
      for (const nation of ['england', 'spain', 'france']) expect(line.filter((l) => l.nation === nation && !SHIP_CLASSES[l.shipClass]!.trader).length).toBeGreaterThanOrEqual(2);
      const near = line.filter((l) => l.near).length / n;
      expect(near).toBeGreaterThan(0.2);
      expect(near).toBeLessThan(0.45);
    }
  });
  it('a small battle still has a pirate', () => {
    expect(fleetLineup(5, 3, ENEMY_CLASS_WEIGHTS).filter((l) => l.nation === 'pirates')).toHaveLength(1);
  });
});

describe('launchFleet', () => {
  it('every bot has a name of its own, a bot at the helm, open water, and nobody starts on top of you', () => {
    const w = battle();
    const bots = w.ships.slice(1);
    expect(new Set(bots.map((s) => s.name)).size).toBe(bots.length);
    expect(w.bots).toHaveLength(bots.length);
    for (const s of bots) expect(Math.hypot(s.x - AT.x, s.y - AT.y)).toBeGreaterThan(FLEET.nearMinM - 250);
    expect(bots.filter((s) => Math.hypot(s.x - AT.x, s.y - AT.y) < FLEET.nearMaxM + 300).length).toBeGreaterThanOrEqual(5);
    expect(bots.filter((s) => Math.hypot(s.x - AT.x, s.y - AT.y) > 4000).length).toBeGreaterThanOrEqual(8);
  });
  it('sides: your flag is team 0, each other nation its own number', () => {
    const w = battle('navy');
    for (const s of w.ships.slice(1)) expect(s.team === 0).toBe(s.nation === 'france');
    const spain = w.ships.find((s) => s.nation === 'spain')!;
    const england = w.ships.find((s) => s.nation === 'england')!;
    expect(spain.team).not.toBe(england.team);
    const p = battle('pirate');
    for (const s of p.ships.slice(1)) expect(s.team === 0).toBe(s.nation === 'pirates');
    expect(battle('renegade').ships.slice(1).every((s) => s.team !== 0)).toBe(true);
  });
});

describe('isFoe', () => {
  const w = battle('navy');
  const war = (nation: string): ShipState => w.ships.find((s) => s.id !== 1 && s.nation === nation && !SHIP_CLASSES[s.shipClass]!.trader)!;
  const foe = (a: ShipState, b: ShipState, flag: string | undefined = b.nation): boolean => isFoe(w, a, bot(w, a), { ...b, nation: flag }, b);
  it('nations at war fight, the Dutch are left alone, pirates take everybody but each other', () => {
    const dutch: ShipState = { ...war('spain'), id: 900, nation: 'netherlands' };
    expect(foe(war('spain'), war('england'))).toBe(true);
    expect(foe(war('spain'), dutch)).toBe(false);
    expect(foe(war('spain'), war('pirates'))).toBe(true);
    expect(foe(war('pirates'), dutch)).toBe(true);
    const other = w.ships.filter((s) => s.nation === 'pirates')[1]!;
    expect(foe(war('pirates'), other)).toBe(false);
    bot(w, other).renegade = true;
    expect(foe(war('pirates'), other)).toBe(true);
    expect(teamOf(w, other)).toBeGreaterThan(1000);
    delete bot(w, other).renegade;
  });
  it('a false flag is believed, an unread flag is suspected, and whoever fired is an enemy whatever he flies', () => {
    const pirate = war('pirates');
    expect(foe(war('spain'), pirate, 'netherlands')).toBe(false);
    expect(isFoe(w, war('spain'), bot(w, war('spain')), { ...pirate, nation: undefined }, pirate)).toBe(true);
    const b = bot(w, war('spain'));
    b.hitBy = { id: pirate.id, left: 5 };
    expect(foe(war('spain'), pirate, 'netherlands')).toBe(true);
    delete b.hitBy;
  });
});

describe('a lost ship is replaced', () => {
  it('from the port of her nation nearest to the loss, after respawnSeconds, with a new name and a clean slate', () => {
    const w = battle('navy');
    const s = w.ships.find((q) => q.nation === 'spain' && !SHIP_CLASSES[q.shipClass]!.trader)!;
    const old = { name: s.name, shipClass: s.shipClass };
    Object.assign(s, { x: -6000, y: -3500, sunk: true, hull: 0, gold: 5, bounty: 100 });
    w.sight = [{ shipId: 1, contacts: [{ id: s.id, level: 3, levelNow: 1, visible: false, x: 0, y: 0, seenTick: 0, firstTick: 0 }] }];
    w.events = [{ type: 'sunk', shipId: s.id, byShipId: 1 }] as World['events'];
    stepFleet(w, 1 / 30);
    w.events = [];
    w.tick = FLEET.respawnSeconds * 30 - 30;
    stepFleet(w, 1 / 30);
    expect(s.sunk).toBe(true);
    w.tick = FLEET.respawnSeconds * 30;
    stepFleet(w, 1 / 30);
    expect(s.sunk).toBe(false);
    expect(w.events.find((e) => e.type === 'respawn')).toMatchObject({ shipId: s.id, port: 'Havana' });
    expect(s.name).not.toBe(old.name);
    expect(s.shipClass).toBe(old.shipClass);
    expect(s.hull).toBe(SHIP_CLASSES[s.shipClass]!.hullPoints);
    expect(s.bounty).toBeUndefined();
    expect(w.sight![0]!.contacts).toHaveLength(0);
    expect(w.fleet!.due).toHaveLength(0);
  });
  it('a pirate comes back in a haven, and not from a port you lie in when there is another', () => {
    const w = battle('navy');
    expect(homePorts('pirates', 'sloop').every((p) => p.haven)).toBe(true);
    const havana = PORTS.find((p) => p.name === 'Havana')!;
    expect(replacementPorts(w, 'spain', 'sloop', havana)[0]!.name).toBe('Havana');
    Object.assign(w.ships[0]!, { x: havana.x, y: havana.y });
    const list = replacementPorts(w, 'spain', 'sloop', havana);
    expect(list[0]!.name).not.toBe('Havana');
    expect(list.at(-1)!.name).toBe('Havana');
  });
  it('never touches the captain', () => {
    const w = battle('navy');
    w.ships[0]!.sunk = true;
    w.events = [{ type: 'sunk', shipId: 1, byShipId: 2 }] as World['events'];
    stepFleet(w, 1 / 30);
    expect(w.fleet!.due).toHaveLength(0);
  });
});

describe('names', () => {
  it('fit the labels and the pixel font, no name twice in a list', () => {
    for (const list of Object.values(names)) {
      expect(new Set(list).size).toBe(list.length);
      for (const n of list) expect(n).toMatch(/^[A-Za-z' ]{3,16}$/);
    }
  });
  it('a taken name is not given again; a full list still gives one', () => {
    const all = new Set(names.spain);
    const last = names.spain[7]!;
    all.delete(last);
    expect(pickName('spain', 3, 3, all)).toBe(last);
    expect(pickName('spain', 3, 3, new Set(names.spain))).toMatch(/ II$/);
  });
});

describe('the port trap (your test 22 Dec: SLOOP 8 lay 57 minutes in Santo Domingo)', () => {
  it('an empty purse buys no repair in a foreign port above the free patch; her own Crown pays', () => {
    const w = battle('navy');
    w.economy = newEconomy(PORTS.length);
    const s = w.ships.find((q) => q.nation === 'spain' && !SHIP_CLASSES[q.shipClass]!.trader)!;
    const full = SHIP_CLASSES[s.shipClass]!.hullPoints;
    s.gold = 0;
    s.hull = full * 0.8;
    expect(canPayRepair(w, s, { owner: 'england' })).toBe(false);
    expect(canPayRepair(w, s, { owner: 'spain' })).toBe(true);
    s.hull = full * 0.1;
    expect(canPayRepair(w, s, { owner: 'england' })).toBe(true);
    s.gold = 50;
    s.hull = full * 0.8;
    expect(canPayRepair(w, s, { owner: 'england' })).toBe(true);
  });
});

describe('convoys and finds', () => {
  it('a hired escort of another flag guards a Dutch merchant and keeps her own side', () => {
    const w = battle('navy');
    const dutch = w.ships.find((s) => s.nation === 'netherlands')!;
    const spain = w.ships.find((s) => s.nation === 'spain' && !SHIP_CLASSES[s.shipClass]!.trader)!;
    bot(w, spain).escortOf = dutch.id;
    expect(escorteeOf(w, bot(w, spain))?.id).toBe(dutch.id);
    expect(spain.team).not.toBe(dutch.team);
  });
  it('no finds are born while the captain lies in port, some are at sea', () => {
    const w = battle('navy');
    const port = PORTS.find((p) => p.name === 'Santo Domingo')!;
    const run = (x: number, y: number): number => {
      w.happenings = [];
      Object.assign(w.ships[0]!, { x, y });
      let born = 0;
      for (let i = 0; i < 3600; i++) {
        w.tick = i * 30;
        w.events = [];
        stepHappenings(w);
        born += w.events.filter((e) => e.type === 'happeningBorn').length;
      }
      return born;
    };
    expect(run(port.x, port.y)).toBe(0);
    w.ships[0]!.headingRad = 0;
    expect(run(-3500, 2400)).toBeGreaterThan(2);
  });
});
