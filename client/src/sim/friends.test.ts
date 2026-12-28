import { describe, expect, it } from 'vitest';
import { createWorld } from './world';
import { callForHelp, callFriends, canCome, fightOf } from './friends';
import { applyCommand } from './commands';
import { FRIENDS } from './data';
import { stepPerception } from './perception';
import { newBot } from './bot';
import type { World } from './types';
import { addCaptain } from './captains';

/** You (id 1, team 0) at the origin, an enemy (id 2, team 1) 600 m east, a friend warship (id 3, team 0) 3000 m west. */
function scene(): World {
  const w = createWorld(11, 1);
  addCaptain(w, 1, 'YOU', false);
  const [me, foe] = w.ships as [any, any];
  me.x = 0; me.y = 0; me.team = 0;
  foe.x = 600; foe.y = 0; foe.team = 1;
  w.ships.push({ ...foe, id: 3, shipClass: 'brigantine', x: -3000, y: 0, team: 0, hull: 9999 });
  w.bots = [newBot(2, 1, { rngState: 5 }), newBot(3, 1, { rngState: 6 })];
  w.bots[1]!.mode = 'trade';
  w.bots[1]!.enemyId = 1;
  stepPerception(w, [], 1);
  w.tick = 150; // on the 5 s beat
  return w;
}

describe('friends come to your fight (M4c-6)', () => {
  it('your fight is the nearest enemy you see; far or unseen ones are not', () => {
    const w = scene();
    expect(fightOf(w, w.ships[0]!)?.id).toBe(2);
    w.ships[1]!.x = 4000;
    expect(fightOf(w, w.ships[0]!)).toBeNull();
  });

  it('a warship friend in range gets the enemy and a contact; the enemy and traders do not come', () => {
    const w = scene();
    const me = w.ships[0]!;
    expect(canCome(w, w.ships[2]!, me)).toBe(true);
    expect(canCome(w, w.ships[1]!, me)).toBe(false);
    expect(callFriends(w, 1)).toBe(1);
    expect(w.bots[1]!.enemyId).toBe(2);
    const c = w.sight!.find((s) => s.shipId === 3)!.contacts.find((q) => q.id === 2)!;
    expect(c.x).toBeCloseTo(600, 0);
  });

  it('only on the beat, and not for a friend out of range or with a foe of its own in view', () => {
    const w = scene();
    w.tick = 151;
    expect(callFriends(w, 1)).toBe(0);
    w.tick = 150;
    w.ships[2]!.x = -9000;
    expect(callFriends(w, 1)).toBe(0);
  });
});

describe('the called friend really sails to the fight', () => {
  it('after the call a friend in trade mode closes the distance to the enemy', async () => {
    const { thinkBots } = await import('./bot');
    const { applyCommand } = await import('./commands');
    const { stepWorld } = await import('./step');
    const { STEP_SECONDS } = await import('./time');
    const w = scene();
    const steady = { speedScale: 1, windDrift: false };
    const d0 = Math.hypot(w.ships[2]!.x - w.ships[1]!.x, w.ships[2]!.y - w.ships[1]!.y);
    for (let i = 0; i < 30 * 90; i++) {
      callFriends(w, 1);
      for (const c of thinkBots(w, [])) applyCommand(w, c);
      stepWorld(w, STEP_SECONDS, steady, []);
      stepPerception(w, [], 1);
    }
    const d1 = Math.hypot(w.ships[2]!.x - w.ships[1]!.x, w.ships[2]!.y - w.ships[1]!.y);
    expect(d1).toBeLessThan(d0 - 500);
  });
});

describe('a prize that hoisted your flag is no target for your friends (M4c-8)', () => {
  it('a bot whose target changed to its own team drops it and fires no more', async () => {
    const { thinkBots } = await import('./bot');
    const w = scene();
    const friend = w.ships[2]!;
    friend.x = 300; friend.y = 0; // close to the "prize" (ship 2)
    const bot = w.bots[1]!;
    bot.mode = 'engage';
    bot.enemyId = 2;
    w.ships[1]!.team = 0; // the enemy was taken as a prize: your team now
    w.ships[1]!.prizeOf = { captorId: 1, seconds: 0, valueGold: 100, team: 1 };
    const cmds = thinkBots(w, []);
    expect(bot.enemyId).toBe(-1);
    expect(cmds.some((c) => c.type === 'fire')).toBe(false);
  });
});

describe('13c: the call for help', () => {
  it('a friend you see within 1000 m comes, even one busy with a foe of its own; one call per cooldown', () => {
    const w = scene();
    w.ships[2]!.x = -700; // the friend, 700 m west: in sight
    stepPerception(w, [], 1);
    w.bots[1]!.enemyId = 99; // busy with something else
    const e = callForHelp(w, w.ships[0]!);
    expect(e).toEqual({ type: 'helpCalled', shipId: 1, called: 1 });
    expect(w.bots[1]!.enemyId).toBe(2);
    const again = callForHelp(w, w.ships[0]!);
    expect(again).toMatchObject({ refused: 'cooldown' });
    expect(again.type === 'helpCalled' && again.wait).toBeGreaterThan(0);
    w.tick += Math.round(FRIENDS.helpCooldownSeconds * 30) + 1;
    expect(callForHelp(w, w.ships[0]!)).toMatchObject({ called: 1 });
  });
  it('refused with no enemy in sight, or no friend within the range', () => {
    const far = scene(); // the friend is 3000 m away
    expect(callForHelp(far, far.ships[0]!)).toMatchObject({ refused: 'noFriend' });
    const none = scene();
    none.ships[1]!.x = 4000;
    expect(callForHelp(none, none.ships[0]!)).toMatchObject({ refused: 'noFoe' });
  });
  it('the command pushes the answer as an event', () => {
    const w = scene();
    w.ships[2]!.x = -700;
    stepPerception(w, [], 1);
    w.events = [];
    applyCommand(w, { type: 'callHelp', shipId: 1 });
    expect(w.events.some((e) => e.type === 'helpCalled' && e.called === 1)).toBe(true);
  });
});
