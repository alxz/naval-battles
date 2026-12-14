// VIL-8: toll posts on the passages, the orders to take them, and the small fixes that came with them.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { CONVOY } from './convoy';
import { PRIZE } from './data';
import { ECONOMY, newEconomy } from './economy';
import { PORTS } from './port';
import { stepPostOrders, onPostOrder } from './villageBots';
import { stepTolls, tollAsked, tollPort, underGuns } from './toll';
import { villageGunSpots, villageTarget, seawardRad } from './villageGuns';
import { VILLAGES, makeVillages, sideKey, stepVillages } from './villages';
import type { ShipState, Village, World } from './types';

/** An arena world with one armed Spanish village (the first) and one French merchant in front of its guns. */
function scene(treasury = 500): { w: World; v: Village; t: ShipState } {
  const w = createArenaWorld(5150, 12);
  const v = w.villages![0]!;
  Object.assign(v, { owner: 'spain', flagUp: true, men: 30 });
  w.villages = [v];
  w.economy = newEconomy(PORTS.length);
  w.economy.ports[0]!.treasury = treasury;
  const t = w.ships.find((s) => s.shipClass === 'fluyt' || s.shipClass === 'caravel')!;
  const spot = villageGunSpots(v)[0]!;
  const out = seawardRad(v);
  Object.assign(t, { x: spot.x + Math.cos(out) * 120, y: spot.y + Math.sin(out) * 120, nation: 'france', consign: { from: 0, to: 1, good: 'sugar' } });
  w.tick = 30;
  return { w, v, t };
}

describe('VIL-8: village tolls', () => {
  it('a foreign merchant under the guns pays once: her loading port pays, the holder gets it', () => {
    const { w, v, t } = scene();
    expect(underGuns(w, v, t)).toBe(true);
    stepTolls(w);
    stepTolls(w);
    const gold = VILLAGES.toll.gold;
    expect(t.tollPaid).toEqual([v.id]);
    expect(w.economy!.ports[0]!.tollsPaid).toBe(gold);
    const at = tollPort(v);
    if (at >= 0) expect(w.economy!.ports[at]!.tolls).toBe(gold);
    else expect(v.treasury).toBe(gold);
    expect(w.events.filter((e) => e.type === 'toll')).toHaveLength(1);
  });

  it('the holder\'s own flag passes free', () => {
    const { w, v, t } = scene();
    t.nation = 'spain';
    expect(tollAsked(w, v, t)).toBe(false);
  });

  it('a port with no gold cannot pay: the guns take her for a target', () => {
    const { w, v, t } = scene(VILLAGES.toll.gold - 1);
    w.ships = [t];
    stepTolls(w);
    expect(t.tollOwed).toEqual([v.id]);
    expect(w.economy!.ports[0]!.treasury).toBe(VILLAGES.toll.gold - 1);
    expect(villageTarget(w, v)?.id).toBe(t.id);
  });

  it('who paid is left alone by the guns', () => {
    const { w, v, t } = scene();
    w.ships = [t];
    stepTolls(w);
    expect(villageTarget(w, v)).toBeNull();
  });
});

describe('VIL-8: orders to take the passage villages', () => {
  it('a side sends its nearest free warship; one order at a time', () => {
    const w = createArenaWorld(5150, 30);
    const post = w.villages!.find((x) => VILLAGES.toll.posts.includes(x.name))!;
    Object.assign(post, { owner: 'locals', flagUp: false, men: 4 });
    w.villages = [post];
    const s = w.ships.find((x) => x.shipClass === 'frigate')!;
    Object.assign(s, { x: post.pierX + 800, y: post.pierY, nation: 'france' });
    w.ships = [s];
    w.bots = w.bots.filter((b) => b.shipId === s.id);
    delete w.bots[0]!.escortOf;
    w.tick = 300;
    stepPostOrders(w);
    expect(onPostOrder(w.bots[0]!)).toBe(true);
    expect(w.postOrders![sideKey(w, s)]!.villageId).toBe(post.id);
    w.tick = 600;
    stepPostOrders(w);
    expect(w.events.filter((e) => e.type === 'postOrder')).toHaveLength(1);
  });

  it('a village taken in a storm grows its garrison, a bot\'s too', () => {
    const w = createArenaWorld(5150, 6);
    const v = w.villages![0]!;
    Object.assign(v, { owner: 'france', men: 10, held: true, growSeconds: VILLAGES.growSeconds - 1 });
    w.tick = 30;
    stepVillages(w);
    expect(v.men).toBe(11);
  });

  it('the arena has its villages', () => {
    expect(createArenaWorld(5150, 6).villages).toHaveLength(makeVillages(5150).length);
  });
});

describe('VIL-8: the three small fixes', () => {
  it('numbers: plunder 5 gold a ton, a prize has 20 minutes, a coming escort is waited for', () => {
    expect(ECONOMY.plunderPrice).toBe(5);
    expect(PRIZE.seconds).toBe(1200);
    expect(CONVOY.waitEscortS).toBeGreaterThan(CONVOY.waitS);
  });
});
