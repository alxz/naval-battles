import { describe, expect, it } from 'vitest';
import { boatsFor, figuresFor } from './battlePicture';

describe('VIL-5: the village picture numbers', () => {
  it('figures: none for nobody, one for one man, four men a figure, ten at most', () => {
    expect(figuresFor(0)).toBe(0);
    expect(figuresFor(1)).toBe(1);
    expect(figuresFor(4)).toBe(1);
    expect(figuresFor(5)).toBe(2);
    expect(figuresFor(40)).toBe(10);
    expect(figuresFor(500)).toBe(10);
  });
  it('boats: two to four by the size of the party', () => {
    expect(boatsFor(3)).toBe(2);
    expect(boatsFor(24)).toBe(2);
    expect(boatsFor(25)).toBe(3);
    expect(boatsFor(37)).toBe(4);
    expect(boatsFor(200)).toBe(4);
  });
});
