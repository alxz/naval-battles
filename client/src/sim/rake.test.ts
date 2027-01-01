// ST-1: raking fire, the RAKE sign and the three characters of bot captains.
import { describe, expect, it } from 'vitest';
import { targetRows } from '../view/targetInfo';
import type { TargetFacts } from '../view/targetInfo';
import { rakeCry, rakeNow } from '../view/rakeView';
import { chooseAmmo, newBot, sternSide, thinkBot, wantsToBoard } from './bot';
import { CHARACTERS, characterFor, paramsOfCharacter } from './character';
import { BOTS, DAMAGE, SHIP_CLASSES } from './data';
import { stepGunsAndBalls } from './guns';
import { rakeEnd, rakeFrom, upsetGun } from './rake';
import type { World } from './types';
import { createWorld } from './world';

const deg = (d: number): number => (d * Math.PI) / 180;

/** One round shot just off a frigate that points east, flying in this direction; what the hit cost her. */
function hitFrom(dirDeg: number, seed = 3): { hull: number; crew: number; rake?: string; guns: number; broken: number } {
  const w = createWorld(seed, 1);
  const t = w.ships[1]!;
  Object.assign(t, { shipClass: 'frigate', hull: 1000, crew: SHIP_CLASSES['frigate']!.crew, x: 0, y: 0, headingRad: 0, speed: 0 });
  Object.assign(w.ships[0]!, { x: -9000, y: -9000 });
  const d = deg(dirDeg);
  w.balls = [{ id: 1, shipId: w.ships[0]!.id, x: -Math.cos(d) * 28, y: -Math.sin(d) * 28, z: 2, vx: Math.cos(d) * 70, vy: Math.sin(d) * 70, vz: 0, ageSeconds: 0 }];
  w.events = [];
  for (let i = 0; i < 20 && w.balls.length > 0; i++) stepGunsAndBalls(w, 1 / 30, undefined, []);
  const e = w.events.find((x) => x.type === 'hit');
  if (e?.type !== 'hit') throw new Error('no hit');
  return { hull: e.hullLost, crew: e.crewLost, ...(e.rake ? { rake: e.rake } : {}), guns: new Set([...(t.gunsOut ?? []).map((g) => g.side + g.gun), ...(['port', 'starboard'] as const).flatMap((s) => (t.gunReload?.[s] ?? []).flatMap((x, i) => (x > 0 ? [s + i] : [])))]).size, broken: t.gunsOut?.length ?? 0 };
}

