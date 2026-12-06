import { describe, expect, it } from 'vitest';
import { BOW_ON_SCREEN_RAD, halfDiagonal, rotate, screenToWorld, turnAngle, worldToScreen } from './worldTurn';

describe('worldTurn', () => {
  it('does not turn when the mode is off', () => {
    expect(turnAngle(false, 1.2)).toBe(0);
  });

  it('turns the world so that the bow points north-east on the screen', () => {
    for (const heading of [0, 1, 2.5, -2, 4]) {
      const turn = turnAngle(true, heading);
      const bow = rotate({ x: Math.cos(heading), y: Math.sin(heading) }, turn);
      expect(bow.x).toBeCloseTo(Math.cos(BOW_ON_SCREEN_RAD), 9);
      expect(bow.y).toBeCloseTo(Math.sin(BOW_ON_SCREEN_RAD), 9);
    }
    expect(Math.cos(BOW_ON_SCREEN_RAD)).toBeGreaterThan(0); // east
    expect(Math.sin(BOW_ON_SCREEN_RAD)).toBeLessThan(0); // north (y points south)
  });

  it('puts the centre of the view in the middle of the screen', () => {
    const p = worldToScreen({ x: 500, y: -200 }, { x: 500, y: -200 }, 2, 1.1, 640, 360);
    expect(p.x).toBeCloseTo(320, 9);
    expect(p.y).toBeCloseTo(180, 9);
  });

  it('without a turn a point east of the centre is right of it', () => {
    const p = worldToScreen({ x: 110, y: 50 }, { x: 100, y: 50 }, 2, 0, 640, 360);
    expect(p.x).toBeCloseTo(340, 9);
    expect(p.y).toBeCloseTo(180, 9);
  });

  it('a quarter turn (clockwise) sends east to south', () => {
    const p = worldToScreen({ x: 110, y: 50 }, { x: 100, y: 50 }, 2, Math.PI / 2, 640, 360);
    expect(p.x).toBeCloseTo(320, 9);
    expect(p.y).toBeCloseTo(200, 9);
  });

  it('screenToWorld is the inverse of worldToScreen', () => {
    const centre = { x: -1234, y: 567 };
    const world = { x: -1100, y: 640 };
    const turn = 2.3;
    const back = screenToWorld(worldToScreen(world, centre, 1.5, turn, 800, 400), centre, 1.5, turn, 800, 400);
    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.y).toBeCloseTo(world.y, 6);
  });

  it('half the diagonal of a 640 x 360 screen', () => {
    expect(halfDiagonal(640, 360)).toBeCloseTo(Math.sqrt(640 * 640 + 360 * 360) / 2, 9);
  });
});
