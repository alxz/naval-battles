import { describe, expect, it } from 'vitest';
import { actionWord } from './actionWord';
import type { BoardHint } from './boardingUi';
import { digHintLine } from '../sim/treasure';

const hint = (label: string, o: Partial<BoardHint> = {}): BoardHint => ({ targetId: 1, gapM: 5, speedMps: 0, struck: false, reason: 'ok', label, ...o });

describe('MOB-1: one word for the round button', () => {
  it('nothing to do, or not yet: no button', () => {
    expect(actionWord(null)).toBeNull();
    expect(actionWord(hint('SLOW DOWN', { reason: 'fast' }))).toBeNull();
  });
  it('boarding, with a red ring when the men are few', () => {
    expect(actionWord(hint('BOARD BRIGANTINE'))).toEqual({ icon: 'swords', word: 'BOARD|ship', note: '', warn: false });
    expect(actionWord(hint('BOARD SLOOP (FEW MEN!)'))).toMatchObject({ word: 'BOARD|ship', note: 'FEW MEN!', warn: true });
    expect(actionWord(hint('BOARD SLOOP (STRUCK)', { struck: true }))).toMatchObject({ note: 'STRUCK', warn: false });
  });
  it('a village, the boats, a hole to dig, a wreck', () => {
    expect(actionWord(hint('LAND AT GONAVE SOUTH'))?.word).toBe('LAND');
    expect(actionWord(hint('VISIT CUBA SOUTH: 40 GOLD, AMMO'))?.word).toBe('VISIT');
    expect(actionWord(hint('BOATS: PULL HER OFF'))?.word).toBe('BOATS');
    expect(actionWord(hint(digHintLine({ reason: 'ok', name: 'THE X' }, true)))?.word).toBe('DIG');
    expect(actionWord(hint(digHintLine({ reason: 'wreck', name: 'GALLEON' }, true)))?.word).toBe('DIVE');
  });
});
