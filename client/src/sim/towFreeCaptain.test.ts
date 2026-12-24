// AG-1: a captain aground may call his own boats.
import { describe, expect, it } from 'vitest';
import { agroundHint } from '../view/boardingUi';
import { createArenaWorld } from './arena';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { DAMAGE, ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { isOpenWater } from './spawn';
import { boatsLeftSeconds, boatsOffered, callBoats, stepTowFree } from './towFree';

const A = DAMAGE.aground;
const offer = Math.round(A.offerSeconds * 30);
const tow = Math.round(A.towSeconds * 30);
const clear = Math.round(A.clearSeconds * 30);

function captain() {
  const w = createArenaWorld(5150, 12);
  const ship = w.ships.find((s) => !s.sunk)!;
  w.bots = w.bots.filter((b) => b.shipId !== ship.id);
  addCaptain(w, ship.id, 'YOU', true);
  const steps = (n: number, aground = true): void => {
    for (let i = 0; i < n; i++) {
      ship.aground = aground;
      stepTowFree(w);
    }
  };
  return { w, ship, steps };
}

describe('AG-1: the captain calls his boats', () => {
  it('the offer comes after offerSeconds aground, and nothing moves without a call', () => {
    const { w, ship, steps } = captain();
    steps(offer - 1);
    expect(boatsOffered(w, ship)).toBe(false);
    steps(1);
    expect(boatsOffered(w, ship)).toBe(true);
    steps(3000);
    expect(w.events.some((e) => e.type === 'towedFree')).toBe(false);
  });

  it('the boats pull for towSeconds, then she lies in open water with sails in and no route', () => {
    const { w, ship, steps } = captain();
    ship.sailLevel = 1;
    steps(offer);
    applyCommand(w, { type: 'setCourse', shipId: ship.id, headingRad: 0 });
    applyCommand(w, { type: 'callBoats', shipId: ship.id });
    expect(boatsLeftSeconds(ship)).toBe(A.towSeconds);
    steps(tow - 1);
    expect(boatsLeftSeconds(ship)).toBe(1);
    steps(1);
    expect(w.events.some((e) => e.type === 'towedFree')).toBe(true);
    expect(isOpenWater(ship.x, ship.y, SHIP_CLASSES[ship.shipClass]!, ISLANDS, WORLD, 10, 20)).toBe(true);
    expect(ship.sailLevel).toBe(0);
    expect(w.routes?.some((r) => r.shipId === ship.id)).toBe(false);
    expect(ship.groundedSteps).toBeUndefined();
    expect(boatsLeftSeconds(ship)).toBeNull();
  });

  it('a short float does not reset the count; clearSeconds afloat does', () => {
    const { ship, steps } = captain();
    steps(offer);
    steps(clear - 1, false);
    steps(1);
    expect(ship.groundedSteps).toBe(offer + 1);
    steps(clear, false);
    expect(ship.groundedSteps).toBeUndefined();
  });

  it('no boats while the men are ashore', () => {
    const { w, ship, steps } = captain();
    steps(offer);
    w.landings = [{ shipId: ship.id, villageId: 1 } as NonNullable<typeof w.landings>[number]];
    expect(boatsOffered(w, ship)).toBe(false);
    expect(callBoats(w, ship)).toBe(false);
  });

  it('a bot gets no offer', () => {
    const w = createArenaWorld(5150, 12);
    const ship = w.ships.find((s) => !s.sunk)!;
    ship.groundedSteps = offer;
    expect(boatsOffered(w, ship)).toBe(false);
  });

  it('the button says what it does, then counts down', () => {
    const { w, ship, steps } = captain();
    steps(offer - 1);
    expect(agroundHint(w, ship, false)).toBeNull();
    steps(1);
    expect(agroundHint(w, ship, false)).toMatchObject({ reason: 'ok', label: 'G BOATS: PULL HER OFF' });
    expect(agroundHint(w, ship, true)!.label).toBe('BOATS: PULL HER OFF');
    callBoats(w, ship);
    steps(30);
    expect(agroundHint(w, ship, false)).toMatchObject({ reason: 'blocked', label: `THE BOATS PULL HER OFF: ${A.towSeconds - 1} S` });
  });
});
