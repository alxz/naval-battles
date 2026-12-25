// M4e-3 (your test 5 Dec: "I could not pick up the boat"): the hull gap rule, the lost boat, the hints.
import { describe, expect, it } from 'vitest';
import { BOARDING, crewCap, LIFEBOAT, SHIP_CLASSES } from './data';
import { boatGap, canPickUp, stepLifeboats } from './lifeboat';
import { boatHint, boardHint } from '../view/boardingUi';
import type { ShipState, World } from './types';

function shipOf(id: number, shipClass: string, x: number, y: number, more: Partial<ShipState> = {}): ShipState {
  return { id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false, ...more };
}
function worldOf(ships: ShipState[]): World {
  return { tick: 0, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships, balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
}
const sloop = SHIP_CLASSES['sloop']!;

describe('M4e-3 lifeboats', () => {
  it('the gap is measured from the hull: 0 under it, beside the bow it counts from the bow', () => {
    const s = shipOf(1, 'sloop', 0, 0);
    expect(boatGap(s, 5, 0)).toBe(0);
    expect(boatGap(s, sloop.length / 2 + 10, 0)).toBeCloseTo(10);
    expect(boatGap(s, 0, sloop.beam / 2 + 12)).toBeCloseTo(12);
  });
  it('a boat by the bow (40 m from the centre of a sloop) is taken now; one too far, or a ship too fast, is not', () => {
    const boat = { fromId: 9, x: sloop.length / 2 + 10, y: 0, men: 5, seconds: 0 };
    expect(canPickUp(shipOf(1, 'sloop', 0, 0, { crew: 20 }), boat)).toBe(true);
    expect(canPickUp(shipOf(1, 'sloop', -40, 0, { crew: 20 }), boat)).toBe(false);
    expect(canPickUp(shipOf(1, 'sloop', 0, 0, { crew: 20, speed: LIFEBOAT.maxSpeedMs + 1 }), boat)).toBe(false);
    expect(canPickUp(shipOf(1, 'sloop', 0, 0, { crew: crewCap('sloop') }), boat)).toBe(false); // no room
  });
  it('an untaken boat leaves a LIFEBOAT LOST event', () => {
    const w = worldOf([]);
    w.lifeboats = [{ fromId: 9, x: 0, y: 0, men: 5, seconds: LIFEBOAT.seconds }];
    stepLifeboats(w, 1);
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'lifeboatLost', shipId: 9, men: 5 }));
    expect(w.events.some((e) => e.type === 'lifeboatLost' && Math.hypot(e.x, e.y) < 1)).toBe(true); // CR-1: where it came ashore
  });
  it('the hint says what to do near a boat: slow down, come alongside, no room', () => {
    const me = shipOf(1, 'sloop', 0, 0, { crew: 20, speed: 10 });
    const w = worldOf([me]);
    w.lifeboats = [{ fromId: 9, x: 0, y: 40, men: 5, seconds: 20 }];
    expect(boatHint(w, me)?.label).toBe(`SLOW DOWN: LIFEBOAT 5 MEN ${LIFEBOAT.seconds - 20} S`);
    me.speed = 3;
    expect(boatHint(w, me)?.label).toContain('ALONGSIDE');
    me.crew = crewCap('sloop');
    expect(boatHint(w, me)?.label).toBe('LIFEBOAT: NO ROOM ABOARD');
    expect(boatHint(w, me)?.reason).not.toBe('ok');
  });
  it('BOARD warns when the crew is below the repel line (x1.4)', () => {
    const me = shipOf(1, 'sloop', 0, 0, { crew: Math.floor(sloop.crew * BOARDING.repelShare * 1.2) });
    const foe = shipOf(2, 'sloop', 0, sloop.beam + 4);
    const w = worldOf([me, foe]);
    expect(boardHint(w, me, false)?.label).toContain('FEW MEN!');
    me.crew = sloop.crew;
    expect(boardHint(w, me, false)?.label).not.toContain('FEW MEN!');
  });
});
