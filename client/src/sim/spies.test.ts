import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { slimWorld } from '../net/lanBattle';
import { ASSAULT, assaultRound, defendersLeft, newRoad, setStage } from './assault';
import { pickStyle, styleOdds } from './assaultBrain';
import { counterStyle } from './boarding2';
import { newBot } from './bot';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { hiredFor, mayRevolt, revoltChance, strawAt, strawSeen, whisperOf } from './spies';
import { stopSiege } from './siege';
import { raidStep } from './villageBots';
import { buyRumour, rumoursOf, tavernOffers } from './tavern';
import { PORTS } from './port';
import type { Assault, World } from './types';
import { beliefOf } from './villageBelief';
import { isNight, watchOf } from './villageAssault';
import { landingOf } from './villages';
import { createWorld } from './world';

const S = ASSAULT.spies;
const at = (w: World, name = 'Monte Cristi'): NonNullable<World['villages']>[number] => w.villages!.find((x) => x.name === name)!;

/** A captain with his boats at Monte Cristi, held by France; `home`: a second one who holds it and stands on its walls. */
function ashore(home = false, men = 24): World {
  const w = createWorld(11, home ? 1 : 0);
  addCaptain(w, 1, 'ANNA', true);
  w.daylight = { startS: 0 };
  const v = at(w);
  for (const x of w.villages!) Object.assign(x, { owner: 'locals', men: 5, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(v, { owner: 'france', men, flagUp: true, treasury: 200 });
  Object.assign(w.ships[0]!, { nation: 'spain', shipClass: 'brigantine', crew: 90, gold: 900, x: v.pierX, y: v.pierY, speed: 0 });
  if (home) {
    const b = w.ships[1]!;
    addCaptain(w, b.id, 'BO', true);
    Object.assign(b, { nation: 'france', crew: 40, gold: 300, x: v.pierX + 10, y: v.pierY, speed: 0 });
    v.captain = b.id;
  }
  w.landings = [];
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  if (home) applyCommand(w, { type: 'villageCommand', shipId: w.ships[1]!.id, villageId: v.id, on: true });
  return w;
}
const inside = (w: World, more = {}): void => void (landingOf(w, 1)!.deeds = { done: ['spy'], alarmed: false, spied: true, gateOpen: false, insider: true, ...more });

describe('VB-2f: the man inside', () => {
  it('is right two times out of three, and never when he was bought', () => {
    let k = 0;
    const roll = (): number => ((k = (k * 16807 + 11) % 2147483647), k / 2147483647);
    const n = 6000;
    let right = 0;
    for (let i = 0; i < n; i++) {
      if (whisperOf('rush', false, roll) === 'rush') right++;
      expect(whisperOf('rush', true, roll)).not.toBe('rush');
    }
    expect(right / n).toBeCloseTo(S.truth, 1);
  });

  it('a computer weighs his whisper with the shout: two that agree are worth more than one', () => {
    const one = styleOdds('garrison', 'rush', false).rush;
    const two = styleOdds('garrison', 'rush', false, 'rush').rush;
    expect(two).toBeGreaterThan(one);
    const o = styleOdds('garrison', 'rush', false, 'hold');
    expect(o.rush + o.volley + o.hold).toBeCloseTo(1, 9);
    expect(styleOdds('garrison', null, false, 'hold').hold).toBeCloseTo(S.truth, 9);
    expect(pickStyle('garrison', null, false, 'steady', () => 0.5, ASSAULT, false, 'hold')).toEqual({ style: counterStyle('hold'), why: 'whisper' });
  });

  it('whispers before every round of a storm', () => {
    const w = ashore();
    inside(w);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 40, 0], means: ['axes', 'axes', 'axes'] });
    expect(landingOf(w, 1)!.assault!.whisper).toBeDefined();
    expect(beliefOf(w, w.ships[0]!)).toMatchObject({ insider: true, whisper: landingOf(w, 1)!.assault!.whisper });
  });

  it('a captain on the walls: he hears the first order, not a change of mind; who watches for spies gets him to lie', () => {
    const w = ashore(true);
    const bo = w.ships[1]!;
    inside(w);
    landingOf(w, 1)!.since = -1e6;
    const gold = bo.gold!;
    applyCommand(w, { type: 'villageCounter', shipId: bo.id, villageId: at(w).id });
    expect(bo.gold).toBe(gold - S.counterGold);
    expect(w.events).toContainEqual({ type: 'villageCounter', shipId: bo.id, villageId: at(w).id, found: true });
    expect(landingOf(slimWorld(w, true), 1)!.deeds!.turned).toBeUndefined(); // the attacker is not told
    expect(landingOf(slimWorld(w, true), 1)!.counter).toBeUndefined();
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 40, 0], means: ['axes', 'axes', 'axes'] });
    const s = landingOf(w, 1)!.assault!;
    expect(s.whisper).toBeUndefined();
    applyCommand(w, { type: 'villageDefend', shipId: bo.id, villageId: at(w).id, style: 'volley' });
    const said = s.whisper;
    expect(said).toBeDefined();
    expect(said).not.toBe('volley');
    applyCommand(w, { type: 'villageDefend', shipId: bo.id, villageId: at(w).id, style: said! });
    expect(s.whisper).toBe(said); // (a bluff: now it is true)
    applyCommand(w, { type: 'villageDefend', shipId: bo.id, villageId: at(w).id, style: 'volley' });
    s.misheard = S.doubt - 1;
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold' });
    expect(s.misheard).toBe(S.doubt);
    expect(beliefOf(w, w.ships[0]!)).toMatchObject({ insider: false, whisper: null }); // a computer has heard enough of him
  });

  it('a spy who comes after that is bought as well', () => {
    const w = ashore(true);
    const bo = w.ships[1]!;
    applyCommand(w, { type: 'villageCounter', shipId: bo.id, villageId: at(w).id });
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'villageCounter', found: false }));
    for (let seed = 1; seed < 40 && !landingOf(w, 1)!.deeds?.insider; seed++) {
      delete landingOf(w, 1)!.deeds;
      w.rngState = seed * 7919;
      applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'spy' });
    }
    expect(landingOf(w, 1)!.deeds).toMatchObject({ insider: true, turned: true });
    expect(w.events.filter((e) => e.type === 'villageCounter' && e.found)).toHaveLength(1);
  });
});

