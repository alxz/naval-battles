// CR-4a: the companion of the free captain. Each line of section 5 of docs/cr-4-plan-ru.md has its test here.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { chooseTargets } from './arena';
import { newBot, thinkBot, wantsToBoard } from './bot';
import { addCaptain } from './captains';
import { atPeace, startCareer, stepCareer } from './career';
import { applyCommand } from './commands';
import { stepContracts } from './contracts';
import { canEscort, guideOf } from './convoy';
import { ISLANDS, SHIP_CLASSES } from './data';
import { isFoe, launchFleet, stepFleet } from './fleet';
import { callForHelp, callFriends, fightOf } from './friends';
import { botLanternCommand } from './lanterns';
import { sendable } from './missions';
import { PORTS } from './port';
import { applyPrizeChoice, prizeOptions } from './prize';
import { SQUAD, doerOf, isMate, keepOffer, mateFights, matesOf, placesFor, recallMate, sailsTogether } from './squad';
import { Simulation } from './simulation';
import type { BotState, Contract, ShipState, World } from './types';
import { createWorld, ENEMY_CLASS_WEIGHTS } from './world';

interface Sea {
  w: World;
  me: ShipState;
  ship: (id: number) => ShipState;
  bot: (id: number) => BotState;
}
/** Ship 1 the captain (level 3, a brigantine), 2 a beaten French sloop, 3 a Spanish warship, 4 a Dutch one, 5 a pirate, 6 an English one. Far from every shore. */
function sea(keep = true): Sea {
  const w = createWorld(5, 5);
  addCaptain(w, 1, 'YOU', true);
  const ship = (id: number): ShipState => w.ships.find((s) => s.id === id)!;
  const me = ship(1);
  me.shipClass = 'brigantine';
  me.hull = 384;
  startCareer(w, me);
  me.crew = 70;
  w.career!.xp = 130;
  w.bots = [2, 3, 4, 5, 6].map((id) => newBot(id, -1, w));
  ['france', 'spain', 'netherlands', 'pirates', 'england'].forEach((nation, i) => Object.assign(ship(i + 2), { nation, homeNation: nation, team: i + 2, shipClass: 'sloop', hull: 264, crew: 40, x: 6000 + 100 * i, y: -3000 }));
  Object.assign(me, { x: 5900, y: -3000 });
  if (keep) {
    beat(w, me, ship(2));
    expect(applyPrizeChoice(w, me, ship(2), 'keep')).toBe(true);
    step({ w }, ...w.events);
    w.career!.squad![0]!.temper = 'hunter'; // CR-4b3: the way of CR-4a; the other tempers: squadTemper.test.ts
  }
  return { w, me, ship, bot: (id) => w.bots.find((b) => b.shipId === id)! };
}
const beat = (w: World, me: ShipState, prize: ShipState): void => {
  prize.struck = { byShipId: me.id, seconds: 0, aloneSeconds: 0 };
  w.captains![0]!.prizeWindow = { prizeId: prize.id, openedTick: w.tick };
};
const step = ({ w }: Pick<Sea, 'w'>, ...events: World['events']): World['events'] => {
  w.events = events;
  stepCareer(w);
  return w.events;
};
const hit = (byShipId: number, shipId: number): World['events'][number] => ({ type: 'hit', shipId, byShipId, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 5, sailsLost: 0, crewLost: 0 });
const sunk = (shipId: number, byShipId: number): World['events'][number] => ({ type: 'sunk', shipId, byShipId, x: 0, y: 0 });
const see = (w: World, who: number, whom: ShipState): void => {
  let s = (w.sight ??= []).find((q) => q.shipId === who);
  if (!s) w.sight.push((s = { shipId: who, contacts: [] } as never));
  s!.contacts = s!.contacts.filter((c) => c.id !== whom.id);
  s!.contacts.push({ id: whom.id, level: 4, levelNow: 4, visible: true, x: whom.x, y: whom.y, seenTick: w.tick, firstTick: 0, nation: whom.nation, shipClass: whom.shipClass } as never);
};
const foe = (s: Sea, a: number, b: number): boolean => isFoe(s.w, s.ship(a), s.bot(a), { ...s.ship(b) }, s.ship(b));

