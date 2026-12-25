import { describe, expect, it } from 'vitest';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { newBot } from './bot';
import { stepPerception } from './perception';
import { SHIP_CLASSES } from './data';
import { stepVillageAlarm, raidStep, raidTarget, raidable } from './villageBots';
import { ASSAULT } from './assault';
import { VILLAGES, landingOf, menToLand, minAboard } from './villages';
import { createWorld } from './world';
import type { World } from './types';

/** A world with you (ship 1, France, team 0) far away and the bot (ship 2) a Spanish brigantine at the pier of village 1. */
function raidWorld(owner: string, men: number): World {
  const w = createWorld(7, 1);
  addCaptain(w, 1, 'TEST', false);
  const me = w.ships[0]!;
  me.nation = 'france';
  me.team = 0;
  me.x = -9000;
  me.y = 3000;
  const bot = w.ships[1]!;
  bot.nation = 'spain';
  bot.team = 1;
  bot.shipClass = 'brigantine';
  bot.crew = SHIP_CLASSES['brigantine']!.crew;
  const v = w.villages![0]!;
  v.owner = owner;
  v.men = men;
  v.flagUp = owner !== 'locals' && owner !== 'pirates';
  v.gunDownUntil = [1e9, 1e9, 1e9]; // VIL-7: the raid itself; live guns are tested in villageGuns.test.ts
  bot.x = v.pierX + 30;
  bot.y = v.pierY;
  bot.speed = 0;
  bot.sailLevel = 0;
  w.bots = [newBot(2, 1, { rngState: 5 })];
  w.bots[0]!.villageId = v.id;
  w.bots[0]!.raidTick = 0;
  return w;
}

describe('VIL-3: bots raid villages', () => {
  it('raidable: not its own, not an ally nation, not a pirate village for a pirate', () => {
    const w = raidWorld('locals', 5);
    const bot = w.ships[1]!;
    const v = w.villages![0]!;
    expect(raidable(w, bot, v)).toBe(true); // locals
    v.owner = 'spain';
    expect(raidable(w, bot, v)).toBe(false);
    v.owner = 'france';
    expect(raidable(w, bot, v)).toBe(true);
    bot.nation = 'pirates';
    v.owner = 'pirates';
    expect(raidable(w, bot, v)).toBe(false);
    v.owner = 'france';
    expect(raidable(w, bot, v)).toBe(true);
  });

  it('a bot with men to spare, lying at the pier, lands, waits, then storms a village of locals and holds it for its flag', () => {
    const w = raidWorld('locals', 4);
    const bot = w.ships[1]!;
    const b = w.bots[0]!;
    const cmds = raidStep(w, b, bot)!;
    expect(cmds).toEqual([{ type: 'villageLand', shipId: 2, villageId: 1 }]);
    for (const c of cmds) applyCommand(w, c);
    expect(landingOf(w, 2)).toBeDefined();
    // Before botDecideSeconds: only holds still.
    expect(raidStep(w, b, bot)).toEqual([]);
    w.tick += Math.round(VILLAGES.botDecideSeconds * 30) + 1;
    const decide = raidStep(w, b, bot)!;
    expect(decide[0]!.type).toBe('villageAttack'); // VB-1a: the battle for three roads
    const sent = (decide[0] as { men: number[] }).men.reduce((n, x) => n + x, 0);
    expect(sent).toBeLessThan(menToLand(bot)); // only as many as the wish takes
    expect(sent).toBeGreaterThan(0);
    expect(b.stormed).toBe(true); // VIL-4: the raid goes on until the landing ends
    for (const c of decide) applyCommand(w, c);
    for (let i = 0; i < 8 && landingOf(w, 2)?.assault; i++) {
      w.tick += Math.round(VILLAGES.botDecideSeconds * 30) + 1;
      for (const c of raidStep(w, b, bot)!) applyCommand(w, c);
    }
    expect(w.villages![0]!.owner).toBe('spain'); // the odds are very good
    expect(w.villages![0]!.flagUp).toBe(true);
    expect(raidStep(w, b, bot)).toEqual([{ type: 'villageLeave', shipId: 2 }]); // taken: it leaves, the raid is over
    expect(b.villageId).toBeUndefined();
    expect(b.stormed).toBeUndefined();
  });

  it('VB-1a: between rounds the bot goes on while it has men enough (it answers the cry), else calls the boats back', () => {
    const w = raidWorld('france', 40);
    const bot = w.ships[1]!;
    bot.crew = SHIP_CLASSES['brigantine']!.crew;
    const b = w.bots[0]!;
    for (const c of raidStep(w, b, bot)!) applyCommand(w, c);
    w.tick += Math.round(ASSAULT.alarmSeconds * 30) + 1; // VB-1d: your village: it gives you time to post the guard
    const l = landingOf(w, 2)!;
    l.estimate = 20;
    const first = raidStep(w, b, bot)!;
    expect(first[0]!.type).toBe('villageAttack');
    for (const c of first) applyCommand(w, c);
    expect(l.assault).toBeDefined();
    expect(raidStep(w, b, bot)).toEqual([]); // it takes a moment between rounds
    w.tick += Math.round(VILLAGES.botDecideSeconds * 30) + 1;
    l.estimate = 1;
    expect(raidStep(w, b, bot)![0]!.type).toBe('villageRound');
    l.estimate = 1000;
    expect(raidStep(w, b, bot)![0]!.type).toBe('villageWithdraw');
    expect(b.villageId).toBeUndefined();
  });

  it('with poor odds by its own guess the bot calls the boats back instead', () => {
    const w = raidWorld('spain', 5);
    w.villages![0]!.owner = 'france';
    w.villages![0]!.men = 40;
    const bot = w.ships[1]!;
    bot.crew = minAboard(bot) + 4; // only 4 men to land
    const b = w.bots[0]!;
    for (const c of raidStep(w, b, bot)!) applyCommand(w, c);
    w.tick += Math.round(ASSAULT.alarmSeconds * 30) + 1;
    expect(raidStep(w, b, bot)![0]!.type).toBe('villageWithdraw');
  });

  it('a raid on a village that became an ally\'s is dropped; a raid that takes too long is given up', () => {
    const w = raidWorld('locals', 4);
    const b = w.bots[0]!;
    w.villages![0]!.owner = 'spain';
    expect(raidStep(w, b, w.ships[1]!)).toBeNull();
    expect(b.villageId).toBeUndefined();
    const w2 = raidWorld('locals', 4);
    w2.tick = 30000;
    expect(raidStep(w2, w2.bots[0]!, w2.ships[1]!)).toBeNull();
    expect(w2.bots[0]!.villageId).toBeUndefined();
  });

  it('far from the pier the raiding bot just sails on (cruise steers it); a trader never raids', () => {
    const w = raidWorld('locals', 4);
    w.ships[1]!.x += 2000;
    expect(raidStep(w, w.bots[0]!, w.ships[1]!)).toBeNull();
    const t = raidWorld('locals', 4);
    t.ships[1]!.shipClass = 'fluyt';
    t.bots[0]!.villageId = undefined;
    for (let i = 0; i < 40; i++) expect(raidTarget(t, t.bots[0]!, t.ships[1]!)).toBeUndefined();
  });

  it('a warship picks a raid now and then (about botRaidShare of its picks) and only a village near enough', () => {
    const w = raidWorld('locals', 4);
    const b = w.bots[0]!;
    delete b.villageId;
    let n = 0;
    for (let i = 0; i < 200; i++) if (raidTarget(w, b, w.ships[1]!)) n++;
    expect(n).toBeGreaterThan(200 * VILLAGES.botRaidShare * 0.5);
    expect(n).toBeLessThan(200 * VILLAGES.botRaidShare * 1.6);
    w.ships[1]!.x -= 20000; // nothing within botRaidRangeM
    for (let i = 0; i < 50; i++) expect(raidTarget(w, b, w.ships[1]!)).toBeUndefined();
  });
});

