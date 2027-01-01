// MOB-1 (your wish 26 Dec: few words, big and clear): a message on a touch screen is a picture, up to three words and a number. The full words
// stay in the message itself (a tap opens them) and in the log. Pure: no Phaser (scenes/ShortLine.ts and scenes/PhoneLog.ts draw it).
import type { IconKey } from './boardingIcons';
import type { ShipToast } from './boardingUi';
import { lang, shown } from './lang';

export interface ShortMessage {
  icon: IconKey;
  words: string;
  /** A number with its own picture: gold, men, or metres and seconds (no picture). */
  value: { icon: IconKey | null; text: string; good: boolean } | null;
}

/** Titles that say too little, too much, or need a picture of their own. The rest keep their title. */
const TABLE: Record<string, readonly [IconKey, string]> = {
  'SAIL!': ['eye', 'SAIL! DICE OFF'], // FUN-1
  'THE BOY IS ASHORE': ['check', 'BOY ASHORE'],
  'THE SHIP\'S RAT': ['coin', 'THE RAT FOUND'],
  'SINGING IN THE DARK': ['eye', 'SIRENS NEAR'], // FUN-2
  'THE SIRENS SING': ['cross', 'TAKE THE WHEEL!'],
  'THE SONG IS OVER': ['check', 'SONG IS OVER'],
  'THE SONG IS BROKEN': ['check', 'A FIND ASHORE'],
  'TWO BLUE LIGHTS': ['check', 'A GOOD SIGN'],
  'ONE BLUE LIGHT!': ['sail', 'FURL SAILS! 30 S'],
  'LIGHTNING!': ['check', 'IT MISSED US'],
  'LIGHTNING ASTERN': ['check', 'IT MISSED US'],
  'STRUCK BY LIGHTNING!': ['cross', 'LIGHTNING HIT!'],
  'LETTER DELIVERED': ['paper', 'LETTER GIVEN'],
  'A LETTER ON BOARD': ['paper', 'A LETTER'],
  'THE LETTER IS OLD': ['paper', 'LETTER TOO OLD'],
  'THE LOST BROTHER': ['eye', 'SMOKE ON BEACH'],
  'THE BROTHER IS FOUND!': ['man', 'BROTHER FOUND'],
  'THE BEACH IS EMPTY': ['cross', 'BEACH IS EMPTY'],
  'DARK PATCHES AHEAD!': ['cross', 'TURN AWAY! 20 S'], // HYD-1
  'THE HYDRA!': ['cross', 'HYDRA! KEEP MOVING'],
  'A HEAD IS OFF!': ['axe', 'A HEAD IS OFF!'],
  'IT GROWS AGAIN!': ['cross', 'A HEAD GREW'],
  'THE HYDRA SINKS!': ['coin', 'HYDRA SINKS!'],
  'THE HYDRA DIVES': ['check', 'SHE IS GONE'],
  'NIGHT FALLS': ['eye', 'NIGHT'],
  DAWN: ['eye', 'DAWN'],
  SQUALL: ['sail', 'SQUALL: LESS SAIL'],
  RAIN: ['sail', 'RAIN'],
  SNOW: ['sail', 'SNOW'],
  BOSUN: ['sail', 'SAILS SPLIT!'],
  'WATERSPOUT!': ['cross', 'WATERSPOUT!'],
  'MEN RESCUED!': ['man', 'MEN RESCUED'],
  CASTAWAYS: ['man', 'CASTAWAYS'],
  'HELP CALLED!': ['flag', 'FRIENDS COME'],
  'NO FRIENDS NEAR': ['cross', 'NO FRIENDS NEAR'],
  'NO ENEMY IN SIGHT': ['cross', 'NO ENEMY'],
  'PIRATES ONLY!': ['cross', 'GO AWAY!'],
  'WANTED!': ['cross', 'WANTED!'],
  'NO GOLD FOR THE FEE': ['coin', 'NO GOLD'],
  'NO GOLD FOR REPAIR': ['coin', 'NO GOLD'],
  'DEBT PAID': ['coin', 'DEBT PAID'],
  'PRIZE SOLD!': ['coin', 'PRIZE SOLD'],
  'LAND AHEAD!': ['anchor', 'ROUND THE LAND'],
  'ENEMY IN SIGHT': ['eye', 'ENEMY!'],
  'BEARING AWAY!': ['sail', 'WE TURN AWAY'],
  'ALARM!': ['cross', 'ALARM!'],
  'CLEAR FOR ACTION!': ['swords', 'WE ATTACK'],
  'BREAK OFF!': ['hull', 'BREAK OFF!'],
  'SHE IS OURS FOR THE TAKING': ['swords', 'BOARD HER!'],
  'THE GUNS ARE SILENT': ['check', 'GUNS SILENT'],
  'WE LET HER BE': ['exit', 'LET HER GO'],
  'ALL CLEAR': ['check', 'ALL CLEAR'],
  'SHE IS STILL THERE': ['eye', 'STILL THERE'],
  'DANGER ON THE WAY': ['anchor', 'GOING ROUND'],
  'AGROUND AGAIN!': ['cross', 'TAKE THE HELM'],
  'NO WAY ROUND!': ['cross', 'TAKE THE HELM'],
  'BOARDING REPELLED!': ['shield', 'THROWN BACK'],
  'BOARDERS REPELLED!': ['shield', 'WE HELD!'],
  'BOARDING WON!': ['swords', 'BOARDING WON'],
  'BOARDED!': ['swords', 'BOARDED!'],
  'ROPES CUT!': ['axe', 'ROPES CUT'],
  'CAST OFF': ['exit', 'CAST OFF'],
  'THEY CAST OFF!': ['exit', 'THEY LEFT'],
  'RANSOM PAID!': ['coin', 'RANSOM'],
  'RANSOM PAID': ['coin', 'RANSOM'],
  'A TREASURE MAP': ['paper', 'TREASURE MAP'],
  'TREASURE!': ['coin', 'TREASURE!'],
  'AN EMPTY HOLE': ['cross', 'EMPTY HOLE'],
  'A LETTER IN A BOTTLE': ['paper', 'A LETTER'],
  'THE PARTY IS ASHORE': ['axe', 'DIGGING: HOLD'],
  'THE DIVERS ARE DOWN': ['anchor', 'DIVING: HOLD'],
  'DIGGING STOPPED': ['cross', 'DIG STOPPED'],
  'DIVING STOPPED': ['cross', 'DIVE STOPPED'],
  'CAREFUL, CAPTAIN!': ['cross', 'CAREFUL!'],
  'YOU WERE SEEN': ['eye', 'YOU WERE SEEN'],
  'NOBODY WILL TELL': ['check', 'NOBODY SAW'],
  'THE MEN IN THE BOAT KNOW YOU': ['eye', 'THEY KNOW YOU'],
  'GUN HIT': ['ball', 'GUN HIT'],
  'GUN SILENCED': ['check', 'GUN SILENCED'],
  'GOAL DONE': ['check', 'GOAL DONE'],
  'GOAL LOST': ['cross', 'GOAL LOST'],
  'A NEW GOAL': ['goal', 'NEW GOAL'],
  'THE GOAL IS A PAID JOB NOW': ['goal', 'NEW GOAL'], // FIX-2
  GOAL: ['goal', 'GOAL'],
  'A NEW SHIP': ['hull', 'A NEW SHIP'],
  'BOATS BACK': ['man', 'BOATS BACK'],
};

