import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { CONVOY } from './convoy';
import { STEP_SECONDS } from './step';
import { noteFights, noteJoins, openVoyage, statOf, stepVoyagePay } from './convoyReward';

describe('UI 5: a caravan brought home is paid', () => {
  function setup() {
    const w = createArenaWorld(5, 8);
    const [leader, follower, escort] = [w.ships[1]!, w.ships[2]!, w.ships[3]!];
    const port = { x: 1000, y: 1000, name: 'Testport' };
    for (const s of [leader, follower, escort]) { s.x = port.x + 50; s.y = port.y; s.gold = 0; }
    return { w, leader, follower, escort, port };
  }

  it('pays everyone in port in the window, escorts that fought double, once', () => {
    const { w, leader, follower, escort, port } = setup();
    const eb = w.bots.find((b) => b.shipId === escort.id)!;
    eb.escortOf = leader.id;
    statOf(w, escort.id).fought = true;
    openVoyage(w, port, leader, [follower], [escort]);
    stepVoyagePay(w);
    const base = CONVOY.rewardEscortGold + CONVOY.rewardPerTraderGold * 2;
    expect(leader.gold).toBe(CONVOY.rewardTraderGold);
    expect(follower.gold).toBe(CONVOY.rewardTraderGold);
    expect(escort.gold).toBe(Math.round(base * CONVOY.rewardFoughtMult));
    expect(statOf(w, escort.id).done).toBe(1);
    expect(statOf(w, escort.id).defended).toBe(1);
    expect(statOf(w, leader.id).defended).toBe(0);
    expect(w.events.filter((e) => e.type === 'convoyReward').length).toBe(3);
    expect(w.convoyDue).toBeUndefined();
    stepVoyagePay(w);
    expect(leader.gold).toBe(CONVOY.rewardTraderGold);
  });

  it('a member that comes late (after the window) or is far away gets nothing', () => {
    const { w, leader, follower, escort, port } = setup();
    follower.x = port.x + 3000;
    openVoyage(w, port, leader, [follower], [escort]);
    stepVoyagePay(w);
    expect(follower.gold).toBe(0);
    w.tick += Math.round(CONVOY.arriveWindowS / STEP_SECONDS) + 1;
    follower.x = port.x;
    stepVoyagePay(w);
    expect(follower.gold).toBe(0);
    expect(w.convoyDue).toBeUndefined();
  });

  it('a member that arrives a little after the leader is still paid', () => {
    const { w, leader, follower, port } = setup();
    follower.x = port.x + 3000;
    openVoyage(w, port, leader, [follower], []);
    stepVoyagePay(w);
    w.tick += 30 * 20;
    follower.x = port.x + 100;
    stepVoyagePay(w);
    expect(follower.gold).toBe(CONVOY.rewardTraderGold);
  });

  it('counts the caravans joined once per number, and an escort that hits an enemy as fighting', () => {
    const { w, leader, escort } = setup();
    const lb = w.bots.find((b) => b.shipId === leader.id)!;
    lb.caravanNo = 3;
    noteJoins(w);
    noteJoins(w);
    expect(statOf(w, leader.id).joined).toBe(1);
    lb.caravanNo = 4;
    noteJoins(w);
    expect(statOf(w, leader.id).joined).toBe(2);
    const eb = w.bots.find((b) => b.shipId === escort.id)!;
    eb.escortOf = leader.id;
    escort.team = 7;
    const foe = w.ships[0]!;
    foe.team = 9;
    w.events.push({ type: 'hit', shipId: foe.id, byShipId: escort.id } as never);
    noteFights(w);
    expect(statOf(w, escort.id).fought).toBe(true);
  });
});