describe('ST-1 raking fire', () => {
  it('the end a shot comes in at: with her course = stern, against it = bow, across = none; on any heading', () => {
    for (const h of [0, 1.3, -2.9, 3.1]) {
      expect(rakeEnd(h, h + deg(29))).toBe('stern');
      expect(rakeEnd(h, h - deg(29))).toBe('stern');
      expect(rakeEnd(h, h + Math.PI + deg(29))).toBe('bow');
      expect(rakeEnd(h, h + deg(31))).toBeNull();
      expect(rakeEnd(h, h + deg(90))).toBeNull();
    }
  });

  it('a ball along the deck costs more hull and more men than the same ball across it, the stern most', () => {
    const side = hitFrom(90);
    const stern = hitFrom(0);
    const bow = hitFrom(180);
    expect([side.rake, stern.rake, bow.rake]).toEqual([undefined, 'stern', 'bow']);
    expect(stern.hull).toBeCloseTo(side.hull * DAMAGE.rake.stern.hull);
    expect(bow.hull).toBeCloseTo(side.hull * DAMAGE.rake.bow.hull);
    const men = (dir: number): number => Array.from({ length: 60 }, (_, i) => hitFrom(dir, i + 1).crew).reduce((a, b) => a + b, 0);
    const [ms, mb, ma] = [men(0), men(180), men(90)];
    expect(ms / ma).toBeGreaterThan(1.7);
    expect(ms / ma).toBeLessThan(2.3);
    expect(mb).toBeGreaterThan(ma);
    expect(mb).toBeLessThan(ms);
  });

  it('it hits a gun in about half of the stern hits: it is broken (BT-1); the last of a side is only thrown over and loads anew', () => {
    const broken = Array.from({ length: 300 }, (_, i) => hitFrom(0, i + 1).broken).reduce((a, b) => a + b, 0) / 300;
    expect(broken).toBeGreaterThan(0.38);
    expect(broken).toBeLessThan(0.62);
    const n = Array.from({ length: 200 }, (_, i) => hitFrom(0, i + 1).guns).reduce((a, b) => a + b, 0);
    expect(n / 200).toBeGreaterThan(0.38);
    expect(n / 200).toBeLessThan(0.62);
    const w = createWorld(5, 0);
    w.ships[0]!.gunsOut = [0, 1, 2].flatMap((gun) => [{ side: 'port' as const, gun }, { side: 'starboard' as const, gun }]);
    while (!upsetGun(w, w.ships[0]!, 'stern', 2));
    expect(w.ships[0]!.gunsOut).toHaveLength(6);
    expect(w.ships[0]!.gunReload?.port?.[3] ?? w.ships[0]!.gunReload?.starboard?.[3]).toBeGreaterThan(1);
    expect(Math.max(w.ships[0]!.reloadPort, w.ships[0]!.reloadStarboard)).toBeGreaterThan(1);
  });

  it('the sign is a little stricter than the rule, and needs a side that bears and reaches', () => {
    expect(rakeFrom({ x: -100, y: 0 }, { x: 0, y: 0, headingRad: 0 })).toBe('stern');
    expect(rakeFrom({ x: 100, y: 0 }, { x: 0, y: 0, headingRad: 0 })).toBe('bow');
    expect(DAMAGE.rake.signArcDeg).toBeLessThan(DAMAGE.rake.arcDeg);
    const w = createWorld(5, 1);
    const [me, foe] = [w.ships[0]!, w.ships[1]!];
    Object.assign(foe, { x: 0, y: 0, headingRad: 0, speed: 0 });
    Object.assign(me, { x: -100, y: 0, headingRad: Math.PI / 2, speed: 0 });
    expect(rakeNow(me, foe)).toBe('stern');
    me.x = -5000;
    expect(rakeNow(me, foe)).toBeNull();
    Object.assign(me, { x: 0, y: 100, headingRad: 0 });
    expect(rakeNow(me, foe)).toBeNull();
  });

  it('the cry: what they do to you comes before what you do to them', () => {
    const hit = (shipId: number, byShipId: number) => ({ type: 'hit' as const, shipId, byShipId, zone: 'hull' as const, x: 0, y: 0, z: 0, ammo: 'round' as const, hullLost: 1, sailsLost: 0, crewLost: 0, rake: 'stern' as const });
    expect(rakeCry([hit(2, 1)], 1)).toEqual({ words: 'YOU RAKE HER STERN', good: true });
    expect(rakeCry([hit(2, 1), hit(1, 2)], 1)!.good).toBe(false);
    expect(rakeCry([hit(3, 2)], 1)).toBeNull();
  });
});

