// CR-4b3: whom a companion fights: peaceful, guard, hunter (docs/dev-log-cr-4b3.md).
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { newBot, thinkBot } from './bot';
import { addCaptain } from './captains';
import { startCareer, stepCareer } from './career';
import { applyCommand } from './commands';
import { stepContracts } from './contracts';
import { ISLANDS } from './data';
import { callForHelp } from './friends';
import { stepPerception } from './perception';
import { SQUAD, mateFights, mateReason, orderSquad, recallMate, temperOf } from './squad';
import type { BotState, Contract, ShipState, SquadTemper, World } from './types';
import { createWorld } from './world';

interface Sea { w: World; me: ShipState; her: ShipState; foe: ShipState; other: ShipState; bot: BotState }
/** He, his companion 100 m astern, a Spaniard (his enemy) 200 m ahead, an Englishman at peace. */
function sea(temper?: SquadTemper): Sea {
  const w = createWorld(5, 4);
  addCaptain(w, 1, 'YOU', true);
  const [me, her, foe, other] = w.ships as [ShipState, ShipState, ShipState, ShipState];
  Object.assign(me, { shipClass: 'brigantine', hull: 384, x: 5900, y: -3000, headingRad: 0, speed: 0 });
  startCareer(w, me);
  me.crew = 70;
  Object.assign(her, { nation: 'netherlands', team: 0, shipClass: 'sloop', hull: 264, crew: 40, x: 5800, y: -3000, speed: 0, headingRad: 0 });
  Object.assign(foe, { nation: 'spain', team: 2, shipClass: 'sloop', hull: 264, crew: 40, x: 6100, y: -3000, speed: 0, headingRad: 1.57 });
  Object.assign(other, { nation: 'england', team: 1, shipClass: 'sloop', hull: 264, crew: 40, x: 5900, y: -3150, speed: 0, headingRad: 0 });
  w.bots = [her, foe, other].map((s) => newBot(s.id, -1, w));
  w.career!.squad = [{ shipId: her.id }];
  if (temper) applyCommand(w, { type: 'squadTemper', shipId: 1, temper });
  me.foes = ['spain'];
  w.events = [];
  for (let i = 0; i < 12; i++) {
    w.tick++;
    stepPerception(w);
  }
  return { w, me, her, foe, other, bot: w.bots[0]! };
}
const hits = (s: Sea, by: ShipState, on: ShipState, n: number): void => {
  s.w.events = Array.from({ length: n }, () => ({ type: 'hit', shipId: on.id, byShipId: by.id, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'round', hullLost: 1, sailsLost: 0, crewLost: 0 }) as const);
  stepCareer(s.w);
  s.w.events = [];
};
const why = (s: Sea, whom: ShipState): string | null => mateReason(s.w, s.her, s.bot, whom, whom);

