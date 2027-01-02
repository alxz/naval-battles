// CR-4b: the captain's orders to his companion, the port that serves her, the men between the ships, the farewell.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { newBot, thinkBot } from './bot';
import { addCaptain } from './captains';
import { startCareer, stepCareer } from './career';
import { applyCommand } from './commands';
import { ISLANDS, SHIP_CLASSES } from './data';
import { launchFleet, stepFleet } from './fleet';
import { stepPerception } from './perception';
import { mateAtPort, PORTS, stepPortRepair } from './port';
import { prizeCrewFor, prizeValue } from './prize';
import { canRepair, repairStopper } from './repair';
import { newEconomy, stepEconomy } from './economy';
import { SQUAD, attackProblem, closeStationM, dangerFor, isMate, mateFights, mayRest, orderSquad, recallMate, sailsTogether } from './squad';
import { giveMen, menProblem, menRoom, partWith } from './squadCare';
import { Simulation } from './simulation';
import type { BotState, Command, Contract, Mate, ShipState, World } from './types';
import { createWorld, ENEMY_CLASS_WEIGHTS } from './world';

interface Sea {
  w: World;
  me: ShipState;
  her: ShipState;
  foe: ShipState; // Spanish, an enemy of his
  other: ShipState; // English, at peace
  bot: BotState;
  mate: () => Mate | undefined;
}
function sea(): Sea {
  const w = createWorld(5, 4);
  addCaptain(w, 1, 'YOU', true);
  const [me, her, foe, other] = w.ships as [ShipState, ShipState, ShipState, ShipState];
  Object.assign(me, { shipClass: 'brigantine', hull: 384, x: 5900, y: -3000, headingRad: 0, speed: 0 });
  startCareer(w, me);
  me.crew = 70;
  me.gold = 500;
  w.career!.xp = 130;
  Object.assign(her, { nation: 'netherlands', homeNation: 'france', team: 0, shipClass: 'sloop', hull: 264, crew: 30, gold: 0, x: 5800, y: -3000, speed: 0 });
  Object.assign(foe, { nation: 'spain', team: 2, shipClass: 'sloop', hull: 264, crew: 40, x: 6200, y: -3000, speed: 0 });
  Object.assign(other, { nation: 'england', team: 1, shipClass: 'sloop', hull: 264, crew: 40, x: 6000, y: -3200, speed: 0 });
  w.bots = [her, foe, other].map((s) => newBot(s.id, -1, w));
  w.career!.squad = [{ shipId: her.id, temper: 'hunter' }]; // CR-4b3: the way of CR-4a
  me.foes = ['spain'];
  her.foes = ['spain'];
  w.events = [];
  for (let i = 0; i < 12; i++) {
    w.tick++;
    stepPerception(w);
  }
  return { w, me, her, foe, other, bot: w.bots[0]!, mate: () => w.career!.squad?.[0] };
}
const run = (s: Sea, steps = 1): World['events'] => {
  const out: World['events'] = [];
  for (let i = 0; i < steps; i++) {
    s.w.tick++;
    s.w.events = [];
    stepCareer(s.w);
    out.push(...s.w.events);
  }
  return out;
};
const news = (events: World['events']): string[] => events.flatMap((e) => (e.type === 'squadNews' ? [e.what] : []));
/** What her captain does in the next steps. */
const thinks = (s: Sea): Command[] => {
  for (let i = 0; i < 12; i++) {
    s.w.tick++;
    const c = thinkBot(s.w, s.bot, ISLANDS);
    if (c.length > 0) return c;
  }
  return [];
};