describe('CR-4a: keeping a prize', () => {
  it('is the fifth answer, and only in a career', () => {
    const { w, me, ship } = sea(false);
    expect(prizeOptions(me, ship(2)).map((o) => o.choice)).toEqual(['take', 'prize', 'sink', 'release']);
    expect(prizeOptions(me, ship(2), undefined, false, keepOffer(w, me, ship(2))).map((o) => o.choice)).toEqual(['take', 'prize', 'sink', 'release', 'keep']);
    delete w.career;
    expect(keepOffer(w, me, ship(2))).toBeNull();
    expect(applyPrizeChoice(w, me, ship(2), 'keep')).toBe(false);
  });

  it('a third of the men go over, under his flag and in his team; her old life is forgotten, her master keeps his character', () => {
    const { w, me, ship, bot } = sea(false);
    beat(w, me, ship(2));
    Object.assign(ship(2), { gold: 500, offender: { port: 0, seconds: 10 }, falseFlag: 'spain', bounty: 60 });
    Object.assign(bot(2), { enemyId: 1, renegade: true, tradeTo: { x: 0, y: 0 } });
    bot(2).personality.character = 'gunner';
    expect(applyPrizeChoice(w, me, ship(2), 'keep')).toBe(true);
    expect(me.crew).toBe(47);
    expect(ship(2)).toMatchObject({ crew: 23, team: 0, nation: 'netherlands', gold: 0, homeNation: 'france' });
    for (const key of ['struck', 'prizeOf', 'offender', 'falseFlag', 'bounty'] as const) expect(ship(2)[key], key).toBeUndefined();
    expect(bot(2)).toMatchObject({ enemyId: -1, personality: { character: 'gunner' } });
    expect(bot(2).renegade).toBeUndefined();
    expect(w.captains![0]!.prizeWindow).toBeUndefined();
    expect(isMate(w, 2)).toBe(true);
    expect(w.events.some((e) => e.type === 'squadNews' && e.what === 'joined' && e.otherId === 2)).toBe(true);
  });

  it('asks for the level, a warship, a free place and men enough', () => {
    const { w, me, ship } = sea(false);
    expect(placesFor(119)).toBe(0);
    expect(placesFor(120)).toBe(1);
    expect(keepOffer(w, me, ship(2))).toMatchObject({ ok: true, men: 23, left: 47 });
    w.career!.xp = 100;
    expect(keepOffer(w, me, ship(2))).toMatchObject({ ok: false, why: 'level', level: 3 });
    w.career!.xp = 130;
    expect(keepOffer(w, me, { ...ship(2), shipClass: 'fluyt' })).toMatchObject({ ok: false, why: 'merchant' });
    me.crew = 40;
    expect(keepOffer(w, me, { ...ship(2), shipClass: 'frigate' })).toMatchObject({ ok: false, why: 'men', men: SHIP_CLASSES['frigate']!.sailCrew });
    w.career!.squad = [{ shipId: 3 }];
    expect(keepOffer(w, me, ship(2))).toMatchObject({ ok: false, why: 'full' });
  });

  it('counts as a prize: fame, and one more ship taken', () => {
    const { w } = sea();
    expect(w.career!.taken).toBe(1);
    expect(w.career!.xp).toBe(160);
  });
});

