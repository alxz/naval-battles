import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { commandProblem } from '../net/protocol';
import { newEconomy, purseAt } from './economy';
import { PORTS } from './port';
import { SLOT_SECONDS } from './contracts';
import { mapsOf } from './treasure';
import { DAYLIGHT } from './daylight';
import { SELLERS, TAVERN, buyRumour, dropRumour, priceNow, rumoursOf, STRANGER, strangerOffer, tableOffers, tableSellers, stepTavern, tavernNight, tavernOffers } from './tavern';
import { createWorld } from './world';
import type { ShipState, Village, World } from './types';

const HOME = 0;
function world(): World {
  const w = createWorld(5150, 1);
  w.economy = newEconomy(PORTS.length);
  return w;
}
function captain(w: World, gold = 1000): ShipState {
  const s = w.ships[0]!;
  s.x = PORTS[HOME]!.x;
  s.y = PORTS[HOME]!.y;
  s.sunk = false;
  s.nation = 'england';
  s.gold = gold;
  delete s.offender;
  return s;
}
const village = (id: number, treasury: number, owner = 'spain'): Village => ({ id, name: `Village ${id}`, x: 0, y: 0, pierX: 500, pierY: 600, owner, flagUp: true, men: 12, room: 40, treasury });
/** A day on which seller 0 or 1 offers a rumour of this kind. */
function dayOf(w: World, me: ShipState, kind: string): number {
  for (let d = 0; d < 40; d++) {
    w.tick = d * SLOT_SECONDS * 30;
    const o = tavernOffers(w, HOME, me).find((q) => q.kind === kind);
    if (o) return o.seller;
  }
  throw new Error(`no ${kind} offered`);
}

/** A world where all four kinds of news are to be had, so that there is something left for the passing guest. */
function rich(): { w: World; me: ShipState } {
  const w = createWorld(5150, 8);
  w.economy = newEconomy(PORTS.length);
  w.villages = [village(1, 300)];
  const me = captain(w);
  const [, a, b] = w.ships;
  Object.assign(a!, { shipClass: 'fluyt', nation: 'spain', team: 1, consign: { from: 1, to: 2, good: 'sugar' }, x: 3000, y: 3000 });
  Object.assign(b!, { nation: 'pirates', team: 1, bounty: 180 });
  return { w, me };
}

