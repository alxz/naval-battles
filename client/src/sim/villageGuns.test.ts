import { describe, expect, it } from 'vitest';
import { addCaptain } from './captains';
import { crewOf } from './condition';
import { stepGunsAndBalls } from './guns';
import { gunDefence, gunsWorking, stormChance } from './villages';
import { VILLAGES } from './villages';
import { stepVillageGuns, ballHitsGun, strikeGun, villageBears, villageGunCount, villageGunSpots, villageHostile, villageOfOwner, villageOwnerId, villageTarget } from './villageGuns';
import { createWorld } from './world';
import type { Ball, Village, World } from './types';

/** A test village of its own (id 900: no site on the map) in open water, its pier pointing east; a sloop 100 m out to sea. */
function setUp(owner: string, men: number, flagUp = owner !== 'locals'): { w: World; v: Village } {
  const w = createWorld(7, 1);
  w.captainSide = 'pirate';
  addCaptain(w, 1, 'TEST', false);
  const me = w.ships[0]!;
  me.nation = 'pirates';
  me.team = 0;
  me.speed = 0;
  const v: Village = { id: 900, name: 'Test', x: me.x - 200, y: me.y, pierX: me.x - 80, pierY: me.y, owner, flagUp, men, room: 180, treasury: 0 };
  w.villages = [v];
  w.ships[1]!.x = me.x + 5000;
  return { w, v };
}

function run(w: World, seconds: number): number {
  let shots = 0;
  for (let i = 0; i < seconds * 30; i++) {
    stepVillageGuns(w, 1 / 30);
    shots += w.events.filter((e) => e.type === 'villageFired').length;
    stepGunsAndBalls(w, 1 / 30, undefined, []);
    w.events = w.events.filter((e) => e.type === 'hit');
    w.tick += 1;
  }
  return shots;
}

describe('VIL-6: village guns', () => {
  it('2 guns from a small garrison, 3 from a big one; none without a flag, among locals or with too few men', () => {
    expect(villageGunCount(setUp('spain', 6).v)).toBe(2);
    expect(villageGunCount(setUp('spain', 24).v)).toBe(2);
    expect(villageGunCount(setUp('spain', 25).v)).toBe(3);
    expect(villageGunCount(setUp('spain', 5).v)).toBe(0);
    expect(villageGunCount(setUp('pirates', 30, false).v)).toBe(0);
    expect(villageGunCount(setUp('locals', 30, true).v)).toBe(0);
  });
  it('owner ids never meet a ship or a port gun', () => {
    expect(villageOfOwner(villageOwnerId(3))).toBe(3);
    expect(villageOfOwner(-9)).toBe(0);
    expect(villageOfOwner(5)).toBe(0);
  });
  it('a garrison is at war with the black flag, a pirate village with the flags of nations; never with its own', () => {
    const spain = setUp('spain', 30);
    const me = spain.w.ships[0]!;
    expect(villageHostile(spain.w, spain.v, me)).toBe(true);
    me.nation = 'spain';
    expect(villageHostile(spain.w, spain.v, me)).toBe(false);
    me.nation = 'france'; // two nations: at war only on the Navy side
    expect(villageHostile(spain.w, spain.v, me)).toBe(false);
    spain.w.captainSide = 'navy';
    expect(villageHostile(spain.w, spain.v, me)).toBe(true);
    const pirates = setUp('pirates', 30, true);
    expect(villageHostile(pirates.w, pirates.v, pirates.w.ships[0]!)).toBe(false);
    pirates.w.ships[0]!.nation = 'england';
    expect(villageHostile(pirates.w, pirates.v, pirates.w.ships[0]!)).toBe(true);
    pirates.w.captainSide = 'renegade';
    pirates.w.ships[0]!.nation = 'pirates';
    expect(villageHostile(pirates.w, pirates.v, pirates.w.ships[0]!)).toBe(true);
    pirates.v.owner = 'renegade:1';
    expect(villageHostile(pirates.w, pirates.v, pirates.w.ships[0]!)).toBe(false);
  });
  it('the guns bear only within their range and their arc to seaward', () => {
    const { v } = setUp('spain', 30);
    const spot = villageGunSpots(v)[0]!;
    expect(villageBears(v, spot, { x: spot.x + 150, y: spot.y })).toBe(true);
    expect(villageBears(v, spot, { x: spot.x + VILLAGES.guns.rangeM + 5, y: spot.y })).toBe(false);
    expect(villageBears(v, spot, { x: spot.x - 100, y: spot.y })).toBe(false); // inland
  });
  it('fires at an enemy passing close, hits it lightly, one gun after another', () => {
    const { w, v } = setUp('spain', 30);
    const me = w.ships[0]!;
    const hull = me.hull;
    const crew = crewOf(me);
    const shots = run(w, 60);
    expect(shots).toBeGreaterThanOrEqual(9);
    expect(shots).toBeLessThanOrEqual(13); // 3 guns, 15 s each
    expect(me.hull).toBeLessThan(hull);
    expect(hull - me.hull).toBeLessThanOrEqual(shots * VILLAGES.guns.damage);
    expect(crew - crewOf(me)).toBeLessThanOrEqual(10);
    expect(v.battery?.targetId).toBe(me.id);
  });
  it('the first shot at a ship is marked as news; the next ones are not', () => {
    const { w } = setUp('spain', 30);
    const first: boolean[] = [];
    for (let i = 0; i < 30 * 30; i++) {
      stepVillageGuns(w, 1 / 30);
      for (const e of w.events) if (e.type === 'villageFired') first.push(e.first);
      w.events = [];
      w.tick += 1;
    }
    expect(first[0]).toBe(true);
    expect(first.slice(1).every((f) => !f)).toBe(true);
  });
  it('leaves alone its own side, a struck ship, a prize and a trader bot', () => {
    const { w, v } = setUp('spain', 30);
    const me = w.ships[0]!;
    expect(villageTarget(w, v)?.id).toBe(me.id);
    me.struck = { byShipId: 2, seconds: 0, aloneSeconds: 0 };
    expect(villageTarget(w, v)).toBeNull();
    delete me.struck;
    const bot = w.ships[1]!;
    bot.x = me.x;
    bot.y = me.y;
    bot.nation = 'pirates';
    bot.shipClass = 'fluyt';
    me.sunk = true;
    expect(villageTarget(w, v)).toBeNull();
    bot.shipClass = 'sloop';
    expect(villageTarget(w, v)?.id).toBe(bot.id);
  });
});

