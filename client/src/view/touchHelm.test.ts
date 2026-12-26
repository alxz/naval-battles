import { describe, expect, it } from 'vitest';
import { holdDoes, tapDoes } from './touchHelm';

describe('MOB-2: a finger on the sea and the course', () => {
  it('a tap never steers', () => {
    expect(tapDoes('sail', false)).toBe('nothing');
    expect(tapDoes('sail', true)).toBe('aim');
    expect(tapDoes('fight', false)).toBe('aim');
    expect(tapDoes('fight', true)).toBe('aim');
  });
  it('a hold steers on a quiet sea only, never toward an enemy', () => {
    expect(holdDoes('sail', false, false, Infinity, 4)).toBe('course');
    expect(holdDoes('sail', true, false, Infinity, 4)).toBe('nothing');
    expect(holdDoes('fight', false, false, Infinity, 4)).toBe('nothing');
    expect(holdDoes('fight', true, true, 1, 4)).toBe('nothing');
  });
  it('a way laid on the chart is left only by a second hold', () => {
    expect(holdDoes('sail', false, true, Infinity, 4)).toBe('ask');
    expect(holdDoes('sail', false, true, 2, 4)).toBe('course');
    expect(holdDoes('sail', false, true, 5, 4)).toBe('ask');
  });
});
