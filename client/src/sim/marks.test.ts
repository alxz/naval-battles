// CR-5a: one target for the captain and his companion: the guns of a village, the Flying Dutchman.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map has the villages
});
import { newBot } from './bot';
import { addCaptain } from './captains';
import { startCareer, stepCareer } from './career';
import { applyCommand } from './commands';
import { BOTS, SHIP_CLASSES } from './data';
import { firedAt, markAt, markNear, markOf, taskOf } from './marks';
import { attackProblem, orderSquad, setTemper } from './squad';
import { Simulation } from './simulation';
import type { ShipState, SimEvent, Village, World } from './types';
import { seawardRad, villageGunSpots, villageHostile } from './villageGuns';
import { gunsWorking, makeVillages } from './villages';
import { createWorld } from './world';

type Legends = NonNullable<World['legends']>;

interface Sea {
  w: World;
  me: ShipState;
  her: ShipState;
  v: Village;
  guns: number; // the number of the target
}
/** Off Juventud north, held by France, an enemy of the captain; the companion is a frigate beside him. */
function sea(shipClass = 'frigate'): Sea {
  const w = createWorld(5, 2);
  addCaptain(w, 1, 'YOU', true);
  w.villages = makeVillages(7);
  const v = w.villages.find((q) => q.name === 'Juventud north')!;
  Object.assign(v, { owner: 'france', flagUp: true, men: 40 });
  const [me, her] = w.ships as [ShipState, ShipState];
  me.shipClass = 'brigantine';
  startCareer(w, me);
  me.foes = ['france'];
  const out = seawardRad(v);
  const p = SHIP_CLASSES[shipClass]!;
  Object.assign(me, { x: v.pierX + Math.cos(out) * 420, y: v.pierY + Math.sin(out) * 420, hull: 384, speed: 0, sailLevel: 0 });
  Object.assign(her, { nation: me.nation, foes: ['france'], team: me.team, shipClass, hull: p.hullPoints, crew: p.crew, x: me.x + 60, y: me.y + 60, speed: 3, sailLevel: 0.5, headingRad: out + Math.PI });
  w.bots = [newBot(her.id, -1, w)];
  w.career!.squad = [{ shipId: her.id }];
  return { w, me, her, v, guns: -1000 - v.id };
}
const weak = (s: ShipState): number => SHIP_CLASSES[s.shipClass]!.hullPoints * BOTS.fleeHullShare;
function sail(s: Sea, seconds: number, until: (e: SimEvent) => boolean = () => false): SimEvent[] {
  const sim = new Simulation(s.w);
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds * 30; i++) {
    sim.update(1 / 30);
    out.push(...s.w.events);
    if (s.w.events.some(until)) break;
  }
  return out;
}
const dutchman = (x: number, y: number): Legends => ({ rngState: 7, seq: 9, whirlpools: [], born: {}, dutchman: { id: 3, x, y, headingRad: 1, speed: 4.2, bornTick: 0, untilTick: 1e9, hull: 180, hullMax: 180, damage: {} } }) as unknown as Legends;

describe('CR-5a: what stands there', () => {
  it('a point near a working gun means the guns; the open sea means nothing; silent guns are no target', () => {
    const { w, me, v, guns } = sea();
    const spot = villageGunSpots(v)[1]!;
    expect(markAt(w, me, { x: spot.x + 10, y: spot.y })).toMatchObject({ id: guns, kind: 'village', name: 'THE GUNS OF JUVENTUD NORTH' });
    expect(markAt(w, me, me)).toBeNull();
    expect(markNear(w, me)?.id).toBe(guns);
    v.gunDownUntil = [1e9, 1e9, 1e9];
    expect(markOf(w, me, guns)).toBeNull();
    expect(markAt(w, me, spot)).toBeNull();
    expect(attackProblem(w, me, guns)).toBe('noTarget');
  });

  it('a village at peace is meant only when he fires at it himself', () => {
    const { w, me, v, guns } = sea();
    delete me.foes;
    expect(markNear(w, me)).toBeNull();
    applyCommand(w, { type: 'fireAt', shipId: me.id, ...villageGunSpots(v)[0]! });
    expect(firedAt(w, me)?.id).toBe(guns);
  });

  it('the Dutchman is a target in sight, a whirlpool and the harmless ghost are none', () => {
    const { w, me } = sea();
    w.legends = dutchman(me.x + 600, me.y);
    expect(markNear(w, me)).toMatchObject({ id: -4, name: 'THE FLYING DUTCHMAN' });
    w.legends.dutchman!.x = me.x + 1500;
    expect(markNear(w, me)?.kind).toBe('village');
    const lg = w.legends;
    delete lg.dutchman;
    lg.ghost = { id: 5, kind: 'omen', x: me.x, y: me.y } as never;
    lg.whirlpools = [{ id: 6, x: me.x, y: me.y, activeTick: 0, untilTick: 1e9 }];
    expect(markNear(w, me)?.kind).toBe('village');
  });
});