describe('CR-4b: the three orders', () => {
  it('ATTACK: she goes for that ship, also one at peace with him, and for who fires on her; for nobody else', () => {
    const s = sea();
    applyCommand(s.w, { type: 'squadOrder', shipId: 1, order: 'attack', targetId: s.other.id });
    expect(s.mate()).toMatchObject({ order: 'attack', targetId: s.other.id });
    expect(s.bot.enemyId).toBe(s.other.id);
    expect(mateFights(s.w, s.her, s.bot, s.other, s.other)).toBe(true);
    expect(mateFights(s.w, s.her, s.bot, s.foe, s.foe)).toBe(false);
    s.bot.hitBy = { id: s.foe.id, left: 10 };
    expect(mateFights(s.w, s.her, s.bot, s.foe, s.foe)).toBe(true);
  });

  it('NAV-2: CLOSE comes back at the distance he chose last', () => {
    const s = sea();
    applyCommand(s.w, { type: 'squadOrder', shipId: 1, order: 'close', distM: 50 });
    applyCommand(s.w, { type: 'squadOrder', shipId: 1, order: 'own' });
    expect(s.mate()?.distM).toBeUndefined();
    applyCommand(s.w, { type: 'squadOrder', shipId: 1, order: 'close' });
    expect(s.mate()).toMatchObject({ order: 'close', distM: 50 });
    expect(s.w.career!.closeM).toBe(50);
  });

  it('ATTACK gives her a longer leash', () => {
    const s = sea();
    s.her.x = s.me.x - 1200;
    expect(recallMate(s.w, s.her, s.bot, s.foe)).toBe(true);
    orderSquad(s.w, s.me, 'attack', s.foe.id);
    expect(recallMate(s.w, s.her, s.bot, s.foe)).toBe(false);
    s.her.x = s.me.x - SQUAD.attackLeashM - 10;
    expect(recallMate(s.w, s.her, s.bot, s.foe)).toBe(true);
  });

  it('ATTACK is refused: nobody, one of ours, a man wanted alive, a beaten ship, one out of sight', () => {
    const s = sea();
    expect(attackProblem(s.w, s.me, undefined)).toBe('noTarget');
    expect(attackProblem(s.w, s.me, s.her.id)).toBe('ours');
    expect(attackProblem(s.w, s.me, s.foe.id)).toBeNull();
    s.w.contracts = [{ shipId: 1, kind: 'alive', targetId: s.foe.id } as unknown as Contract];
    expect(attackProblem(s.w, s.me, s.foe.id)).toBe('alive');
    applyCommand(s.w, { type: 'squadOrder', shipId: 1, order: 'attack', targetId: s.foe.id });
    expect(s.mate()?.order).toBeUndefined();
    delete s.w.contracts;
    s.foe.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(attackProblem(s.w, s.me, s.foe.id)).toBe('struck');
    delete s.foe.struck;
    for (const c of s.w.sight!.find((x) => x.shipId === 1)!.contacts) c.visible = false;
    expect(attackProblem(s.w, s.me, s.foe.id)).toBe('unseen');
  });

  it('ATTACK is over when she is beaten, or lost from sight', () => {
    const s = sea();
    orderSquad(s.w, s.me, 'attack', s.foe.id);
    expect(news(run(s))).toEqual([]);
    s.foe.struck = { byShipId: 2, seconds: 0, aloneSeconds: 0 };
    expect(news(run(s))).toEqual(['beaten']);
    expect(s.mate()).toEqual({ shipId: s.her.id, temper: 'hunter' });
    delete s.foe.struck;
    orderSquad(s.w, s.me, 'attack', s.foe.id);
    for (const x of s.w.sight!) x.contacts = [];
    expect(news(run(s))).toEqual(['gone']);
  });

  it('CLOSE: she keeps her place, fires from there, and lets a far enemy be', () => {
    const s = sea();
    s.bot.enemyId = s.foe.id;
    orderSquad(s.w, s.me, 'close');
    expect(s.bot.enemyId).toBe(-1);
    expect(mateFights(s.w, s.her, s.bot, s.foe, s.foe)).toBe(true); // 300 m from him
    s.foe.x = s.me.x + 700;
    expect(mateFights(s.w, s.her, s.bot, s.foe, s.foe)).toBe(false);
    orderSquad(s.w, s.me, 'own');
    expect(mateFights(s.w, s.her, s.bot, s.foe, s.foe)).toBe(true);
    // an enemy on her beam: she fires, and her course is still his
    orderSquad(s.w, s.me, 'close');
    Object.assign(s.foe, { x: s.her.x, y: s.her.y + 120 });
    Object.assign(s.w.sight!.find((x) => x.shipId === s.her.id)!.contacts.find((c) => c.id === s.foe.id)!, { x: s.foe.x, y: s.foe.y, visible: true });
    s.bot.enemyId = s.foe.id;
    let fired = false;
    for (let i = 0; i < 40 && !fired; i++) fired = thinks(s).some((c) => c.type === 'fireAt' && c.targetId === s.foe.id);
    expect(fired).toBe(true);
    expect(s.bot.mode).toBe('trade');
  });

  it('AWAY: she runs from an enemy near her, lies to and mends when there is none, and comes back by herself when the sea is calm', () => {
    const s = sea();
    orderSquad(s.w, s.me, 'away');
    expect(dangerFor(s.w, s.her, s.bot)?.id).toBe(s.foe.id); // (the English ship is at peace)
    thinks(s);
    expect(s.bot.mode).toBe('flee');
    expect(news(run(s, 30 * SQUAD.calmSeconds + 5))).toEqual([]);
    for (const x of s.w.sight!) x.contacts = x.contacts.filter((c) => c.id !== s.foe.id);
    s.foe.x += 4000;
    s.her.sailLevel = 1;
    expect(thinks(s)).toContainEqual({ type: 'setSails', shipId: s.her.id, value: 0 });
    expect(news(run(s, 30 * SQUAD.calmSeconds - 5))).toEqual([]);
    expect(news(run(s, 10))).toEqual(['calm']);
    expect(s.mate()?.order).toBeUndefined();
  });

  it('sent away she is not waited for, and not called behind', () => {
    const s = sea();
    s.her.x = s.me.x - 1500;
    orderSquad(s.w, s.me, 'away');
    expect(sailsTogether(s.w, s.me, SHIP_CLASSES.brigantine!, 0, 1)).toBe(1);
    expect(news(run(s, 30 * SQUAD.behindSeconds + 10))).toEqual([]);
  });

  it('nobody but the free captain gives orders; one ship alone may get one', () => {
    const s = sea();
    applyCommand(s.w, { type: 'squadOrder', shipId: s.foe.id, order: 'away' });
    expect(s.mate()?.order).toBeUndefined();
    expect(orderSquad(s.w, s.me, 'away', undefined, 99)).toBe(false);
    expect(orderSquad(s.w, s.me, 'away', undefined, s.her.id)).toBe(true);
  });
});

