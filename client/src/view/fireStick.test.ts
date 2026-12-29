import { afterEach, describe, expect, it } from 'vitest';
import { bosunFires, clampLength, dragShift, knobAt, nextTarget, stickState, stickWord } from './fireStick';
import { freeSea } from './fightCamera';
import { actionButton, cornerTools, crossRects, hudLayout, menuButton, overlaps, stickRects } from './hudLayout';
import type { Rect } from './hudLayout';
import { changeSetup, cleanSetup, USUAL_SETUP } from './touchSetup';

describe('MOB-3: the fire joystick', () => {
  it('the finger shifts the aim the way it goes on the screen, also when the view is turned', () => {
    expect(dragShift({ x: 0, y: 0 }, 20, 0, 40, 40, 0)).toEqual({ x: 20, y: 0 });
    const t = dragShift({ x: 0, y: 0 }, 20, 0, 40, 40, 0.7);
    const k = knobAt(t, 40, 10, 0.7);
    expect(k.x).toBeCloseTo(5);
    expect(k.y).toBeCloseTo(0);
  });
  it('a second touch goes on from the shift that stayed, never past the longest one', () => {
    const a = dragShift({ x: 0, y: 0 }, 10, 0, 40, 40, 0);
    expect(dragShift(a, 0, 10, 40, 40, 0)).toEqual({ x: 10, y: 10 });
    const far = dragShift(a, 400, 0, 40, 40, 0);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(40);
    expect(clampLength({ x: 0, y: 0 }, 5)).toEqual({ x: 0, y: 0 });
  });
  it('the word on the knob is one short word', () => {
    expect(stickWord(stickState(true, 'ok', 0.2), 0)).toBe('FIRE|stick');
    expect(stickState(true, 'ok', 1)).toBe('settled');
    expect(stickWord(stickState(true, 'arc', 1), 0)).toBe('TURN|stick');
    expect(stickWord(stickState(true, 'range', 1), 0)).toBe('FAR|stick');
    expect(stickWord(stickState(true, 'reload', 1), 11.2)).toBe('12');
    expect(stickWord(stickState(false, 'ok', 1), 0)).toBe('AIM|stick');
  });
  it('NEXT goes round the enemies, the nearest first', () => {
    const foes = [{ id: 7, m: 300 }, { id: 5, m: 100 }, { id: 6, m: 200 }];
    expect(nextTarget(foes, null)).toBe(5);
    expect(nextTarget(foes, 5)).toBe(6);
    expect(nextTarget(foes, 7)).toBe(5);
    expect(nextTarget([], 5)).toBeNull();
  });
  it('FULL: the bosun waits for settled guns, half a side, no finger and a clear line', () => {
    expect(bosunFires('settled', 2, 4, false, true)).toBe(true);
    expect(bosunFires('settled', 1, 4, false, true)).toBe(false);
    expect(bosunFires('hasty', 4, 4, false, true)).toBe(false);
    expect(bosunFires('settled', 4, 4, true, true)).toBe(false);
    expect(bosunFires('settled', 4, 4, false, false)).toBe(false);
  });
});

describe('MOB-3: the places of the joystick', () => {
  afterEach(() => void changeSetup(USUAL_SETUP));
  const inside = (r: Rect, w: number, h: number): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
  for (const [w, h] of [[507, 234], [440, 247], [633, 292], [590, 410]] as const)
    for (const hand of ['right', 'left'] as const)
      for (const size of ['normal', 'big'] as const)
        it(`${w} x ${h} ${hand} ${size}: on the screen, clear of everything`, () => {
          changeSetup({ hand, size });
          const l = hudLayout(w, h, true);
          const { move } = crossRects(w, h);
          const s = stickRects(w, h);
          const all: Rect[] = [move, s.stick, s.ammo, s.next, l.ship, l.minimap, l.target, menuButton(w, h), actionButton(w, h, true)];
          for (const r of all) expect(inside(r, w, h), JSON.stringify(r)).toBe(true);
          all.forEach((a, i) => all.slice(i + 1).forEach((b, j) => expect(overlaps(a, b), `${i} ${i + 1 + j}`).toBe(false)));
          const tools = cornerTools(w, h);
          for (const r of [tools.clock, tools.spyglass, actionButton(w, h, false)]) {
            expect(inside(r, w, h)).toBe(true);
            expect(overlaps(r, move)).toBe(false);
          }
          expect(s.stick.x > move.x).toBe(hand === 'right');
          expect(freeSea(w, h).w).toBeGreaterThan(150);
          expect(actionButton(w, h, true).w).toBeGreaterThanOrEqual(27);
        });
});

describe('MOB-3: the setup of a touch screen', () => {
  it('a damaged or empty store gives the usual one: AIM, the right hand, normal buttons', () => {
    expect(cleanSetup(null)).toEqual(USUAL_SETUP);
    expect(cleanSetup({ help: 'magic', hand: 3, size: 'huge' })).toEqual(USUAL_SETUP);
    expect(cleanSetup({ help: 'full', hand: 'left', size: 'big' })).toEqual({ help: 'full', hand: 'left', size: 'big' });
  });
});
