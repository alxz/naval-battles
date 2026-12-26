import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../sim/types';
import { ICONS } from './boardingIcons';
import { boardingToast } from './boardingUi';
import { PASSING_TITLES } from './messageLog';
import { WORDS_MAX, shortMessage, shownInFight, shownWhole } from './shortMessage';

const m = (title: string, line = '', good = true): { title: string; line: string; good: boolean } => ({ title, line, good });

describe('MOB-1: short messages', () => {
  it('the port fee: how long you are safe and what it cost', () => {
    expect(shortMessage(m('PORT FEE: 60 GOLD', 'SAN JUAN: FREE IN AND OUT FOR 5 MIN'))).toEqual({ icon: 'shield', words: 'SAFE 5 MIN', value: { icon: 'coin', text: '-60', good: false } });
  });
  it('gold comes in with a plus and goes out with a minus', () => {
    expect(shortMessage(m('PRIZE SOLD!', '+1240 GOLD IN SAN JUAN')).value).toEqual({ icon: 'coin', text: '+1240', good: true });
    expect(shortMessage(m('RANSOM PAID!', '+300 GOLD, THE SHIPS PART')).value?.text).toBe('+300');
    expect(shortMessage(m('RANSOM PAID', '-300 GOLD, THE SHIPS PART', false)).value?.text).toBe('-300');
    expect(shortMessage(m('ON CREDIT: 90 GOLD', 'YOU OWE THE CROWN 90', false)).value?.text).toBe('-90');
  });
  it('men lost before gold; a lookout tells how far', () => {
    expect(shortMessage(m('BOARDING WON!', 'YOU LOST 12 MEN, THEY LOST 31'))).toEqual({ icon: 'swords', words: 'BOARDING WON', value: { icon: 'man', text: '-12', good: false } });
    expect(shortMessage(m('CUBA SOUTH TAKEN', 'Lost 7 of 30 men; 23 hold it; plunder 200 gold'))).toMatchObject({ words: 'VILLAGE TAKEN', value: { text: '-7' } });
    expect(shortMessage(m('LOOKOUT', 'A WATERSPOUT, AHEAD, 900 M! KEEP CLEAR', false))).toMatchObject({ words: 'WATERSPOUT!', value: { icon: null, text: '900 M' } });
  });
  it('a real event of the sim goes through', () => {
    const e = { type: 'rescued', byShipId: 1, men: 6 } as unknown as SimEvent;
    expect(shortMessage(boardingToast(e, 1)!)).toEqual({ icon: 'man', words: 'MEN RESCUED', value: { icon: 'man', text: '+6', good: true } });
  });
  it('every title gets a picture that exists and few letters, the unknown ones too', () => {
    for (const t of [...PASSING_TITLES, 'THE MEN IN THE BOAT KNOW YOU', 'GONAVE SOUTH UNDER ATTACK', 'THE CROWN OF ENGLAND IS YOUR ENEMY', 'SOMETHING ENTIRELY NEW AND VERY LONG INDEED']) {
      const s = shortMessage(m(t, 'A LONG LINE OF WORDS, AND MORE', false));
      expect(ICONS[s.icon], t).toBeDefined();
      expect(s.words.length, t).toBeGreaterThan(1);
      expect(s.words.length, t).toBeLessThanOrEqual(WORDS_MAX);
    }
  });
  it('a fight shows danger and boarding, not trade; the first lesson is shown whole', () => {
    expect(shownInFight(m('PRIZE SOLD!'))).toBe(false);
    expect(shownInFight(m('BOARDERS REPELLED!'))).toBe(true);
    expect(shownInFight(m('LOOKOUT', '', false))).toBe(true);
    expect(shownWhole(m('YOUR CAREER BEGINS'))).toBe(true);
    expect(shownWhole(m('RAIN'))).toBe(false);
  });
});