describe('TAV-1: the rumours of the tavern', () => {
  it('two sellers, two different kinds, priced from the data', () => {
    const w = world();
    w.villages = [village(1, 200)];
    const offers = tavernOffers(w, HOME, captain(w));
    expect(offers).toHaveLength(SELLERS);
    expect(offers[0]!.kind).not.toBe(offers[1]!.kind);
    for (const o of offers) expect(o.price).toBe(o.kind ? TAVERN.price[o.kind] : 0);
  });

  it('a village chest: the gold leaves your purse for the port, the pier is the place', () => {
    const w = world();
    w.villages = [village(1, 90), village(2, 300)];
    const me = captain(w);
    const seller = dayOf(w, me, 'village');
    const before = purseAt(w, HOME)!.treasury;
    expect(buyRumour(w, me, seller)).toBeNull();
    const r = rumoursOf(w, me.id)[0]!;
    expect(r).toMatchObject({ kind: 'village', villageId: 2, x: 500, y: 600, gold: 300, men: 12, place: 'Village 2' });
    expect(me.gold).toBe(1000 - TAVERN.price.village);
    expect(purseAt(w, HOME)!.treasury).toBe(before + TAVERN.price.village);
    expect(w.events.at(-1)).toMatchObject({ type: 'rumourBought', kind: 'village' });
    expect(tavernOffers(w, HOME, me)[seller]!.heard).toBe(true); // one a day from one man
    expect(buyRumour(w, me, seller)).toBe('nothing');
    expect(tavernOffers(w, HOME, me)[1 - seller]!.kind).not.toBe('village'); // the other man does not sell the same news
  });

  it('a treasure rumour puts a map on your chart and lives as long as the map', () => {
    const w = world();
    const me = captain(w);
    const seller = dayOf(w, me, 'treasure');
    expect(buyRumour(w, me, seller)).toBeNull();
    const r = rumoursOf(w, me.id)[0]!;
    expect(mapsOf(w, me.id).map((m) => m.id)).toContain(r.mapId);
    w.tick = r.expireTick + 30 - (r.expireTick % 30);
    stepTavern(w);
    expect(rumoursOf(w, me.id)).toHaveLength(1);
    w.treasure!.maps = [];
    stepTavern(w);
    expect(rumoursOf(w, me.id)).toHaveLength(0);
  });

  it('refuses: away from a port, too poor, three held, wanted by the fort', () => {
    const w = world();
    w.villages = [village(1, 200)];
    const me = captain(w, 10);
    const seller = dayOf(w, me, 'village');
    expect(buyRumour(w, me, seller)).toBe('gold');
    me.gold = 1000;
    me.x += 100000;
    expect(buyRumour(w, me, seller)).toBe('port');
    captain(w);
    me.offender = { port: HOME, forgiveLeft: 60 };
    expect(buyRumour(w, me, seller)).toBe('offender');
    captain(w);
    const held = { shipId: me.id, kind: 'village' as const, port: HOME, seller: 0, price: 1, x: 0, y: 0, boughtTick: 0, expireTick: 1e9, villageId: 99, owner: 'spain' };
    w.tavern = { rumours: [1, 2, 3].map((id) => ({ ...held, id })), bought: [], seq: 3 };
    expect(buyRumour(w, me, seller)).toBe('full');
    expect(me.gold).toBe(1000);
  });

  it('a village rumour goes stale in time and is over when the chest is gone', () => {
    const w = world();
    w.villages = [village(1, 200)];
    const me = captain(w);
    expect(buyRumour(w, me, dayOf(w, me, 'village'))).toBeNull();
    const r = rumoursOf(w, me.id)[0]!;
    w.villages[0]!.treasury = 0;
    w.tick = 30;
    stepTavern(w);
    expect(rumoursOf(w, me.id)).toHaveLength(0);
    expect(w.events.at(-1)).toMatchObject({ type: 'rumourOver', why: 'done' });
    w.villages[0]!.treasury = 200;
    w.tavern!.rumours = [{ ...r }];
    w.tick = r.expireTick - (r.expireTick % 30) + 30;
    stepTavern(w);
    expect(w.events.at(-1)).toMatchObject({ type: 'rumourOver', why: 'stale' });
  });

  it('TAV-4: a rumour you give up leaves your tasks and its man sells it again; no gold back', () => {
    const w = world();
    w.villages = [village(1, 200)];
    const me = captain(w);
    const seller = dayOf(w, me, 'village');
    expect(buyRumour(w, me, seller)).toBeNull();
    const id = rumoursOf(w, me.id)[0]!.id;
    const paid = me.gold;
    expect(dropRumour(w, me.id + 1, id)).toBe(false);
    applyCommand(w, { type: 'dropRumour', shipId: me.id, rumourId: id });
    expect(rumoursOf(w, me.id)).toHaveLength(0);
    expect(me.gold).toBe(paid);
    expect(w.events.at(-1)).toMatchObject({ type: 'rumourOver', why: 'dropped' });
    expect(tavernOffers(w, HOME, me)[seller]).toMatchObject({ kind: 'village', heard: false });
    expect(dropRumour(w, me.id, id)).toBe(false);
    expect(commandProblem({ type: 'dropRumour', shipId: me.id, rumourId: id }, me.id)).toBeNull();
  });

  it('TAV-4: a chart to buried gold given up goes back with the rumour', () => {
    const w = world();
    const me = captain(w);
    expect(buyRumour(w, me, dayOf(w, me, 'treasure'))).toBeNull();
    expect(mapsOf(w, me.id)).toHaveLength(1);
    expect(dropRumour(w, me.id, rumoursOf(w, me.id)[0]!.id)).toBe(true);
    expect(mapsOf(w, me.id)).toHaveLength(0);
  });

  it('a merchant and an outlaw: where they are now; no bounty talk to a pirate', () => {
    const w = createWorld(5150, 8);
    w.economy = newEconomy(PORTS.length);
    const me = captain(w);
    const [, a, b] = w.ships;
    a!.shipClass = 'fluyt';
    a!.nation = 'spain';
    a!.team = 1;
    a!.consign = { from: 1, to: 2, good: 'sugar' };
    a!.x = 3000;
    a!.y = 3000;
    b!.nation = 'pirates';
    b!.team = 1;
    b!.bounty = 180;
    expect(buyRumour(w, me, dayOf(w, me, 'merchant'))).toBeNull();
    expect(rumoursOf(w, me.id)[0]).toMatchObject({ kind: 'merchant', targetId: a!.id, good: 'sugar', fromPort: 1, toPort: 2, x: 3000, y: 3000 });
    w.tavern = undefined;
    expect(buyRumour(w, me, dayOf(w, me, 'outlaw'))).toBeNull();
    expect(rumoursOf(w, me.id)[0]).toMatchObject({ kind: 'outlaw', targetId: b!.id, gold: 180 });
    w.tavern = undefined;
    me.nation = 'pirates';
    for (let d = 0; d < 40; d++) {
      w.tick = d * SLOT_SECONDS * 30;
      expect(tavernOffers(w, HOME, me).some((o) => o.kind === 'outlaw')).toBe(false);
    }
  });

  it('the command goes through the world and through a LAN client', () => {
    const w = world();
    w.villages = [village(1, 200)];
    const me = captain(w);
    applyCommand(w, { type: 'buyRumour', shipId: me.id, seller: dayOf(w, me, 'village') });
    expect(rumoursOf(w, me.id)).toHaveLength(1);
    expect(commandProblem({ type: 'buyRumour', shipId: me.id, seller: 0 }, me.id)).toBeNull();
  });
  it('TAV-2: by night the news is 10 to 17 percent cheaper, in round numbers', () => {
    for (const kind of ['treasure', 'merchant', 'village', 'outlaw'] as const) {
      const share = TAVERN.nightPrice[kind] / TAVERN.price[kind];
      expect(share).toBeGreaterThanOrEqual(0.82);
      expect(share).toBeLessThanOrEqual(0.9);
      expect(TAVERN.nightPrice[kind] % 5).toBe(0);
    }
    const w = world();
    expect(tavernNight(w)).toBe(false);
    expect(priceNow(w, 'village')).toBe(TAVERN.price.village);
    w.daylight = { startS: DAYLIGHT.dayLengthS * 0.85 };
    expect(tavernNight(w)).toBe(true);
    expect(priceNow(w, 'village')).toBe(TAVERN.nightPrice.village);
    const me = captain(w);
    for (const o of tavernOffers(w, HOME, me, PORTS)) expect(o.price).toBe(o.kind ? TAVERN.nightPrice[o.kind] : 0);
  });
  it('TAV-3: each table has one source: the two sellers and a passing guest, the same all day', () => {
    const w = world();
    const seats = tableSellers(w, HOME);
    expect([...seats].sort()).toEqual([0, 1, 2]);
    const me = captain(w);
    for (const turn of [0, 1, 7]) expect(tableOffers(w, HOME, me, turn, PORTS).map((o) => o.seller)).toEqual(seats);
  });
  it('TAV-3: the passing guest changes his story and now and then has none, never one that the sellers have', () => {
    const { w, me } = rich();
    const sellers = tavernOffers(w, HOME, me, PORTS).map((o) => o.kind);
    const kinds = Array.from({ length: 30 }, (_, turn) => strangerOffer(w, HOME, me, turn, PORTS).kind);
    expect(kinds).toContain(null);
    expect(kinds.some((k) => k !== null)).toBe(true);
    for (const k of kinds) if (k) expect(sellers).not.toContain(k);
  });
  it('TAV-3: paying the passing guest gives a rumour once a day', () => {
    const { w, me } = rich();
    const turn = Array.from({ length: 40 }, (_, i) => i).find((i) => strangerOffer(w, HOME, me, i, PORTS).kind !== null)!;
    const price = strangerOffer(w, HOME, me, turn, PORTS).price;
    const gold = me.gold!;
    expect(buyRumour(w, me, STRANGER, PORTS, turn)).toBeNull();
    expect(me.gold).toBe(gold - price);
    expect(rumoursOf(w, me.id)[0]?.seller).toBe(STRANGER);
    expect(strangerOffer(w, HOME, me, turn + 1, PORTS)).toMatchObject({ heard: true, kind: null });
    expect(buyRumour(w, me, STRANGER, PORTS, turn + 1)).toBe('nothing');
  });
});