describe('CR-5a: who helps', () => {
  it('a guard and a hunter when he fires at the guns, for a while; a peaceful one only by order', () => {
    const { w, me, her, v, guns } = sea();
    const fire = (): void => applyCommand(w, { type: 'fireAt', shipId: me.id, ...villageGunSpots(v)[0]! });
    fire();
    expect(taskOf(w, her, weak(her))).toBeNull(); // peaceful
    for (const temper of ['guard', 'hunter'] as const) {
      setTemper(w, me, temper);
      expect(taskOf(w, her, weak(her))?.id, temper).toBe(guns);
    }
    orderSquad(w, me, 'close', undefined, undefined, 50);
    expect(taskOf(w, her, weak(her))).toBeNull(); // told to keep her place
    orderSquad(w, me, 'own');
    w.tick = w.career!.mark!.untilTick;
    expect(taskOf(w, her, weak(her))).toBeNull(); // he has stopped
    setTemper(w, me, 'peaceful');
    orderSquad(w, me, 'attack', guns);
    expect(taskOf(w, her, weak(her))?.id).toBe(guns);
    her.hull = weak(her) - 1;
    expect(taskOf(w, her, weak(her))).toBeNull();
  });

  it('his balls on a gun count too (a broadside has no point)', () => {
    const s = sea();
    const at = villageGunSpots(s.v)[0]!;
    s.w.events = [{ type: 'villageGunHit', villageId: s.v.id, gun: 0, shipId: s.me.id, x: at.x, y: at.y, hits: 1, silenced: false, left: 3 }];
    stepCareer(s.w);
    expect(s.w.career!.mark?.id).toBe(s.guns);
  });
});

describe('CR-5a: at work', () => {
  it('she silences the guns with round shot, the village answers, and she comes back', () => {
    const s = sea();
    s.her.ammo = 'grape';
    expect(villageHostile(s.w, s.v, s.her)).toBe(true); // his enemies are hers
    expect(orderSquad(s.w, s.me, 'attack', s.guns)).toBe(true);
    const events = sail(s, 300, (e) => e.type === 'squadNews');
    expect(gunsWorking(s.v, s.w.tick)).toBe(0);
    expect(events.some((e) => e.type === 'squadNews' && e.what === 'silenced')).toBe(true);
    expect(events.some((e) => e.type === 'villageFired')).toBe(true);
    expect(s.her.ammo).toBe('round');
    expect(s.w.career!.squad![0]!.order).toBeUndefined();
    sail(s, 1);
    expect(s.w.bots[0]!.place).toBeUndefined();
  }, 60000);

  it('badly hurt she gives it up, a careful captain sooner', () => {
    for (const [character, share] of [[undefined, 0.29], ['careful', 0.4]] as const) {
      const s = sea();
      if (character) s.w.bots[0]!.personality.character = character;
      orderSquad(s.w, s.me, 'attack', s.guns);
      s.her.hull = SHIP_CLASSES.frigate!.hullPoints * share;
      const events = sail(s, 2);
      expect(events.some((e) => e.type === 'squadNews' && e.what === 'hurt'), String(character)).toBe(true);
      expect(s.w.career!.squad![0]!.order).toBeUndefined();
    }
  });

  it('she sinks the Dutchman, and the gold is the captain\'s', () => {
    const s = sea();
    Object.assign(s.me, { x: 5900, y: -3000, gold: 0 });
    Object.assign(s.her, { x: 5960, y: -2950 });
    s.w.legends = dutchman(6400, -3100);
    expect(orderSquad(s.w, s.me, 'attack', -4)).toBe(true);
    const events = sail(s, 300, (e) => e.type === 'dutchmanSunk');
    expect(events.find((e) => e.type === 'dutchmanSunk')).toMatchObject({ shipId: s.me.id });
    expect(s.me.gold).toBeGreaterThan(250);
  }, 60000);
});
