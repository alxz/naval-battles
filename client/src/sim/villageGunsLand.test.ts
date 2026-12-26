// VB-2d: the guns of a storm: the broadside of the ship, the field gun, the gun of the village at its gate; and who is not thrown back in a boarding.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { ASSAULT, assaultRound, coverNow, inTheDark, newRoad, salvoOf, setStage } from './assault';
import { forecast, packsOf, planStorm, type Belief } from './assaultBrain';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import type { Assault, AssaultKind, AssaultMeans, GunNews, WaveStyle, World } from './types';
import { broadsideAt, gateGun, tricksOpen } from './villageAssault';
import { beliefOf } from './villageBelief';
import { landingOf } from './villages';
import { createWorld } from './world';
import { thrownBack } from './boarding';
import { slimWorld } from '../net/lanBattle';

const G = ASSAULT.guns;
function battle(a: number[], d: number[], means: AssaultMeans[] = ['axes', 'axes', 'axes'], kind: AssaultKind = 'stockade'): Assault {
  const sum = (x: number[]): number => x.reduce((n, y) => n + y, 0);
  return { kind, phase: 'roads', round: 0, roads: [0, 1, 2].map((i) => newRoad(a[i]!, d[i]!, means[i])), square: { a: 0, d: 0 }, coming: [], sides: ['open', 'open', 'open'], sent: sum(a), defStart: sum(d), aSpirit: 90, dSpirit: 80, nextD: 'hold', cry: 'hold', away: 0, inBoats: 0, fires: 0, offered: false, lostA: 0, lostD: 0 };
}
function round(s: Assault, style: WaveStyle = 'hold', theirs: WaveStyle = 'hold', surprise = false): GunNews[] {
  const guns: GunNews[] = [];
  s.nextD = theirs;
  assaultRound(s, { worth: 1, skillA: 0.3, skillD: 0.3, surprise, gateOpen: false, guns }, { style }, () => 0.5);
  return guns;
}

describe('VB-2d: the ship fires first', () => {
  it('the more guns the more it is worth, up to a full broadside', () => {
    expect(salvoOf(0)).toBe(0);
    expect(salvoOf(G.full / 2)).toBe(0.5);
    expect(salvoOf(G.full * 2)).toBe(1);
  });

  it('it breaks the cover of the gate for good, a few men and their courage; earth and water halve it', () => {
    const s = battle([0, 20, 0], [6, 12, 6]);
    setStage(s, { night: false, salvo: 1 });
    expect(s.dSpirit).toBe(80 - G.spirit);
    expect(coverNow(s, 1, 'axes', false)).toBeCloseTo(1 + (ASSAULT.gateBonus - 1) * (1 - G.gate));
    expect(coverNow(s, 0, 'axes', false)).toBe(ASSAULT.barricadeBonus);
    s.arms = 'water';
    expect(coverNow(s, 1, 'axes', false)).toBeCloseTo(1 + (ASSAULT.gateBonus - 1) * (1 - G.gate * G.earth));
    delete s.arms;
    expect(round(s)).toEqual([{ what: 'salvo', fell: G.kill }]);
    expect(round(s).some((g) => g.what === 'salvo')).toBe(false); // once: then your own men are there
  });

  it('it wakes them all: no dark hides you after it', () => {
    expect(inTheDark({}, 1)).toBe(true);
    expect(inTheDark({ salvo: 0.5 }, 1)).toBe(false);
  });

  it('a strong one silences the gun at the gate', () => {
    const lost = (salvo: number, grape: boolean): number => {
      const s = battle([0, 20, 0], [0, 20, 0], undefined, 'garrison');
      setStage(s, { night: false, salvo, grape });
      round(s);
      return s.lostA;
    };
    expect(lost(0, true)).toBeGreaterThan(lost(0, false));
    expect(lost(1, true)).toBe(lost(1, false));
  });
});

describe('VB-2d: the field gun', () => {
  const withGun = (road: number, a = 20): Assault => {
    const s = battle([0, 1, 2].map((i) => (i === road ? a : 0)), [14, 14, 14], [0, 1, 2].map((i) => (i === road ? 'gun' : 'axes')) as AssaultMeans[]);
    setStage(s, { night: false });
    return s;
  };

  it('takes a round to stand, then shoots the gate down, then fires grape', () => {
    const s = withGun(1);
    expect(s.gun).toEqual({ road: 1, ready: false });
    expect(round(s)).toEqual([]);
    expect(s.gun!.ready).toBe(true);
    expect(round(s)).toEqual([{ what: 'gate', fell: 0 }]);
    expect(coverNow(s, 1, 'gun', false)).toBe(1);
    if (s.phase === 'roads' && s.gun) expect(round(s)[0]).toMatchObject({ what: 'grape' });
  });

  it('at a side it fires grape at once; a rush of the defenders keeps it silent', () => {
    const s = withGun(0);
    round(s);
    const t = structuredClone(s);
    expect(round(s)[0]!.what).toBe('grape');
    expect(round(s)[0]?.fell ?? 1).toBeGreaterThan(0);
    expect(round(t, 'hold', 'rush')[0]).toEqual({ what: 'silent', fell: 0 });
  });

  it('a group no bigger than its crew has none; thrown back, it is lost', () => {
    expect(withGun(1, G.crew).gun).toBeUndefined();
    const s = withGun(1, 7);
    let all: GunNews[] = [];
    for (let i = 0; i < 5 && s.gun; i++) all = [...all, ...round(s, 'hold', 'volley')];
    expect(s.gun).toBeUndefined();
    expect(all.some((g) => g.what === 'lost')).toBe(true);
  });
});

