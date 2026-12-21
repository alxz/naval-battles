import { describe, expect, it } from 'vitest';
import { clickIntent } from './clickIntent';
import { autoNote } from './helmNotes';

describe('HC-1: what a click means', () => {
  it('open sea steers', () => expect(clickIntent(null, null)).toBe('course'));
  it('a friend is never fired at by a click', () => expect(clickIntent({ kind: 'ally', id: 2, x: 0, y: 0 }, 'ok')).toBe('courseToTarget'));
  it('an enemy the guns reach is fired at, also while they reload', () => {
    expect(clickIntent({ kind: 'foe', id: 3, x: 0, y: 0 }, 'ok')).toBe('fire');
    expect(clickIntent({ kind: 'foe', id: 3, x: 0, y: 0 }, 'reload')).toBe('fire');
    expect(clickIntent({ kind: 'thing', x: 0, y: 0 }, 'crew')).toBe('fire');
  });
  it('an enemy out of the arc or range: close in', () => {
    expect(clickIntent({ kind: 'foe', id: 3, x: 0, y: 0 }, 'arc')).toBe('courseToTarget');
    expect(clickIntent({ kind: 'thing', x: 0, y: 0 }, 'range')).toBe('courseToTarget');
  });
});

describe('HC-1: the course note', () => {
  it('shows the course as a compass bearing', () => {
    expect(autoNote(true, false, -Math.PI / 2)).toBe('COURSE 000');
    expect(autoNote(true, false, 0)).toBe('COURSE 090');
    expect(autoNote(true, true, Math.PI)).toBe('COURSE 270  HEADWIND - TACKING');
    expect(autoNote(true, false)).toBe('AUTO');
  });
});