describe('CR-4b3: the tempers', () => {
  it('peaceful is the usual one: she lets everybody be, his enemies too', () => {
    const s = sea();
    expect(temperOf(s.w.career!.squad![0])).toBe('peaceful');
    expect([why(s, s.foe), why(s, s.other)]).toEqual([null, null]);
  });

  it('nobody of any temper begins with a ship at peace', () => {
    for (const t of ['peaceful', 'guard', 'hunter'] as const) expect(why(sea(t), sea(t).other), t).toBeNull();
  });

  it('peaceful: answers who fired on him or on her; one stray ball is no attack; not far off, not one who runs', () => {
    for (const whom of ['me', 'her'] as const) {
      const s = sea();
      hits(s, s.other, s[whom], 1);
      expect(why(s, s.other)).toBeNull();
      hits(s, s.other, s[whom], 1);
      expect(why(s, s.other)).toBe('fired');
      Object.assign(s.other, { y: -3200, headingRad: -Math.PI / 2, speed: 6 });
      expect(why(s, s.other), 'runs').toBeNull();
      s.other.headingRad = Math.PI / 2;
      expect(why(s, s.other), 'comes back').toBe('fired');
      s.other.y = -3000 - SQUAD.answerM - 5;
      expect(why(s, s.other), 'far').toBeNull();
      s.other.y = -3150;
      s.w.tick += SQUAD.quarrelSeconds * 30 + 1;
      expect(why(s, s.other), 'later').toBeNull();
    }
  });

  it('whom he attacks himself: peaceful keeps out of it, guard and hunter help; his call for help the same', () => {
    for (const [t, want] of [['peaceful', null], ['guard', 'helps'], ['hunter', 'helps']] as const) {
      const s = sea(t);
      hits(s, s.me, s.other, 2);
      expect(why(s, s.other)).toBeNull();
      hits(s, s.me, s.other, 1);
      expect(why(s, s.other), t).toBe(want);
      const c = sea(t);
      Object.assign(c.foe, { x: 6000 });
      c.w.tick = 9000;
      callForHelp(c.w, c.me);
      expect(c.bot.enemyId === c.foe.id, `call ${t}`).toBe(t !== 'peaceful');
    }
  });

  it('his enemies: a guard takes those near him, a hunter those within 900 m', () => {
    const at = (t: SquadTemper, m: number): string | null => {
      const s = sea(t);
      s.foe.x = s.me.x + m;
      return why(s, s.foe);
    };
    expect([at('peaceful', 200), at('guard', 200), at('guard', 400), at('hunter', 400), at('hunter', 1000)]).toEqual([null, 'name', null, 'name', null]);
  });

  it('ATTACK goes before every temper, and her temper is back when it is over', () => {
    const s = sea();
    orderSquad(s.w, s.me, 'attack', s.other.id);
    expect(why(s, s.other)).toBe('order');
    orderSquad(s.w, s.me, 'own');
    expect(why(s, s.other)).toBeNull();
    expect(temperOf(s.w.career!.squad![0])).toBe('peaceful');
  });

  it('peaceful: she fires from her place and stops when it is over, though she still has the name in her head', () => {
    const s = sea();
    Object.assign(s.other, { x: s.her.x, y: s.her.y - 120 });
    for (let i = 0; i < 12; i++) {
      s.w.tick++;
      stepPerception(s.w);
    }
    const fires = (): boolean => {
      for (let i = 0; i < 300; i++) {
        s.w.tick++;
        s.bot.enemyId = s.other.id;
        if (thinkBot(s.w, s.bot, ISLANDS).some((c) => c.type === 'fireAt' && c.targetId === s.other.id)) return true;
      }
      return false;
    };
    expect(fires()).toBe(false);
    hits(s, s.other, s.me, 3);
    expect(fires()).toBe(true);
    expect(['trade', 'idle']).toContain(s.bot.mode);
  });

  it('a guard comes back from 300 m, a hunter from 800', () => {
    for (const [t, m, back] of [['guard', 280, false], ['guard', 320, true], ['hunter', 700, false], ['hunter', 820, true]] as const) {
      const s = sea(t);
      s.her.x = s.me.x - m;
      expect(recallMate(s.w, s.her, s.bot, s.foe), `${t} ${m}`).toBe(back);
    }
  });

  it('is kept with the career for the next companion; nonsense is refused', () => {
    const s = sea('guard');
    expect(s.w.career!.temper).toBe('guard');
    applyCommand(s.w, { type: 'squadTemper', shipId: 1, temper: 'mad' as SquadTemper });
    applyCommand(s.w, { type: 'squadTemper', shipId: s.foe.id, temper: 'hunter' });
    expect(temperOf(s.w.career!.squad![0])).toBe('guard');
  });
});

describe('CR-4b3: two bugs of the log of 30 Dec', () => {
  it('a hunted captain taken by somebody else: the job is off, and her old ship is nobody\'s prey', () => {
    const s = sea('hunter');
    s.other.team = 1;
    s.w.contracts = [{ shipId: 1, kind: 'hunt', fromPort: 0, toPort: 0, targetId: s.other.id, pay: 850, acceptedTick: 0, toName: 'JACOB' } as Contract];
    expect(why(s, s.other)).toBe('job');
    s.w.events = [];
    stepContracts(s.w);
    expect(s.w.contracts).toHaveLength(1);
    s.other.prizeOf = { captorId: s.foe.id } as NonNullable<ShipState['prizeOf']>;
    stepContracts(s.w);
    expect(s.w.contracts).toHaveLength(0);
    expect(s.w.events).toContainEqual(expect.objectContaining({ type: 'contractFailed', reason: 'gone' }));
    expect(mateFights(s.w, s.her, s.bot, s.other, s.other)).toBe(false);
  });

  it('ATTACK on somebody\'s prize stands until she is won back', () => {
    const s = sea();
    s.other.prizeOf = { captorId: s.foe.id } as NonNullable<ShipState['prizeOf']>;
    expect(orderSquad(s.w, s.me, 'attack', s.other.id)).toBe(true);
    stepCareer(s.w);
    expect(s.w.career!.squad![0]!.order).toBe('attack');
    s.other.struck = { byShipId: s.her.id, seconds: 0, aloneSeconds: 0 };
    stepCareer(s.w);
    expect(s.w.career!.squad![0]!.order).toBeUndefined();
  });
});