function ashore(owner = 'pirates', men = 24): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', true);
  const v = w.villages!.find((x) => x.name === 'Monte Cristi')!;
  Object.assign(v, { owner, men, room: 90, flagUp: true, gunDownUntil: [0, 0, 0] });
  Object.assign(w.ships[0]!, { nation: 'france', shipClass: 'brigantine', crew: 90, x: v.pierX, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}
const village = (w: World): NonNullable<World['villages']>[number] => w.villages!.find((x) => x.name === 'Monte Cristi')!;

describe('VB-2d: in the world', () => {
  it('only a ship by the pier fires, and every village has one field gun against it at most', () => {
    const w = ashore();
    const me = w.ships[0]!;
    expect(broadsideAt(me, village(w))).toBe(1);
    me.x += 1000;
    expect(broadsideAt(me, village(w))).toBe(0);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 20, 20], means: ['axes', 'gun', 'gun'], salvo: true });
    const s = landingOf(w, 1)!.assault!;
    expect(s.salvo).toBeUndefined();
    expect(s.roads.map((r) => r.means)).toEqual(['axes', 'gun', 'axes']);
  });

  it('a garrison has a gun at the gate while her guns work: shoot them down from the sea', () => {
    const w = ashore('spain');
    const l = landingOf(w, 1)!;
    expect(gateGun(w, l, village(w), 'garrison')).toBe(true);
    expect(beliefOf(w, w.ships[0]!)!.gateGun).toBe(true);
    village(w).gunDownUntil = [1e9, 1e9, 1e9];
    expect(gateGun(w, l, village(w), 'garrison')).toBe(false);
  });

  it('a captain in his own stockade may turn a gun to the gate; all on the beach see it, LAN too', () => {
    const w = ashore('pirates');
    expect(tricksOpen(w, village(w))).toContain('grape');
    const l = landingOf(w, 1)!;
    expect(beliefOf(w, w.ships[0]!)!.gateGun).toBe(false);
    l.trick = 'grape';
    expect(beliefOf(w, w.ships[0]!)!.gateGun).toBe(true);
    expect(slimWorld(w, true).landings![0]!.trick).toBe('grape');
    village(w).gunDownUntil = [1e9, 1e9, 1e9];
    expect(tricksOpen(w, village(w))).not.toContain('grape');
  });

  it('the report has it all, and the fallen are counted once', () => {
    const w = ashore('spain');
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 30, 20], means: ['axes', 'gun', 'axes'], salvo: true });
    for (let i = 0; i < 12 && landingOf(w, 1)?.assault; i++) applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold', citadel: 'storm' });
    const r = w.events.flatMap((e) => (e.type === 'battleReport' ? [e.report] : []))[0]!;
    expect(r.village).toMatchObject({ salvo: 1, grape: true });
    expect(r.rounds[0]!.guns).toEqual([{ what: 'salvo', fell: G.kill }]);
    expect(r.lostD).toBe(r.rounds.reduce((n, x) => n + x.lostD, 0));
  });
});

describe('VB-2d: the brain', () => {
  const b: Belief = { kind: 'garrison', sides: ['open', 'open', 'open'], men: 26, error: 0.15, seen: [null, null, null], worth: 1.4, skillA: 4, skillD: 0.3, surprise: false, gateOpen: false, stealth: { night: false, fog: 0, alarm: false }, guns: 0, items: 4, can: 40, spirit: 90, cry: null, fireAt: -1, smoke: null, broadside: 1, gateGun: true };
  it('weighs the field gun, and lets the ship fire when that is what is missing', () => {
    expect(packsOf(b, [0, 30, 0]).map((m) => m[1])).toContain('gun');
    const plan = { men: [0, 40, 0], means: ['axes', 'axes', 'axes'] as AssaultMeans[] };
    expect(forecast(b, { ...plan, salvo: true }, 300, 3).win).toBeGreaterThan(forecast(b, plan, 300, 3).win);
    const choice = planStorm(b, 'steady', 5);
    expect(choice.means.filter((m) => m === 'gun').length).toBeLessThanOrEqual(1);
    const none = planStorm({ ...b, broadside: 0 }, 'steady', 5);
    expect(none.salvo).toBeUndefined();
  });
});

describe('VB-2d: who is not thrown back in a boarding', () => {
  const x = { men: 9, theirs: 4, full: 45, lost: 15, start: 24, theirLost: 19, theirStart: 23, morale: 0.79 };
  it('the fight of the log: 9 men against 4 go on; against 7 they are thrown back', () => {
    expect(thrownBack(x, 0.25)).toBe(false);
    expect(thrownBack({ ...x, theirs: 7 }, 0.25)).toBe(true);
    expect(thrownBack({ ...x, men: 20, theirs: 18 }, 0.25)).toBe(false); // enough men, and they win the exchange
    expect(thrownBack({ ...x, men: 20, theirs: 18, morale: 0.1 }, 0.25)).toBe(true);
    expect(thrownBack({ ...x, men: 0, theirs: 0 }, 0.25)).toBe(true);
  });
});