describe('CR-4b: in port', () => {
  function inPort(): Sea & { port: (typeof PORTS)[number] } {
    const s = sea();
    const port = PORTS.find((q) => q.owner === 'england' && !q.haven)!;
    Object.assign(s.me, { x: port.x, y: port.y, speed: 0 });
    Object.assign(s.her, { x: port.x + 300, y: port.y, hull: 100, crew: 12, speed: 0 });
    return { ...s, port };
  }
  it('she is mended and manned from his purse while he lies at the anchorage', () => {
    const s = inPort();
    const money = { treasury: 0 };
    s.w.economy = { ports: PORTS.map(() => ({ ...money })), calls: {} } as unknown as NonNullable<World['economy']>;
    s.me.hull = SHIP_CLASSES.brigantine!.hullPoints;
    s.me.crew = SHIP_CLASSES.brigantine!.crew;
    for (let i = 0; i < 30 * 60; i++) stepPortRepair(s.w, 1 / 30);
    expect(s.her.hull).toBeGreaterThan(150);
    expect(s.her.crew).toBeGreaterThan(12);
    expect(s.me.gold!).toBeLessThan(500);
    expect(s.her.gold).toBe(0);
    const spent = 500 - s.me.gold!;
    expect(s.w.economy.ports[PORTS.indexOf(s.port)]!.treasury).toBe(spent);
  });

  it('not when he is at sea, nor when she is far off or under way', () => {
    const s = inPort();
    expect(mateAtPort(s.her, s.port)).toBe(true);
    expect(mateAtPort({ ...s.her, x: s.port.x + 5 * SQUAD.careM }, s.port)).toBe(false);
    expect(mateAtPort({ ...s.her, speed: 5 }, s.port)).toBe(false);
    s.me.x += 3000;
    stepPortRepair(s.w, 1);
    expect(s.her.hull).toBe(100);
  });

  it('with an empty purse she gets no more than the free patch', () => {
    const s = inPort();
    s.me.gold = 0;
    s.w.economy = { ports: PORTS.map(() => ({ treasury: 0 })), calls: {} } as unknown as NonNullable<World['economy']>;
    for (let i = 0; i < 30 * 120; i++) stepPortRepair(s.w, 1 / 30);
    expect(s.her.hull / SHIP_CLASSES.sloop!.hullPoints).toBeLessThan(0.4);
    expect(s.me.gold).toBe(0);
  });
});