/** A round ball of the captain's ship flying level over the given point, 2 m up. */
function over(w: World, x: number, y: number, z = 2): [Ball, { x: number; y: number; z: number }, { x: number; y: number; z: number }] {
  const ball: Ball = { id: 1, shipId: w.ships[0]!.id, x: x - 1.5, y, z, vx: -90, vy: 0, vz: 0, ageSeconds: 0 };
  return [ball, { x: x + 1.5, y, z }, { x: x - 1.5, y, z }];
}

describe('VIL-7: village guns can be wrecked', () => {
  it('a round ball passing close and low strikes a gun; a high one, a grape shot or one of its own side does not', () => {
    const { w, v } = setUp('spain', 30);
    const spot = villageGunSpots(v)[0]!;
    const [ball, from, to] = over(w, spot.x, spot.y);
    expect(ballHitsGun(w, ball, from, to)?.gun).toBeDefined();
    const [high, a, b] = over(w, spot.x, spot.y, 40);
    expect(ballHitsGun(w, high, a, b)).toBeNull();
    const [far, c, d] = over(w, spot.x, spot.y + VILLAGES.guns.sideM * 8);
    expect(ballHitsGun(w, far, c, d)).toBeNull();
    expect(ballHitsGun(w, { ...ball, ammo: 'grape' }, from, to)).toBeNull();
    w.ships[0]!.nation = 'spain';
    expect(ballHitsGun(w, ball, from, to)).toBeNull();
  });
  it('the third hit wrecks a gun: it is silent, helps no more in a storm, and is back after its time', () => {
    const { w, v } = setUp('spain', 30);
    for (let i = 0; i < VILLAGES.guns.hitsToSilence - 1; i++) strikeGun(w, v, 0, 1);
    expect(gunsWorking(v, w.tick)).toBe(3);
    strikeGun(w, v, 0, 1);
    expect(gunsWorking(v, w.tick)).toBe(2);
    expect(w.events.at(-1)).toMatchObject({ type: 'villageGunHit', silenced: true, left: 2 });
    strikeGun(w, v, 1, 1);
    for (const gun of [1, 2]) for (let i = 0; i < VILLAGES.guns.hitsToSilence; i++) if (gunsWorking(v, w.tick) > 0) strikeGun(w, v, gun, 1);
    expect(gunsWorking(v, w.tick)).toBe(0);
    expect(villageTarget(w, v)).toBeNull();
    w.tick += VILLAGES.guns.restoreSeconds * 30 + 3;
    w.tick -= w.tick % VILLAGES.guns.thinkEveryTicks;
    w.events = [];
    stepVillageGuns(w, 1 / 30);
    expect(w.events.filter((e) => e.type === 'villageGunBack').length).toBe(3);
    expect(gunsWorking(v, w.tick)).toBe(3);
  });
  it('each working gun adds 12% to the garrison in a storm', () => {
    expect(gunDefence(0)).toBe(1);
    expect(gunDefence(3)).toBeCloseTo(1.36, 5);
    expect(stormChance(30, 0, 30, 1.2 * gunDefence(3))).toBeLessThan(stormChance(30, 0, 30, 1.2));
  });
});
