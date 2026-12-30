import { describe, expect, it } from 'vitest';
import page from '../../public/kids-intro/index.html?raw';
import { KIDS_PATH, kidsHash, openGuide } from './kidsGuide';

describe('KID-1: the guide for young sailors', () => {
  it('has a relative address that names the file', () => {
    expect(KIDS_PATH.startsWith('/')).toBe(false);
    expect(KIDS_PATH.endsWith('/index.html')).toBe(true);
  });

  it('is French for a French captain, English for the others', () => {
    expect([kidsHash('en'), kidsHash('ru'), kidsHash('fr')]).toEqual(['', '', '#fr']);
  });

  it('counts only its slides: a style block inside the deck was a tenth page that could not be reached (KID-1a)', () => {
    const slides = page.match(/<section class="slide/g)!.length;
    expect(page).toContain("querySelectorAll(':scope > section')");
    expect(page).not.toContain('slice.call(deck.children)');
    expect(page).toContain(`id="count">1 / ${slides}</div>`);
  });

  it('opens in a new tab and leaves the game where it is', () => {
    const tab = { opener: 'game' as unknown };
    const went: string[] = [];
    openGuide({ open: () => tab, location: { assign: (u) => went.push(u) } }, 'x.html');
    expect(tab.opener).toBeNull();
    expect(went).toEqual([]);
  });

  it('goes there in the same tab when the new one is blocked', () => {
    const went: string[] = [];
    openGuide({ open: () => null, location: { assign: (u) => went.push(u) } }, 'x.html');
    expect(went).toEqual(['x.html']);
  });
});
