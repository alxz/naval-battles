// LAN-1 (the wish of 23 Dec): the town in a LAN game. Everybody who paid for a rumour may follow it, several captains may take the same job;
// the first one to do it has it, for the others it is over.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { applyCommand } from '../sim/commands';
import { SLOT_SECONDS, TREASURY_COVER, acceptContract, contractOf, offersAt, rivalsFor, stepContracts } from '../sim/contracts';
import { newEconomy, purseAt } from '../sim/economy';
import { PORTS } from '../sim/port';
import { applyPrizeChoice } from '../sim/prize';
import { TAVERN, buyRumour, rumoursOf, stepTavern, tavernOffers } from '../sim/tavern';
import { createWorld } from '../sim/world';
import { portCardView } from '../view/portCard';
import type { ContractKind, ShipState, Village, World } from '../sim/types';
import { slimWorld, unpaidOffers } from './lanBattle';

const HOME = PORTS.findIndex((p) => p.owner === 'spain');

/** Anna (ship 1) and Ben (ship 2), both of the Spanish navy, lie in the same port; ship 3 is a pirate, 4 a laden merchant of France. */
function town(): { w: World; anna: ShipState; ben: ShipState; pirate: ShipState; trader: ShipState } {
  const w = createWorld(5150, 5);
  w.captainSide = 'navy';
  w.net = true;
  w.economy = newEconomy(PORTS.length);
  for (const m of w.economy.ports) m.treasury = 5000;
  const [anna, ben, pirate, trader] = [w.ships[0]!, w.ships[1]!, w.ships[2]!, w.ships[3]!];
  for (const s of [anna, ben]) Object.assign(s, { x: PORTS[HOME]!.x, y: PORTS[HOME]!.y, speed: 0, nation: 'spain', team: 0, gold: 1000 });
  Object.assign(pirate, { nation: 'pirates', team: 5, bounty: 300, x: 0, y: 3000 });
  Object.assign(trader, { nation: 'france', team: 3, shipClass: 'fluyt', x: 200, y: 3000, consign: { from: 3, to: 4, good: 'sugar' } });
  for (const s of w.ships.slice(4)) Object.assign(s, { nation: 'spain', team: 0, x: 9000, y: 0 });
  applyCommand(w, { type: 'addCaptain', shipId: anna.id, name: 'ANNA', manualBoarding: true });
  applyCommand(w, { type: 'addCaptain', shipId: ben.id, name: 'BEN', manualBoarding: true });
  const village = (id: number, treasury: number): Village => ({ id, name: `Village ${id}`, x: 0, y: 0, pierX: 500, pierY: 600, owner: 'france', flagUp: true, men: 12, room: 40, treasury });
  w.villages = [village(901, 700), village(902, 600)];
  return { w, anna, ben, pirate, trader };
}

/** Moves the clock to a day on which this port offers a job of this kind; its number on the board. */
function dayWithJob(w: World, kind: ContractKind): number {
  for (let d = 0; d < 200; d++) {
    w.tick = d * SLOT_SECONDS * 30;
    const o = offersAt(w, HOME).find((q) => q.kind === kind);
    if (o) return o.index;
  }
  throw new Error(`no ${kind}`);
}
function dayWithRumour(w: World, me: ShipState, kind: string): number {
  for (let d = 0; d < 200; d++) {
    w.tick = d * SLOT_SECONDS * 30;
    const o = tavernOffers(w, HOME, me).find((q) => q.kind === kind);
    if (o) return o.seller;
  }
  throw new Error(`no ${kind}`);
}
const ofType = <T extends World['events'][number]['type']>(w: World, type: T): Extract<World['events'][number], { type: T }>[] => w.events.filter((e) => e.type === type) as Extract<World['events'][number], { type: T }>[];

