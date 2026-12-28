// FUN-2: the sirens: where they sit, what the song does, how it ends.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { allHands } from './aboard';
import { thinkAutopilot } from './autopilot';
import { applyCommand } from './commands';
import { ISLANDS, SHIP_CLASSES } from './data';
import { DAYLIGHT } from './daylight';
import { distanceToLand } from './land';
import { legendNear } from './legends';
import { PORTS } from './port';
import { SIRENS, sirenRocks, sirensOf, songAt, songSpeed, songTurn, stepSirens } from './sirens';
import { steerShare } from './step';
import type { ShipState, World } from './types';
import { createWorld } from './world';

let w: World;
let me: ShipState;
const villages = (): { x: number; y: number }[] => (w.villages ?? []).map((v) => ({ x: v.pierX, y: v.pierY }));

beforeEach(() => {
  w = createWorld(4242, 3);
  w.events = [];
  me = w.ships[0]!;
  w.ships.slice(1).forEach((s, i) => Object.assign(s, { x: -6000, y: -3000 + i * 300, sunk: true }));
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
  // deep in the night
  w.daylight = { startS: DAYLIGHT.dayLengthS * 0.7 };
  w.tick = 0;
});

/** Sirens on the first rock, the ship `far` metres out to the sea from them. */
function sing(far: number): { x: number; y: number; a: number } {
  const r = sirenRocks(ISLANDS, villages())[0]!;
  sirensOf(w).now = { id: 1, ...r, bornTick: 0, untilTick: 1e9, heard: {} };
  const a = Math.atan2(r.findY - r.y, r.findX - r.x);
  Object.assign(me, { x: r.x + Math.cos(a) * far, y: r.y + Math.sin(a) * far, headingRad: a + Math.PI / 2, rudder: 0, aground: false });
  return { x: r.x, y: r.y, a };
}
const second = (n = 1): void => {
  for (let i = 0; i < n * 30; i++) {
    w.tick += 1;
    w.events = [];
    stepSirens(w);
    if (w.events.length) return;
  }
};

describe('where and when', () => {
  it('rocks by small lonely islands, each with deep water for the find', () => {
    const rocks = sirenRocks(ISLANDS, villages());
    expect(rocks.length).toBeGreaterThan(20);
    for (const r of rocks) {
      expect(distanceToLand(r.x, r.y, ISLANDS).distance).toBeLessThan(40);
      expect(distanceToLand(r.findX, r.findY, ISLANDS).distance).toBeGreaterThanOrEqual(SIRENS.findLandM);
      expect(Math.min(...PORTS.map((p) => Math.hypot(p.x - r.x, p.y - r.y)))).toBeGreaterThanOrEqual(SIRENS.portM);
      expect(Math.min(...villages().map((v) => Math.hypot(v.x - r.x, v.y - r.y)))).toBeGreaterThanOrEqual(SIRENS.villageM);
    }
  });

  it('they sing for a captain who sails by at night, well before the song reaches him; never by day, never in the arena', () => {
    const r = sirenRocks(ISLANDS, villages())[0]!;
    const a = Math.atan2(r.findY - r.y, r.findX - r.x);
    Object.assign(me, { x: r.x + Math.cos(a) * 1000, y: r.y + Math.sin(a) * 1000, headingRad: a + Math.PI, aground: false });
    const born = (): boolean => {
      w.sirens = { rngState: 7, seq: 0, nextTick: 0 };
      w.tick = 0;
      for (let i = 0; i < 120 && !w.sirens.now; i++) second();
      return !!w.sirens.now;
    };
    expect(born()).toBe(true);
    const s = w.sirens!.now!;
    expect(Math.hypot(s.x - me.x, s.y - me.y)).toBeGreaterThan(SIRENS.songM + 150);
    w.daylight = { startS: DAYLIGHT.dayLengthS * 0.2 };
    expect(born()).toBe(false);
    w.daylight = { startS: DAYLIGHT.dayLengthS * 0.7 };
    w.arena = {} as World['arena'];
    expect(born()).toBe(false);
  });

  it('the dice of the world stay as they were, and the bots keep away', () => {
    const before = w.rngState;
    second(200);
    expect(w.rngState).toBe(before);
    sing(400);
    expect(legendNear(w, me)).not.toBeNull();
    expect(allHands(w, me)).toBe(true); // nobody plays dice or asks about parrots now
  });
});