/** The endings of titles that begin with a name. */
const ENDINGS: readonly (readonly [string, IconKey, string])[] = [
  [' FIRES ON YOU', 'ball', 'VILLAGE FIRES!'],
  [' UNDER ATTACK', 'swords', 'YOUR VILLAGE!'],
  [' FIGHTING', 'swords', 'VILLAGE FIGHTS'],
  [' TERMS TAKEN', 'flag', 'TERMS TAKEN'], // FIX-2 (before the next one)
  [' TAKEN', 'flag', 'VILLAGE TAKEN'],
  [' LOST', 'cross', 'VILLAGE LOST'],
  [' HELD', 'shield', 'VILLAGE HELD'],
  [': YOUR VILLAGE', 'flag', 'YOUR VILLAGE'],
  [': TERMS ACCEPTED', 'flag', 'TERMS TAKEN'],
  [': NO ANSWER', 'swords', 'NO TERMS'],
  [': NO TERMS', 'swords', 'NO TERMS'],
  [' YOUR ENEMY', 'cross', 'NEW ENEMY!'],
  [' LOST YOU', 'check', 'THEY LOST YOU'],
];

const COST = /^(PORT FEE|ON CREDIT|RANSOM PAID$|BOATS BACK)/;

function valueOf(title: string, line: string): ShortMessage['value'] {
  const men = /(?:YOU LOST|\bLOST) (\d+)|(\d+) MEN LOST/.exec(line);
  if (men) return { icon: 'man', text: `-${men[1] ?? men[2]}`, good: false };
  const gold = /(\d+) GOLD/.exec(title) ?? /(\d+) GOLD/.exec(line);
  if (gold && gold[1] !== '0') return { icon: 'coin', text: `${COST.test(title) ? '-' : '+'}${gold[1]}`, good: !COST.test(title) };
  const more = /(\d+) (?:SURVIVORS|MEN JOIN)/.exec(line);
  if (more) return { icon: 'man', text: `+${more[1]}`, good: true };
  const far = /(\d+) M\b/.exec(line);
  if (far && title === 'LOOKOUT') return { icon: null, text: `${far[1]} M`, good: true };
  const hold = /^(\d+) SECONDS/.exec(line);
  if (hold) return { icon: null, text: `${hold[1]} S`, good: true };
  return null;
}

/** Up to `max` letters, whole words. */
function cut(words: string, max: number): string {
  if (words.length <= max) return words;
  const at = words.lastIndexOf(' ', max);
  return words.slice(0, at > 3 ? at : max).replace(/[,:;. ]+$/, '');
}

export const WORDS_MAX = 18;
const WORDS_MAX_LONG = 22; // Russian and French words are longer