describe('VB-2f: men of straw', () => {
  it('stand on the weakest road in sight; a spy counts them as men, an informer does not; they are gone after round 1', () => {
    const w = ashore(true);
    const bo = w.ships[1]!;
    const l = landingOf(w, 1)!;
    const v = at(w);
    expect(strawAt(w, l, v)).toBeNull();
    applyCommand(w, { type: 'villageTrick', shipId: bo.id, villageId: v.id, trick: 'dummies' });
    const straw = strawAt(w, l, v)!;
    expect(straw.men).toBe(Math.max(S.strawLeast, Math.round(v.men * S.strawShare)));
    expect(watchOf(v)[straw.road]).toBeGreaterThan(0);
    const before = beliefOf(w, w.ships[0]!)!;
    expect(before.men).toBe(l.estimate + straw.men);
    expect(beliefOf(slimWorld(w, true), w.ships[0]!)!.seen).toEqual(before.seen); // the same on a LAN page
    inside(w);
    expect(strawSeen(w, l, v)).toEqual(straw);
    l.deeds!.informer = true;
    expect(strawSeen(w, l, v)).toBeNull();
    expect(beliefOf(w, w.ships[0]!)!.men).toBe(v.men);
    delete l.deeds;
    l.since = -1e6;
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 40, 0], means: ['axes', 'axes', 'axes'] });
    const s = l.assault!;
    expect(s.straw).toEqual(straw);
    expect(defendersLeft(s)).toBe(v.men); // they never fight
    applyCommand(w, { type: 'villageDefend', shipId: bo.id, villageId: v.id, style: 'hold' });
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold' });
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'villageRound', straw }));
    expect(s.straw).toBeUndefined();
  });

  it('a village left to itself puts them up on some days', () => {
    const w = ashore();
    const l = landingOf(w, 1)!;
    const n = w.villages!.filter((v) => strawAt(w, l, { ...v, men: 20 })).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(w.villages!.length / 2);
  });
});