describe('the song', () => {
  it('slows the ship and turns her to the rock; the rudder of every class is stronger', () => {
    const at = sing(200);
    expect(songSpeed(w, me)).toBe(SIRENS.songSpeed);
    for (const [key, p] of Object.entries(SHIP_CLASSES)) {
      me.shipClass = key as ShipState['shipClass'];
      const steer = steerShare(me, p);
      me.rudder = 0;
      const drift = songTurn(w, me, p, steer);
      expect(Math.sign(drift)).toBe(Math.sign(Math.sin(at.a + Math.PI - me.headingRad)));
      me.rudder = -Math.sign(drift);
      expect(Math.abs(songTurn(w, me, p, steer))).toBeLessThan(0.5 * p.turnRate * steer);
    }
    sing(SIRENS.songM + 5);
    expect(songAt(w, me)).toBeNull();
    expect(songSpeed(w, me)).toBe(1);
  });

  it('the helmsman steers for the rock; a hand on the wheel ends that', () => {
    const at = sing(250);
    applyCommand(w, { type: 'setRoute', shipId: me.id, points: [{ x: me.x + Math.cos(at.a) * 2000, y: me.y + Math.sin(at.a) * 2000 }] });
    w.tick = 30 * 20;
    const c = thinkAutopilot(w).find((q) => q.type === 'setRudder');
    expect(c?.type === 'setRudder' && Math.sign(c.value)).toBe(Math.sign(Math.sin(at.a + Math.PI - me.headingRad)));
    applyCommand(w, { type: 'setRudder', shipId: me.id, value: -1 });
    expect(thinkAutopilot(w)).toEqual([]);
  });

  it('a gun breaks it: a find by the shore, on his chart', () => {
    sing(200);
    w.events = [{ type: 'gunFired', shipId: me.id } as World['events'][number]];
    stepSirens(w);
    expect(w.events.some((e) => e.type === 'sirensGone' && e.why === 'gun' && e.shipId === me.id)).toBe(true);
    expect(w.happenings!.at(-1)!.kind).toBe('flotsam');
    expect(w.happenings!.at(-1)!.seenBy).toEqual([me.id]);
    expect(w.sirens!.now).toBeUndefined();
  });

  it('he who sails through it is paid too; a short look in is not enough', () => {
    for (const [seconds, why] of [[5, undefined], [SIRENS.holdSeconds + 1, 'held']] as const) {
      const at = sing(300);
      for (let i = 0; i < seconds; i++) second();
      Object.assign(me, { x: at.x + Math.cos(at.a) * 600, y: at.y + Math.sin(at.a) * 600 });
      second(2);
      const e = w.events.find((q) => q.type === 'sirensGone');
      expect(e?.type === 'sirensGone' ? e.why : undefined).toBe(why);
    }
  });

  it('on the rocks: a leak and no find', () => {
    sing(120);
    me.aground = true;
    second();
    expect(w.events.some((e) => e.type === 'sirensGone' && e.why === 'rocks')).toBe(true);
    expect(me.wounds?.leak).toBe(SIRENS.leak);
    expect(w.happenings ?? []).toHaveLength(0);
  });

  it('the dawn sends them home', () => {
    sing(900);
    w.daylight = { startS: DAYLIGHT.dayLengthS * 0.3 };
    second();
    expect(w.events[0]).toMatchObject({ type: 'sirensGone', why: 'dawn' });
  });
});