describe('CR-4b: men from ship to ship', () => {
  it('goes both ways, never under the sailing crew, never over the full one; nobody is lost', () => {
    const s = sea();
    expect(menRoom(s.me, s.her)).toEqual({ over: 30, back: 20 });
    applyCommand(s.w, { type: 'squadMen', shipId: 1, mateId: s.her.id, men: 10 });
    expect([s.me.crew, s.her.crew]).toEqual([60, 40]);
    expect(giveMen(s.w, s.me, s.her.id, 500)).toBe(20);
    expect([s.me.crew, s.her.crew]).toEqual([40, 60]);
    expect(giveMen(s.w, s.me, s.her.id, -500)).toBe(-50);
    expect([s.me.crew, s.her.crew]).toEqual([90, 10]);
    expect(giveMen(s.w, s.me, s.her.id, NaN)).toBe(0);
    expect(giveMen(s.w, s.me, s.foe.id, 5)).toBe(0);
  });

  it('only side by side, slowly, and in no boarding', () => {
    const s = sea();
    expect(menProblem(s.w, s.me, s.her)).toBeNull();
    s.me.speed = 6;
    expect(menProblem(s.w, s.me, s.her)).toBe('fast');
    s.her.x -= 1000;
    expect(menProblem(s.w, s.me, s.her)).toBe('far');
    expect(giveMen(s.w, s.me, s.her.id, 5)).toBe(0);
  });
});

describe('CR-4b: she leaves him', () => {
  it('sold: his men come back but for a prize crew, and she sails to the auction as his prize', () => {
    const s = sea();
    applyCommand(s.w, { type: 'squadLeave', shipId: 1, mateId: s.her.id, how: 'sell' });
    const crew = prizeCrewFor('sloop');
    expect(s.her.crew).toBe(Math.max(crew, 30 - (SHIP_CLASSES.brigantine!.crew - 70)));
    expect(s.me.crew! + s.her.crew!).toBe(100);
    expect(s.her.prizeOf).toMatchObject({ captorId: 1, valueGold: prizeValue('sloop') });
    expect(s.her.prizeOf!.own).toBeUndefined(); // the Crown takes its share: keeping her first is no way round it
    expect(news(s.w.events)).toEqual(['sold']);
    expect(news(run(s))).toEqual([]); // not "taken"
    expect(isMate(s.w, s.her.id)).toBe(false);
  });

  it('far away the men stay with her', () => {
    const s = sea();
    s.her.x -= 1000;
    expect(partWith(s.w, s.me, s.her.id, 'sell')).toBe(true);
    expect([s.me.crew, s.her.crew]).toEqual([70, 30]);
  });

  it('let go: she sails home under her old flag, his enemies are not hers', () => {
    const s = sea();
    expect(partWith(s.w, s.me, s.her.id, 'free')).toBe(true);
    expect(s.her).toMatchObject({ nation: 'france' });
    expect(s.her.foes).toBeUndefined();
    expect(s.her.crew).toBe(SHIP_CLASSES.sloop!.sailCrew);
    expect(partWith(s.w, s.me, s.her.id, 'free')).toBe(false);
  });
});

