import { describe, expect, it } from 'vitest';
import viewJson from '../data/view.json';
import { newScreenMode, screenLook, stepScreenMode } from './screenMode';

const R = { enterM: 450, leaveM: 600, quietSeconds: 8 };
const far = { foeM: Infinity, danger: false };

describe('MOB-1: the mode of a touch screen', () => {
  it('a quiet sea at the start; an enemy inside 450 m starts a fight at once', () => {
    const s = newScreenMode();
    expect(stepScreenMode(s, far, 0, R)).toBe('sail');
    expect(stepScreenMode(s, { foeM: 451, danger: false }, 1, R)).toBe('sail');
    expect(stepScreenMode(s, { foeM: 450, danger: false }, 2, R)).toBe('fight');
  });
  it('between the two borders the fight goes on, so the screen does not flicker', () => {
    const s = newScreenMode();
    stepScreenMode(s, { foeM: 440, danger: false }, 0, R);
    for (let t = 1; t < 60; t++) expect(stepScreenMode(s, { foeM: t % 2 ? 590 : 460, danger: false }, t, R)).toBe('fight');
  });
  it('it ends 8 s after the last enemy went beyond 600 m', () => {
    const s = newScreenMode();
    stepScreenMode(s, { foeM: 300, danger: false }, 10, R);
    expect(stepScreenMode(s, { foeM: 601, danger: false }, 17.9, R)).toBe('fight');
    expect(stepScreenMode(s, { foeM: 601, danger: false }, 18, R)).toBe('sail');
  });
  it('aiming, loading guns or a shore gun are a fight without any ship', () => {
    const s = newScreenMode();
    expect(stepScreenMode(s, { foeM: Infinity, danger: true }, 5, R)).toBe('fight');
    expect(stepScreenMode(s, far, 12, R)).toBe('fight');
    expect(stepScreenMode(s, far, 13, R)).toBe('sail');
  });
  it('the numbers of the game make sense', () => {
    expect(viewJson.screenMode.leaveM).toBeGreaterThan(viewJson.screenMode.enterM);
    expect(viewJson.screenMode.enterM).toBeGreaterThan(212); // the guns must be there before they reach
  });
  it('what stands on the screen: the guns only in a fight, a small map there on a phone, no tools under the round button', () => {
    expect(screenLook('sail', true, false)).toEqual({ guns: false, tools: true, map: 'plain', padAlpha: 0.5 });
    expect(screenLook('sail', true, true).tools).toBe(false);
    expect(screenLook('fight', true, false)).toEqual({ guns: true, tools: false, map: 'small', padAlpha: 1 });
    expect(screenLook('fight', false, false).map).toBe('plain');
  });
});
