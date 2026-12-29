// MOB-1: the one thing to do here as a big round button on a touch screen: a picture and one word. Pure: no Phaser (scenes/ActionButton.ts draws it).
import type { BoardHint } from './boardingUi';
import type { IconKey } from './boardingIcons';

export interface ActionWord {
  icon: IconKey;
  word: string;
  /** A small second line, '' = none. */
  note: string;
  /** Something is wrong with it (few men): a red ring. */
  warn: boolean;
}

/** The words of a hint (view/boardingUi.ts, villageUi.ts, sim/treasure.ts) for the button. Only a hint you can act on now gets one. */
export function actionWord(hint: BoardHint | null): ActionWord | null {
  if (!hint || hint.reason !== 'ok') return null;
  const l = hint.label;
  if (l.startsWith('BOARD ')) return { icon: 'swords', word: 'BOARD|ship', note: hint.struck ? 'STRUCK' : l.includes('FEW MEN') ? 'FEW MEN!' : '', warn: l.includes('FEW MEN') };
  if (l.startsWith('LAND ')) return { icon: 'flag', word: 'LAND', note: '', warn: false };
  if (l.startsWith('VISIT ')) return { icon: 'flag', word: 'VISIT', note: 'YOURS', warn: false };
  if (l.startsWith('BOATS')) return { icon: 'rope', word: 'BOATS', note: '', warn: false };
  if (l.includes('DIVE ')) return { icon: 'anchor', word: 'DIVE', note: '', warn: false };
  if (l.includes('DIG ')) return { icon: 'axe', word: 'DIG', note: '', warn: false };
  return { icon: 'check', word: 'DO IT', note: '', warn: false };
}

/** In the safe water of a port with nothing else to do: her card. */
export const PORT_ACTION: ActionWord = { icon: 'anchor', word: 'PORT', note: '', warn: false };