describe('CR-4b: in the living sea', () => {
  it('the orders are kept by the save, and a sold companion reaches the hammer', () => {
    const w = createWorld(7, 8);
    addCaptain(w, 1, 'YOU', false);
    const me = w.ships[0]!;
    const port = PORTS.find((q) => q.owner === 'england')!;
    Object.assign(me, { x: port.x, y: port.y });
    launchFleet(w, { seed: 7, side: 'free', navy: 'england', at: me, weights: ENEMY_CLASS_WEIGHTS });
    startCareer(w, me);
    stepFleet(w, 1 / 30);
    const her = w.ships[1]!;
    Object.assign(her, { shipClass: 'sloop', hull: 264, crew: 30, nation: 'netherlands', team: 0, gold: 0, x: port.x + 120, y: port.y, speed: 0 });
    w.career!.squad = [{ shipId: her.id, order: 'close' }];
    const again = JSON.parse(JSON.stringify(w)) as World;
    expect(again.career!.squad).toEqual([{ shipId: her.id, order: 'close' }]);
    const sim = new Simulation(w);
    sim.queueCommand({ type: 'squadLeave', shipId: 1, mateId: her.id, how: 'sell' });
    let sold = 0;
    for (let i = 0; i < 30 * 240 && sold === 0; i++) {
      sim.update(1 / 30);
      for (const e of sim.takeEvents()) if (e.type === 'prizeSold' && e.shipId === her.id) sold = e.gold;
    }
    expect(sold).toBeGreaterThan(0);
  });
});