describe('ST-1 characters of bot captains', () => {
  it('the shares of the data, and every character is met', () => {
    const n = { gunner: 0, boarder: 0, careful: 0 };
    for (let i = 0; i < 1000; i++) n[characterFor(i / 1000)]++;
    for (const c of CHARACTERS) expect(n[c] / 1000).toBeCloseTo(BOTS.characters[c].share, 1);
    expect(paramsOfCharacter(BOTS, undefined)).toBe(BOTS);
    expect(paramsOfCharacter(BOTS, 'careful').fleeHullShare).toBeGreaterThan(BOTS.fleeHullShare);
    expect(paramsOfCharacter(BOTS, 'boarder').grapeRangeM).toBeGreaterThan(BOTS.grapeRangeM);
    expect(paramsOfCharacter(BOTS, 'gunner').fleeHullShare).toBe(BOTS.fleeHullShare);
  });

  function duel(character?: (typeof CHARACTERS)[number]): World {
    const w = createWorld(8, 1);
    const bot = newBot(w.ships[1]!.id, w.ships[0]!.id, w);
    w.bots = [bot];
    if (character) bot.personality.character = character;
    else delete bot.personality.character;
    const me = w.ships.find((s) => s.id === bot.shipId)!;
    const foe = w.ships.find((s) => s.id !== bot.shipId)!;
    Object.assign(foe, { x: 0, y: 0, headingRad: 0, speed: 3, shipClass: 'frigate' });
    Object.assign(me, { x: 0, y: 150, headingRad: 0, speed: 5, shipClass: 'frigate' });
    delete w.sight;
    bot.enemyId = foe.id;
    bot.mode = 'engage';
    return w;
  }
  const think = (w: World): void => {
    for (let i = 0; i < 3; i++) {
      w.tick++;
      thinkBot(w, w.bots[0]!, []);
    }
  };

  it('the careful one leaves with a hull at which the others still fight', () => {
    for (const [c, left] of [['careful', true], ['gunner', false], ['boarder', false]] as const) {
      const w = duel(c);
      const me = w.ships.find((s) => s.id === w.bots[0]!.shipId)!;
      me.hull = SHIP_CLASSES['frigate']!.hullPoints * 0.38;
      w.bots[0]!.weighLeft = 100;
      think(w);
      expect(['flee', 'port', 'repair'].includes(w.bots[0]!.mode), c).toBe(left);
    }
  });

  it('the gunner turns the side that takes him past the stern', () => {
    // she sails east, he is south of her: the bearing to her is north; to go west (astern of her) he must have her to starboard
    expect(sternSide(-Math.PI / 2, 0)).toBe('starboard');
    expect(sternSide(Math.PI / 2, 0)).toBe('port');
    expect(sternSide(-Math.PI / 2, Math.PI)).toBe('port');
  });

  it('the gunner tears the sails first; the boarder asks for a smaller advantage in men', () => {
    const w = duel();
    const me = w.ships.find((s) => s.id === w.bots[0]!.shipId)!;
    const foe = w.ships.find((s) => s.id !== me.id)!;
    me.ammoLeft = { chain: 3, grape: 3 };
    foe.speed = me.speed;
    expect(chooseAmmo(me, SHIP_CLASSES['frigate']!, foe, 125, BOTS, false, true)).toBe('chain');
    expect(chooseAmmo(me, SHIP_CLASSES['frigate']!, foe, 125, BOTS, false, false)).toBe('round');
    Object.assign(me, { nation: 'pirates', crew: 140, team: 5 });
    Object.assign(foe, { crew: 100, speed: 0, team: 6 });
    expect(wantsToBoard(w, me, SHIP_CLASSES['frigate']!, foe)).toBe(false);
    w.bots[0]!.personality.character = 'boarder';
    expect(wantsToBoard(w, me, SHIP_CLASSES['frigate']!, foe)).toBe(true);
  });

  it('the window tells the captain only after a look through the spyglass; a trader has no line', () => {
    const f: TargetFacts = { shipClass: 'frigate', best: 4, detail: 2, distanceM: 200, headingRad: 0, speedMps: 5, hullShare: 1, sailShare: 1, crewShare: 1, flag: 'spain', flagSure: true, sunk: false, repairing: false, friend: false };
    const row = (x: TargetFacts): string | undefined => targetRows(x).find((r) => r[0] === 'CAPTAIN')?.[1];
    expect(row(f)).toBeUndefined();
    expect(row({ ...f, character: null })).toContain('SPYGLASS');
    expect(row({ ...f, character: 'boarder' })).toContain('BOARDER');
  });
});