describe('VIL-3: the alarm', () => {
  function alarmScene(): World {
    const w = raidWorld('france', 20);
    const v = w.villages![0]!;
    const defender = { ...w.ships[1]!, id: 3, nation: 'france', team: 0, x: v.pierX + 1500, y: v.pierY, hull: 9999 };
    w.ships.push(defender);
    w.bots.push(newBot(3, -1, { rngState: 9 }));
    delete w.bots[0]!.villageId;
    stepPerception(w, [], 1);
    for (const c of raidStep(w, { ...w.bots[0]!, villageId: v.id }, w.ships[1]!)!) applyCommand(w, c);
    w.tick = 150; // on the 5 s beat
    return w;
  }

  it('boats ashore at a village of France call the French warships near: they take the landing ship as their enemy, once the event', () => {
    const w = alarmScene();
    expect(landingOf(w, 2)).toBeDefined();
    w.events = [];
    stepVillageAlarm(w);
    expect(w.bots[1]!.enemyId).toBe(2);
    const c = w.sight!.find((s) => s.shipId === 3)!.contacts.find((q) => q.id === 2)!;
    expect(c).toBeDefined();
    expect(w.events.filter((e) => e.type === 'villageAlarm')).toEqual([{ type: 'villageAlarm', villageId: 1, byShipId: 2, called: 1 }]);
    w.tick = 300;
    w.events = [];
    stepVillageAlarm(w);
    expect(w.events.filter((e) => e.type === 'villageAlarm')).toEqual([]); // the call is renewed, the news only once
  });

  it('not off the beat, not for locals\' villages, not for a ship too far, not for a friend of the lander', () => {
    const w = alarmScene();
    w.tick = 151;
    stepVillageAlarm(w);
    expect(w.bots[1]!.enemyId).toBe(-1);
    w.tick = 150;
    w.ships[2]!.x += 5000; // beyond alarmRangeM
    stepVillageAlarm(w);
    expect(w.bots[1]!.enemyId).toBe(-1);
    const l = alarmScene();
    l.villages![0]!.owner = 'locals';
    stepVillageAlarm(l);
    expect(l.bots[1]!.enemyId).toBe(-1);
    const f = alarmScene();
    f.ships[2]!.nation = 'spain'; // a Spanish ship does not answer for a French village
    f.ships[2]!.team = 1;
    stepVillageAlarm(f);
    expect(f.bots[1]!.enemyId).toBe(-1);
  });
});