describe('VB-2f: the villagers rise', () => {
  it('only against those who took the village, or when they starve', () => {
    expect(mayRevolt({}, { owner: 'france' })).toBe(false);
    expect(mayRevolt({}, { owner: 'france', held: true })).toBe(true);
    expect(mayRevolt({}, { owner: 'locals', held: true })).toBe(false);
    const w = ashore();
    const l = landingOf(w, 1)!;
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'revolt' });
    expect(l.deeds).toBeUndefined();
    applyCommand(w, { type: 'villageSiege', shipId: 1, on: true });
    l.siege!.worn = S.revoltWorn;
    expect(mayRevolt(l, at(w))).toBe(true);
    stopSiege(w, l);
  });

  it('the chance: by night more, hunger and an informer help, a captain on the spot halves it', () => {
    const w = ashore(true);
    const l = landingOf(w, 1)!;
    const v = at(w);
    const base = isNight(w) ? ASSAULT.deeds.revolt.night : ASSAULT.deeds.revolt.day;
    expect(revoltChance(w, l, v)).toBeCloseTo(base * S.walls);
    delete l.defender;
    expect(revoltChance(w, l, v)).toBeCloseTo(base);
    inside(w, { informer: true });
    expect(revoltChance(w, l, v)).toBeCloseTo(Math.min(S.most, base + S.informer));
  });

  it('a part of the guard holds the square, nobody is lost from the count', () => {
    const s: Assault = {
      kind: 'garrison', phase: 'roads', round: 0, roads: [0, 1, 2].map(() => newRoad(12, 8, 'axes')), square: { a: 0, d: 0 }, coming: [], sent: 36, defStart: 24, aSpirit: 80, dSpirit: 80,
      nextD: 'hold', cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: 0, lostD: 0,
    };
    setStage(s, { night: false, revolt: true });
    expect(s.revolt).toBe(3 * Math.floor(8 * S.revoltShare));
    expect(defendersLeft(s)).toBe(24);
    expect(s.dSpirit).toBe(80 - S.revoltSpirit);
    assaultRound(s, { worth: 1, skillA: 0, skillD: 0, surprise: false, gateOpen: false }, { style: 'hold' }, () => 0.5);
    expect(defendersLeft(s)).toBe(24 - s.lostD);
  });
});

describe('VB-2f: a bot', () => {
  const asks = (men: number, gold: number, held: boolean): string => {
    const w = createWorld(11, 1);
    w.daylight = { startS: 0 };
    const ship = w.ships[1]!;
    const bot = newBot(ship.id, 1, { rngState: 5 });
    w.bots = [bot];
    const v = at(w);
    for (const x of w.villages!) Object.assign(x, { owner: 'locals', men: 5, gunDownUntil: [1e9, 1e9, 1e9] });
    Object.assign(v, { owner: 'france', men, flagUp: true, held });
    Object.assign(ship, { nation: 'spain', shipClass: 'brigantine', crew: 66, gold, x: v.pierX, y: v.pierY, speed: 0 });
    Object.assign(bot, { villageId: v.id, raidTick: w.tick });
    w.landings = [];
    applyCommand(w, { type: 'villageLand', shipId: ship.id, villageId: v.id });
    landingOf(w, ship.id)!.estimate = men;
    w.tick += 30 * 60;
    const c = raidStep(w, bot, ship)?.find((x) => x.type.startsWith('village'));
    return c?.type === 'villageDeed' ? c.deed : (c?.type ?? 'none');
  };
  it('calls the villagers to rise where a storm alone is too risky, if they have a reason and he has the gold', () => {
    const men = [18, 20, 22, 24, 26, 28, 30, 32, 34, 36];
    expect(men.map((n) => asks(n, 900, true))).toContain('revolt');
    expect(men.map((n) => asks(n, 900, false))).not.toContain('revolt');
    expect(men.map((n) => asks(n, 50, true))).not.toContain('revolt');
  });
});

describe('VB-2f: an informer from the tavern', () => {
  it('is hired for a garrison near the port, meets the boats there and is used up when the village is yours', () => {
    const w = ashore();
    const me = w.ships[0]!;
    for (const v of w.villages!) Object.assign(v, { owner: 'france', men: 20 });
    w.landings = [];
    const port = PORTS.findIndex((p) => p.name === 'Santo Domingo');
    Object.assign(me, { x: PORTS[port]!.x, y: PORTS[port]!.y });
    let seller = -1;
    for (let d = 0; d < 60 && seller < 0; d++) {
      w.tick += 30 * 60 * 10;
      seller = tavernOffers(w, port, me).findIndex((o) => o.kind === 'informer');
    }
    expect(seller).toBeGreaterThanOrEqual(0);
    expect(buyRumour(w, me, seller)).toBeNull();
    const r = rumoursOf(w, me.id)[0]!;
    expect(r).toMatchObject({ kind: 'informer', men: 20, owner: 'france' });
    const v = w.villages!.find((x) => x.id === r.villageId)!;
    expect(hiredFor(w, me.id, v.id)).toBe(true);
    Object.assign(me, { x: v.pierX, y: v.pierY, speed: 0 });
    applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
    const l = landingOf(w, 1)!;
    expect(l.deeds).toMatchObject({ insider: true, informer: true, spied: true, done: [] });
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'spy' });
    expect(l.deeds!.done).toEqual([]); // no need of a spy: the gold stays
  });
});
