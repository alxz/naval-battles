// MOB-3: how you like your touch screen: how much the gunners help, which hand holds the guns, how big the buttons are. Kept in the browser.
// Pure: a storage that refuses gives the usual setup.

/** FULL: the bosun aims and fires. AIM: the game aims, you shift the aim and fire. MANUAL: you aim with a tap on the sea, a button for every side. */
export type HelpLevel = 'full' | 'aim' | 'manual';

export interface TouchSetup {
  help: HelpLevel;
  hand: 'right' | 'left'; // the hand of the guns; 'left': the two crosses change places
  size: 'normal' | 'big';
}

export const USUAL_SETUP: TouchSetup = { help: 'aim', hand: 'right', size: 'normal' };
/** A big button is this many times the usual one. */
export const BIG_BUTTONS = 1.2;
const KEY = 'naval.touch';
let current: TouchSetup | null = null;

/** Whatever was stored, only what makes sense comes out. */
export function cleanSetup(raw: unknown): TouchSetup {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    help: r.help === 'full' || r.help === 'manual' ? r.help : 'aim',
    hand: r.hand === 'left' ? 'left' : 'right',
    size: r.size === 'big' ? 'big' : 'normal',
  };
}

export function touchSetup(): TouchSetup {
  if (current) return current;
  let raw: unknown = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    raw = null;
  }
  current = cleanSetup(raw);
  return current;
}

export function changeSetup(part: Partial<TouchSetup>): TouchSetup {
  current = { ...touchSetup(), ...part };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // kept in memory only
  }
  return current;
}