describe('the job board on a LAN', () => {
  it('a captain who may not see the purse sees the same offers as the host, and an offer the port cannot pay stays away', () => {
    const { w } = town();
    let seen = 0;
    for (let d = 0; d < 30; d++) {
      w.tick = d * SLOT_SECONDS * 30;
      for (const treasury of [5000, 250, 0]) {
        for (const m of w.economy!.ports) m.treasury = treasury;
        const wire = JSON.parse(JSON.stringify(slimWorld(w, false))) as World;
        expect(wire.economy?.hidden).toBe(true);
        for (let p = 0; p < PORTS.length; p++) {
          expect(offersAt(wire, p, PORTS, 3)).toEqual(offersAt(w, p, PORTS, 3));
          seen += offersAt(wire, p).length;
        }
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(unpaidOffers(w).some((k) => k.length > 0)).toBe(true);
  });

  it('two captains take the same job: the port holds the pay back once, the first to land is paid, the job is over for the other', () => {
    const { w, anna, ben } = town();
    const index = dayWithJob(w, 'valuables');
    const offer = offersAt(w, HOME).find((o) => o.index === index)!;
    const purse = purseAt(w, HOME)!;
    purse.treasury = Math.ceil(offer.pay * TREASURY_COVER); // enough for one, not for two
    expect(acceptContract(w, anna, index)).toBeNull();
    const held = purse.treasury;
    expect(acceptContract(w, ben, index)).toBeNull();
    expect(purse.treasury).toBe(held);
    expect(rivalsFor(w, HOME, offer, anna.id)).toEqual([ben.id]);

    w.events = [];
    const to = PORTS[contractOf(w, ben.id)!.toPort]!;
    Object.assign(ben, { x: to.x, y: to.y });
    stepContracts(w);
    expect(ofType(w, 'contractDone')).toMatchObject([{ shipId: ben.id, gold: offer.pay }]);
    expect(ofType(w, 'contractFailed')).toMatchObject([{ shipId: anna.id, reason: 'taken', byShipId: ben.id }]);
    expect(w.contracts).toEqual([]);
    expect(ben.gold).toBe(1000 + offer.pay);
    expect(anna.gold).toBe(1000);
    expect(purse.treasury).toBe(held); // paid out once
    expect(offersAt(w, HOME).some((o) => o.kind === 'valuables' && o.toPort === offer.toPort)).toBe(false);
  });

  it('one of two gives up: the pay stays held back for the other; both give up: the port has its gold again', () => {
    const { w, anna, ben } = town();
    const index = dayWithJob(w, 'valuables');
    const purse = purseAt(w, HOME)!;
    const before = purse.treasury;
    acceptContract(w, anna, index);
    acceptContract(w, ben, index);
    const held = purse.treasury;
    expect(held).toBeLessThan(before);
    applyCommand(w, { type: 'abandonContract', shipId: anna.id });
    expect(purse.treasury).toBe(held);
    applyCommand(w, { type: 'abandonContract', shipId: ben.id });
    expect(purse.treasury).toBe(before);
  });

  it('a hunt goes to the captain who beat her himself, also when he moves to her (TAKE)', () => {
    for (const choice of ['sink', 'prize', 'take'] as const) {
      const { w, anna, ben, pirate } = town();
      const index = dayWithJob(w, 'hunt');
      acceptContract(w, anna, index);
      acceptContract(w, ben, index);
      expect(contractOf(w, ben.id)?.targetId).toBe(pirate.id);
      w.events = [];
      applyPrizeChoice(w, ben, pirate, choice);
      stepContracts(w);
      expect(ofType(w, 'contractDone'), choice).toMatchObject([{ shipId: ben.id }]);
      expect(ofType(w, 'contractFailed'), choice).toMatchObject([{ shipId: anna.id, reason: 'taken' }]);
    }
  });

  it('the port card names the rivals', () => {
    const { w, anna, ben } = town();
    const index = dayWithJob(w, 'valuables');
    acceptContract(w, ben, index);
    const text = (): string => JSON.stringify(portCardView({ world: w, index: HOME, ports: PORTS, viewer: anna } as never).tabs.find((t) => t.id === 'board')?.rows);
    expect(text()).toContain('RACE: BEN');
    acceptContract(w, anna, index);
    expect(text()).toContain('In the race');
  });
});

describe('the tavern on a LAN', () => {
  it('the same man tells the same story to every captain who pays, that day', () => {
    for (const kind of ['outlaw', 'merchant', 'village', 'treasure']) {
      const { w, anna, ben } = town();
      const seller = dayWithRumour(w, anna, kind);
      expect(buyRumour(w, anna, seller)).toBeNull();
      w.tick += 600;
      expect(buyRumour(w, ben, seller)).toBeNull();
      const [a, b] = [rumoursOf(w, anna.id)[0]!, rumoursOf(w, ben.id)[0]!];
      expect(b, kind).toMatchObject({ kind, x: a.x, y: a.y, ...(a.targetId !== undefined ? { targetId: a.targetId } : {}), ...(a.villageId !== undefined ? { villageId: a.villageId } : {}), ...(a.spot !== undefined ? { spot: a.spot } : {}) });
      expect(anna.gold).toBeLessThan(1000);
      expect(ben.gold).toBeLessThan(1000);
    }
  });

  it('the first one to beat the outlaw has him; the other captain hears who was faster', () => {
    const { w, anna, ben, pirate } = town();
    const seller = dayWithRumour(w, anna, 'outlaw');
    buyRumour(w, anna, seller);
    buyRumour(w, ben, seller);
    w.tick += 7; // between two looks of the tavern (once a second)
    pirate.sunk = true;
    w.events = [{ type: 'sunk', shipId: pirate.id, byShipId: ben.id, x: 0, y: 0 }];
    stepTavern(w);
    w.events = [];
    w.tick += 23;
    stepTavern(w);
    expect(ofType(w, 'rumourOver')).toMatchObject([{ shipId: anna.id, why: 'taken', byShipId: ben.id }, { shipId: ben.id, why: 'done' }]);
    expect(w.tavern!.rumours).toEqual([]);
  });

  it('a chest dug up by one captain: the chart of the other is worth nothing, and he is told', () => {
    const { w, anna, ben } = town();
    const seller = dayWithRumour(w, anna, 'treasure');
    buyRumour(w, anna, seller);
    buyRumour(w, ben, seller);
    const spot = rumoursOf(w, ben.id)[0]!.spot!;
    w.treasure!.maps = []; // what the dig does (sim/treasure.ts)
    w.treasure!.dug.push(spot);
    w.events = [{ type: 'treasureDug', shipId: anna.id, spot, name: 'X', gold: 500, empty: false, clue: false, ambushId: 0 }];
    stepTavern(w);
    expect(ofType(w, 'rumourOver')).toMatchObject([{ shipId: ben.id, why: 'taken', byShipId: anna.id }]);
  });

  it('a story that is over is not sold again: the next buyer hears another one', () => {
    const { w, anna, ben, pirate } = town();
    const seller = dayWithRumour(w, anna, 'village');
    buyRumour(w, anna, seller);
    const first = rumoursOf(w, anna.id)[0]!.villageId!;
    w.villages!.find((v) => v.id === first)!.treasury = 0;
    expect(buyRumour(w, ben, seller)).toBeNull();
    const r = rumoursOf(w, ben.id)[0]!;
    expect(r.villageId).not.toBe(first);
    expect(TAVERN.maxHeld).toBeGreaterThan(0);
    expect(pirate.sunk).toBe(false);
  });
});