describe('CR-4a: one account', () => {
  it('her hits spoil his name, her kill is his fame', () => {
    const s = sea();
    see(s.w, 3, s.ship(2));
    for (let i = 0; i < 3; i++) step(s, hit(2, 3));
    expect(s.w.career!.witnesses?.map((x) => x.shipId)).toEqual([3]);
    const { sunk: n, xp } = { ...s.w.career! };
    s.ship(5).sunk = true;
    step(s, sunk(5, 2));
    expect(s.w.career!.sunk).toBe(n + 1);
    expect(s.w.career!.xp).toBe(xp! + 20);
    expect([doerOf(s.w, 2), doerOf(s.w, 1), doerOf(s.w, 3)]).toEqual([1, 1, 3]);
  });

  it('who sees her sees enough; who sees only him has seen nothing of her deed', () => {
    const s = sea();
    s.w.ships.push({ ...s.ship(3), id: 7 }, { ...s.ship(3), id: 8 });
    s.w.bots.push(newBot(7, -1, s.w), newBot(8, -1, s.w));
    see(s.w, 7, s.ship(2));
    see(s.w, 8, s.me);
    for (let i = 0; i < 3; i++) step(s, hit(2, 3));
    expect(s.w.career!.witnesses?.map((x) => x.shipId).sort()).toEqual([3, 7]);
  });

  it('she never tells on him, though she flies the Dutch flag', () => {
    const s = sea();
    see(s.w, 2, s.me);
    for (let i = 0; i < 3; i++) step(s, hit(1, 4));
    expect(s.w.career!.witnesses?.map((x) => x.shipId)).toEqual([4]);
    expect(s.bot(2).tells).toBeUndefined();
  });

  it('a stray ball into his own companion offends nobody', () => {
    const s = sea();
    for (let i = 0; i < 6; i++) step(s, hit(1, 2), hit(2, 1));
    expect(s.w.career!.strikes).toEqual({});
    expect(s.me.foes).toBeUndefined();
    expect(s.w.career!.quarrels ?? []).toEqual([]);
  });

  it('who fires on her first may be answered', () => {
    const s = sea();
    step(s, hit(3, 2));
    for (let i = 0; i < 4; i++) step(s, hit(1, 3));
    expect(s.w.career!.witnesses ?? []).toEqual([]);
    expect(atPeace(s.me, 'spain')).toBe(true);
  });

  it('a hunt is done when she sinks the man; a captain wanted alive she spares', () => {
    const s = sea();
    const job = (kind: Contract['kind']): Contract => ({ shipId: 1, kind, fromPort: 0, toPort: -1, pay: 100, acceptedTick: s.w.tick, targetId: 5, toName: 'X' }) as never;
    s.w.contracts = [job('alive')];
    s.bot(2).hitBy = { id: 5, left: 60 };
    expect(foe(s, 2, 5)).toBe(false);
    s.w.contracts = [job('hunt')];
    expect(foe(s, 2, 5)).toBe(true);
    s.ship(5).sunk = true;
    s.w.events = [sunk(5, 2)];
    stepContracts(s.w);
    expect(s.w.events.some((e) => e.type === 'contractDone')).toBe(true);
  });

  it('she has no purse, and his enemies and his letter are hers', () => {
    const s = sea();
    const gold = s.me.gold!;
    s.ship(2).gold = 70;
    s.me.foes = ['spain'];
    s.w.career!.letter = { from: 'england', against: 'spain', paid: 0, ships: 0 };
    step(s);
    expect([s.me.gold, s.ship(2).gold]).toEqual([gold + 70, 0]);
    expect(s.ship(2)).toMatchObject({ foes: ['spain'], patron: 'england' });
    delete s.me.foes;
    delete s.w.career!.letter;
    step(s);
    expect(s.ship(2).foes).toBeUndefined();
    expect(s.ship(2).patron).toBeUndefined();
  });
});