/** The words are in the language of the player (L10N-2a). */
export function shortMessage(m: ShipToast): ShortMessage {
  const s = inEnglish(m);
  return { ...s, words: cut(shown(s.words), lang() === 'en' ? WORDS_MAX : WORDS_MAX_LONG), ...(s.value ? { value: { ...s.value, text: shown(s.value.text) } } : {}) };
}

/** ECO-1a: the bill of the day: the food left, and what the wages cost. */
function upkeepShort(title: string, line: string): ShortMessage | null {
  const less = (icon: IconKey, n: string | undefined): ShortMessage['value'] => (n ? { icon, text: `-${n}`, good: false } : null);
  const shared = /^SHARED: (\d+) GOLD/.exec(title); // ECO-1b
  if (shared) return { icon: 'coin', words: 'SHARED', value: less('coin', shared[1]) };
  if (title.startsWith('MUTINY')) return { icon: 'man', words: 'MUTINY!', value: less('man', /(\d+)/.exec(title)?.[1]) };
  if (title === 'ALL THE PLUNDER IS YOURS') return { icon: 'coin', words: 'CREW IS ANGRY', value: null };
  const day = /^WAGES (\d+) GOLD, FOOD FOR (\d+)/.exec(title);
  if (day) return { icon: 'barrel', words: `FOOD: ${day[2]} DAYS`, value: less('coin', day[1]) };
  if (title.startsWith('WAGES NOT PAID')) return { icon: 'coin', words: 'NO WAGES!', value: less('coin', /(\d+)/.exec(title)?.[1]) };
  if (title.startsWith('WAGES PAID')) return { icon: 'coin', words: 'WAGES PAID', value: less('coin', /(\d+)/.exec(title)?.[1]) };
  if (title.startsWith('NO FOOD')) return { icon: 'barrel', words: 'NO FOOD!', value: less('man', /(\d+)/.exec(title)?.[1]) };
  if (title === 'FOOD FOR 1 DAY ONLY') return { icon: 'barrel', words: 'FOOD: 1 DAY!', value: less('coin', /(\d+) GOLD/.exec(line)?.[1]) };
  if (title === 'THE LAST FOOD IS EATEN') return { icon: 'barrel', words: 'FOOD IS OUT!', value: less('coin', /(\d+) GOLD/.exec(line)?.[1]) };
  if (title.endsWith(' OF THE GUARD LEFT')) return { icon: 'man', words: 'GUARD LEFT!', value: less('man', /(\d+) M[AE]N OF/.exec(title)?.[1]) }; // ECO-1c
  if (title.endsWith(': THE GUARD IS NOT PAID')) return { icon: 'coin', words: 'GUARD UNPAID', value: less('coin', /LACKED (\d+)/.exec(line)?.[1]) };
  if (title.endsWith(' LEFT YOU')) return { icon: 'man', words: 'MEN LEFT!', value: less('man', /(\d+)/.exec(title)?.[1]) };
  return title === 'BREAD FOR ONE DAY' ? { icon: 'barrel', words: 'FREE BREAD', value: null } : null;
}

function inEnglish(m: ShipToast): ShortMessage {
  const title = m.title.toUpperCase();
  const line = m.line.toUpperCase();
  const value = valueOf(title, line);
  const fallback: IconKey = m.good ? 'check' : 'cross';
  const daily = upkeepShort(title, line);
  if (daily) return daily;
  if (title.startsWith('PORT FEE')) return { icon: 'shield', words: `SAFE ${/FOR (\d+) MIN/.exec(line)?.[1] ?? ''} MIN`.replace('SAFE  MIN', 'SAFE'), value };
  if (title.startsWith('CARGO SOLD')) return { icon: 'barrel', words: 'CARGO SOLD', value };
  if (title.startsWith('ON CREDIT')) return { icon: 'coin', words: 'ON CREDIT', value };
  if (title.startsWith('REPELLED AT')) return { icon: 'shield', words: 'THROWN BACK', value };
  if (title === 'LANTERNS') return { icon: 'eye', words: line.startsWith('LIT') ? 'LAMPS LIT' : 'LAMPS OUT', value: null };
  if (title === 'SHIP CLOCK') return { icon: 'eye', words: line, value: null };
  if (title === 'LOOKOUT') return { icon: 'eye', words: line.includes('WATERSPOUT') ? 'WATERSPOUT!' : line.includes('AN X ON THE BEACH') ? 'THE X: DIG HERE' : line.split(',')[0]!, value };
  const known = TABLE[title];
  if (known) return { icon: known[0], words: known[1], value };
  for (const [end, icon, words] of ENDINGS) if (title.endsWith(end)) return { icon, words, value };
  return { icon: fallback, words: title, value };
}

/** In a fight only what matters for the fight gets on the screen: danger and boarding. The rest waits in the log. */
export function shownInFight(m: ShipToast): boolean {
  return !m.good || /BOARD|ROPES|CAST OFF|RANSOM|OURS FOR THE TAKING/.test(m.title.toUpperCase());
}

/** Messages that teach something: a touch screen shows them whole from the start. */
export function shownWhole(m: ShipToast): boolean {
  return m.title === 'YOUR CAREER BEGINS';
}
