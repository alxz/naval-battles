import { describe, expect, it } from 'vitest';
import { ABOUT, creditLine } from './about';

describe('about', () => {
  it('names the game and its author', () => {
    expect(ABOUT.title).toBe('Cane, Salt & Gunpowder');
    expect(creditLine()).toBe('Cane, Salt & Gunpowder - by AZap (lexdev101@gmail.com)');
  });
});