describe('CR-4a: whom she fights', () => {
  it('leaves everybody in peace at first, and is left in peace', () => {
    const s = sea();
    for (const id of [3, 4, 5, 6]) {
      expect(foe(s, 2, id), `she and ${id}`).toBe(false);
      expect(foe(s, id, 2), `${id} and she`).toBe(false);
    }
    expect(foe(s, 2, 1)).toBe(false);
  });

  it('his enemies are hers when they are near him, and she is theirs: the Dutch too', () => {
    const s = sea();
    s.me.foes = ['spain', 'netherlands'];
    expect([foe(s, 2, 3), foe(s, 2, 4), foe(s, 3, 2), foe(s, 2, 6)]).toEqual([true, true, true, false]);
    s.ship(3).x += SQUAD.guardM;
    expect(foe(s, 2, 3)).toBe(false);
    // under one flag with her, and still a target
    see(s.w, 2, s.ship(4));
    chooseTargets(s.w, undefined, (a, b, k, r) => isFoe(s.w, a, b, k, r));
    expect(s.bot(2).enemyId).toBe(4);
  });

  it('who fires on him is hers at once; whom he fires on after three hits; and for a while only', () => {
    const s = sea();
    step(s, hit(3, 1));
    expect(foe(s, 2, 3)).toBe(true);
    step(s, hit(1, 6), hit(1, 6));
    expect(foe(s, 2, 6)).toBe(false);
    step(s, hit(1, 6));
    expect(foe(s, 2, 6)).toBe(true);
    s.w.tick += SQUAD.quarrelSeconds * 30 + 1;
    expect([foe(s, 2, 3), foe(s, 2, 6)]).toEqual([false, false]);
  });

  it('a friend is not told of a neutral ship; the call for help points at a real enemy', () => {
    const s = sea();
    see(s.w, 1, s.ship(6));
    s.w.tick = 150 * 10;
    expect(fightOf(s.w, s.me)).toBeNull();
    expect(callFriends(s.w, 1)).toBe(0);
    expect(callForHelp(s.w, s.me)).toMatchObject({ refused: 'noFoe' });
    s.me.foes = ['england'];
    see(s.w, 1, s.ship(2));
    see(s.w, 2, s.ship(6));
    expect(callForHelp(s.w, s.me)).toMatchObject({ called: 1 });
    delete s.me.foes;
    expect(mateFights(s.w, s.ship(2), s.bot(2), s.ship(6), s.ship(6))).toBe(true); // (he pointed at her)
  });

  it('boards nobody, takes no orders of others, shows a light when he does', () => {
    const s = sea();
    s.ship(3).struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(wantsToBoard(s.w, s.ship(2), SHIP_CLASSES['sloop']!, s.ship(3))).toBe(false);
    expect(canEscort(s.w, s.ship(2), s.bot(2))).toBe(false);
    expect(sendable(s.w, s.ship(2))).toBe(false);
    Object.assign(s.bot(2), { escortOf: 4, villageId: 1, tells: { x: 0, y: 0 } });
    step(s);
    for (const key of ['escortOf', 'villageId', 'tells'] as const) expect(s.bot(2)[key], key).toBeUndefined();
    s.me.lanterns = false;
    expect(botLanternCommand(s.w, s.bot(2), s.ship(2))).toMatchObject({ on: false });
  });
});

describe('CR-4a: at his side', () => {
  it('stays in his team through the fleet\'s round, and has her place beside him', () => {
    const s = sea();
    s.w.fleet = { seed: 1, navy: 'england', due: [], lives: 0 };
    s.w.tick = 300;
    stepFleet(s.w, 1 / 30);
    expect(s.ship(2).team).toBe(0);
    expect(s.ship(3).team).not.toBe(0);
    expect(guideOf(s.w, s.bot(2))).toMatchObject({ leader: { id: 1 }, follower: false });
  });

  it('breaks off when she is too far, not while the one who hit her is at her side', () => {
    const s = sea();
    const her = s.ship(2);
    her.x = s.me.x + SQUAD.leashM + 10;
    expect(recallMate(s.w, her, s.bot(2), s.ship(3))).toBe(true);
    s.bot(2).hitBy = { id: 3, left: 50 };
    Object.assign(s.ship(3), { x: her.x + 50, y: her.y });
    expect(recallMate(s.w, her, s.bot(2), s.ship(3))).toBe(false);
    expect(recallMate(s.w, her, s.bot(2), undefined)).toBe(true);
    her.x = s.me.x + SQUAD.returnM - 10;
    expect(recallMate(s.w, her, s.bot(2), s.ship(3))).toBe(false);
  });

  it('a hurt companion does not leave him for a port', () => {
    const s = sea();
    s.w.sight ??= [];
    s.ship(2).hull = 100;
    for (s.w.tick = 0; s.w.tick < 12; s.w.tick++) thinkBot(s.w, s.bot(2), ISLANDS);
    expect(['trade', 'idle']).toContain(s.bot(2).mode); // (idle: he lies to, so she lies to and mends: CR-4b2)
  });

  it('the helmsman eases the sails for a slow companion, not for one who is lost', () => {
    const s = sea();
    s.me.shipClass = 'sloop';
    s.ship(2).shipClass = 'frigate';
    const p = SHIP_CLASSES['sloop']!;
    const across = Math.PI / 2 + s.w.wind.fromRad;
    const near = sailsTogether(s.w, s.me, p, across, 1);
    expect(near).toBeLessThan(1);
    s.ship(2).x = s.me.x + SQUAD.slackM + 50;
    expect(sailsTogether(s.w, s.me, p, across, 1)).toBeLessThan(near);
    s.ship(2).x = s.me.x + SQUAD.waitM + 50;
    expect(sailsTogether(s.w, s.me, p, across, 1)).toBe(1);
  });

  it('tells him once that she falls behind, and that she is up again', () => {
    const s = sea();
    s.ship(2).x = s.me.x + SQUAD.behindM + 100;
    const said: string[] = [];
    for (let i = 0; i < SQUAD.behindSeconds * 60; i++) for (const e of step(s)) if (e.type === 'squadNews') said.push(e.what);
    s.ship(2).x = s.me.x + 100;
    for (const e of step(s)) if (e.type === 'squadNews') said.push(e.what);
    expect(said).toEqual(['behind', 'back']);
  });
});