// CR-4b2: the log of 30 Dec: they lay to for four minutes and nobody mended; 56 minutes in port and she had 68 men of 180.
describe('CR-4b2: at rest beside him, MEND, the distance', () => {
  const still = (s: Sea): void => void Object.assign(s.me, { speed: 0, sailLevel: 0 });

  it('a ship at peace does not keep a crew from mending; an enemy does, within 350 m', () => {
    const s = sea();
    s.w.fleet = { seed: 1, navy: 'england', due: [], lives: 0 };
    still(s);
    s.me.hull = 100;
    Object.assign(s.foe, { x: s.me.x + 400, y: s.me.y });
    Object.assign(s.other, { x: s.me.x + 200, y: s.me.y });
    s.w.bots = s.w.bots.filter((b) => b.shipId !== s.other.id).concat(newBot(s.other.id, -1, s.w));
    expect(repairStopper(s.me, s.w)).toBeUndefined();
    expect(canRepair(s.me, s.w, 0.75)).toBe(true);
    s.foe.x = s.me.x + 300;
    expect(repairStopper(s.me, s.w)?.id).toBe(s.foe.id);
    s.foe.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(repairStopper(s.me, s.w)).toBeUndefined();
    delete s.foe.struck;
    delete s.w.fleet; // the arena: every other team counts, from 500 m
    s.foe.x = s.me.x + 5000;
    expect(repairStopper(s.me, s.w)?.id).toBe(s.other.id);
  });

  it('he lies to: she lies to near him, a hurt one from farther off; he makes sail: so does she', () => {
    const s = sea();
    still(s);
    s.her.hull = 260;
    s.her.crew = 60;
    s.her.x = s.me.x - 330;
    expect(mayRest(s.w, s.me, s.her, false)).toBe(true);
    s.her.x = s.me.x - 450;
    expect(mayRest(s.w, s.me, s.her, false)).toBe(false);
    s.her.hull = 80;
    expect(mayRest(s.w, s.me, s.her, false)).toBe(true);
    s.me.sailLevel = 0.5;
    expect(mayRest(s.w, s.me, s.her, false)).toBe(false);
  });

  it('FIX-3: he lies in a harbour: she waits off it and lies to, whatever distance he chose (log of 1 Jan, Santiago: she circled for ten minutes)', () => {
    for (const [x, y, hx, hy, distM] of [[-3520, -846, -3648, -187, 50], [-3520, -846, -3584, -291, 100], [-3668, -688, -3766, -198, undefined]] as const) {
      const w = createWorld(5, 2);
      addCaptain(w, 1, 'YOU', true);
      const [me, her] = w.ships as [ShipState, ShipState];
      me.shipClass = 'brigantine';
      startCareer(w, me);
      Object.assign(me, { x, y, hull: 384, speed: 0, sailLevel: 0 });
      Object.assign(her, { nation: me.nation, team: me.team, shipClass: 'frigate', hull: 600, crew: 120, x: hx, y: hy, speed: 5, sailLevel: 0.5, headingRad: 1.5 });
      w.bots = [newBot(her.id, -1, w)];
      w.career!.squad = [{ shipId: her.id, ...(distM ? { order: 'close' as const, distM } : {}) }];
      const sim = new Simulation(w);
      for (let i = 0; i < 30 * 90; i++) sim.update(1 / 30);
      expect(w.bots[0]!.mode, `${x} ${distM}`).toBe('idle');
      expect(Math.abs(her.speed)).toBeLessThan(0.7);
      expect(her.aground).toBeFalsy();
      expect(mateAtPort(her, PORTS.find((q) => q.name === 'Santiago')!)).toBe(true); // near enough for the port to serve her
    }
  });

  it('a big ship with few men comes to rest and mends (before, she turned for ever and never did)', () => {
    const sim = new Simulation(createWorld(5, 2));
    const w = sim.world;
    addCaptain(w, 1, 'YOU', true);
    const [me, her] = w.ships as [ShipState, ShipState];
    me.shipClass = 'brigantine';
    startCareer(w, me);
    Object.assign(me, { x: -2231, y: 1813, hull: 384, speed: 0, sailLevel: 0 });
    Object.assign(her, { nation: 'netherlands', team: 0, shipClass: 'frigate', hull: 86, crew: 30, gold: 0, x: -2619, y: 2039, speed: 2, sailLevel: 0.5, headingRad: 0 });
    w.bots = [newBot(her.id, -1, w)];
    w.career!.squad = [{ shipId: her.id }];
    for (let i = 0; i < 30 * 120; i++) sim.update(1 / 30);
    expect(Math.abs(her.speed)).toBeLessThan(0.7);
    expect(her.hull).toBeGreaterThan(300);
  });

  it('MEND: she lies to where she is, runs from an enemy, and is done at 75%', () => {
    const s = sea();
    s.foe.x = s.me.x + 5000;
    s.her.hull = 100;
    s.her.sailLevel = 1;
    applyCommand(s.w, { type: 'squadOrder', shipId: 1, order: 'mend' });
    expect(s.mate()?.order).toBe('mend');
    expect(thinks(s)).toContainEqual({ type: 'setSails', shipId: s.her.id, value: 0 });
    expect(sailsTogether(s.w, s.me, SHIP_CLASSES['brigantine']!, 0, 1)).toBe(1); // nobody waits for her
    s.her.hull = 264 * 0.75;
    expect(news(run(s))).toContain('mended');
    expect(s.mate()?.order).toBeUndefined();
  });

  it('CLOSE keeps the metres he chose, 100 if he chose none he may', () => {
    const s = sea();
    orderSquad(s.w, s.me, 'close', undefined, undefined, 50);
    expect(s.mate()).toMatchObject({ order: 'close', distM: 50 });
    expect(closeStationM(s.w, s.me, s.her)).toBeGreaterThan(80); // from middle to middle: the hulls come on top
    orderSquad(s.w, s.me, 'close', undefined, undefined, 7);
    expect(s.mate()?.distM).toBe(50); // (NAV-2: no such distance: the last one he chose)
    delete s.w.career!.closeM;
    orderSquad(s.w, s.me, 'close', undefined, undefined, 7);
    expect(s.mate()?.distM).toBe(100);
    orderSquad(s.w, s.me, 'own');
    expect(s.mate()?.distM).toBeUndefined();
  });

  it('a companion pays no fee and takes no order of a crown', () => {
    const s = sea();
    const port = PORTS.find((q) => q.name === 'Leogane')!;
    s.w.economy = newEconomy(PORTS.length);
    Object.assign(s.her, { x: port.x + 1000, y: port.y });
    stepEconomy(s.w, PORTS);
    Object.assign(s.her, { x: port.x, y: port.y });
    s.w.events = [];
    stepEconomy(s.w, PORTS);
    expect(s.w.events.filter((e) => 'shipId' in e && e.shipId === s.her.id)).toEqual([]);
  });
});