describe('CR-4a: the end of her', () => {
  it('sunk she is gone, the place is free, and the ship that comes back under her number is a stranger', () => {
    const s = sea();
    s.me.foes = ['spain'];
    step(s);
    s.ship(2).sunk = true;
    const n = s.w.career!.sunk;
    expect(step(s, sunk(2, 3)).some((e) => e.type === 'squadNews' && e.what === 'lost')).toBe(true);
    expect(matesOf(s.w)).toEqual([]);
    expect(isMate(s.w, 2)).toBe(false);
    expect(s.ship(2).foes).toBeUndefined();
    expect(s.w.career!.sunk).toBe(n);
  });

  it('taken she is the enemy\'s prize, and may be won back', () => {
    const s = sea();
    s.ship(2).prizeOf = { captorId: 3, seconds: 0, valueGold: 1000, team: 0, nation: 'netherlands' };
    expect(step(s, { type: 'captured', shipId: 2, byShipId: 3, retaken: false, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 0, cargoT: 0, joined: 0 }).some((e) => e.type === 'squadNews' && e.what === 'taken')).toBe(true);
    expect(isMate(s.w, 2)).toBe(false);
    beat(s.w, s.me, s.ship(2));
    expect(applyPrizeChoice(s.w, s.me, s.ship(2), 'keep')).toBe(true);
    expect(s.ship(2).team).toBe(0);
  });

  it('she outlives his ship and comes to his new one', () => {
    const s = sea();
    s.me.sunk = true;
    step(s, sunk(1, 3));
    expect(guideOf(s.w, s.bot(2))).toBeUndefined();
    applyCommand(s.w, { type: 'newLife', shipId: 1, headingRad: 0 });
    expect(s.me.sunk).toBe(false);
    expect(guideOf(s.w, s.bot(2))?.leader.id).toBe(1);
  });
});

describe('CR-4a: the career file', () => {
  const real = (): Simulation => {
    const w = createWorld(5150, 26);
    addCaptain(w, 1, 'YOU', true);
    const me = w.ships[0]!;
    const p = PORTS.find((q) => q.owner === 'england')!;
    Object.assign(me, { x: p.x, y: p.y });
    launchFleet(w, { seed: 5150, side: 'free', navy: 'england', at: me, weights: ENEMY_CLASS_WEIGHTS });
    startCareer(w, me);
    return new Simulation(w);
  };
  const run = (sim: Simulation, n: number): void => {
    for (let i = 0; i < n; i++) sim.update(1 / 30);
  };

  it('a career without a squadron sails on; one with a companion goes on from the file just as in the game', () => {
    const sim = real();
    const w = sim.world;
    run(sim, 40);
    expect(w.career!.squad).toBeUndefined();
    w.career!.xp = 130;
    w.ships[0]!.crew = 50;
    const prize = w.ships.find((s) => s.id !== 1 && s.shipClass === 'sloop' && !s.sunk)!;
    applyCommand(w, { type: 'placeShip', shipId: prize.id, x: w.ships[0]!.x + 60, y: w.ships[0]!.y, headingRad: 0 });
    beat(w, w.ships[0]!, prize);
    applyCommand(w, { type: 'prizeDecision', shipId: 1, prizeId: prize.id, choice: 'keep' });
    run(sim, 60);
    expect(prize.team).toBe(0);
    const twin = new Simulation(JSON.parse(JSON.stringify(w)) as World);
    run(sim, 300);
    run(twin, 300);
    expect(twin.world.career!.squad).toEqual(w.career!.squad);
    const place = (q: World): number[] => [q.ships.find((s) => s.id === prize.id)!].flatMap((s) => [s.x, s.y, s.hull]);
    expect(place(twin.world)).toEqual(place(w));
  });
});
