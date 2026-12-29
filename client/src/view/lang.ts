// L10N-1: the three languages of the game. English is the language of the code: the English phrase itself is the key of the dictionary, so the code
// stays readable and a phrase without a translation is simply shown in English.
//
//   tr('LOAD FILE')                              the phrase in the language of the player
//   tr('{0} JOBS, {1} SUNK', 3, 5)               {0} {1} are places for numbers and names; a translation may put them in another order
//   tr('BOARD|fight')                            one English word, two meanings: what follows | tells them apart and is never shown
//   shown('YOU LOST 5 MEN')                      (L10N-2a) a finished English text, looked up by its pattern 'YOU LOST {0} MEN'
//   trn('{0} DAY LEFT', '{0} DAYS LEFT', n)      a number: 1 день, 2 дня, 5 дней; {0} is the number
//
// The dictionaries are data/lang/ru.json and fr.json. They are WRITTEN BY tools/extract_ui_strings.cjs from docs/translations: edit them there.
// The language is one for the page: many texts are put together once, when the page loads, so a change of language loads the page again.
// Never use it in sim/ or net/: the rules know no language, and in a LAN game every captain has his own. Pure: no Phaser.
import fr from '../data/lang/fr.json';
import ru from '../data/lang/ru.json';

export type Lang = 'en' | 'ru' | 'fr';
export const LANGS: readonly Lang[] = ['en', 'ru', 'fr'];
/** Each language in its own words: a player who opened the wrong one must find his. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = { en: 'ENGLISH', ru: 'РУССКИЙ', fr: 'FRANÇAIS' };

/** A translation: a phrase, or its forms for numbers (the names of the forms are those of Intl.PluralRules). `n`: which place holds the number, 0 if not said. */
export type Entry = string | { readonly n?: number; readonly one: string; readonly few?: string; readonly many?: string; readonly other?: string };
export type Dictionary = Readonly<Record<string, Entry>>;
export const DICTIONARIES: Readonly<Record<Exclude<Lang, 'en'>, Dictionary>> = { ru, fr };

const KEY = 'csg.lang';
let current: Lang | null = null;
let rules: Intl.PluralRules | null = null;

const isLang = (x: unknown): x is Lang => LANGS.includes(x as Lang);

/** The first language of the browser that the game speaks; else English. */
export function langOfBrowser(wanted: readonly string[]): Lang {
  for (const w of wanted) {
    const short = w.slice(0, 2).toLowerCase();
    if (isLang(short)) return short;
  }
  return 'en';
}

export function lang(): Lang {
  if (current !== null) return current;
  current = 'en';
  if (typeof window === 'undefined') return current; // tests and tools on Node (it has a navigator too, with the language of the computer)
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(KEY);
  } catch {
    // a private window: the language of the browser
  }
  current = isLang(kept) ? kept : langOfBrowser(navigator.languages ?? [navigator.language]);
  return current;
}

/** Keep the choice for the next load of the page. False: this browser keeps nothing, a new load would bring the old language back. */
export function keepLang(next: Lang): boolean {
  try {
    localStorage.setItem(KEY, next);
    return localStorage.getItem(KEY) === next;
  } catch {
    return false;
  }
}

/** For tests only: the page itself is loaded again. */
export function speak(next: Lang | null): void {
  current = next;
  rules = null;
  patterns = null;
  seen.clear();
}

const bare = (key: string): string => key.split('|')[0]!;
const fill = (phrase: string, args: readonly (string | number)[]): string => (args.length === 0 ? phrase : phrase.replace(/\{(\d)\}/g, (all, i: string) => String(args[Number(i)] ?? all)));

function entry(key: string): Entry | undefined {
  const l = lang();
  const found = l === 'en' ? undefined : DICTIONARIES[l][key];
  return found === '' ? undefined : found;
}

/** The phrase in the language of the player. */
export function tr(en: string, ...args: (string | number)[]): string {
  const e = entry(en);
  return fill(typeof e === 'string' ? e : bare(en), args);
}

/** A phrase with a number n as {0}. The key in the dictionary is `many`. */
export function trn(one: string, many: string, n: number, ...args: (string | number)[]): string {
  const e = entry(many);
  return fill(e === undefined ? bare(n === 1 ? one : many) : formOf(e, n), [n, ...args]);
}

function formOf(e: Entry, n: number): string {
  if (typeof e === 'string') return e;
  rules ??= new Intl.PluralRules(lang());
  const form = rules.select(n);
  return (form === 'one' ? e.one : form === 'few' ? e.few : form === 'many' ? e.many : undefined) ?? e.other ?? e.many ?? e.one;
}

// ---------------------------------------------------------------- L10N-2a: a finished English text on its way to the screen

/*
 * The messages of the game stay English inside: the rules that choose a picture or a colour read them, the battle log and the host of a LAN game write
 * them, a kept career holds them. Only when a text is drawn does it become the language of this player: `shown` finds the phrase of the dictionary that
 * the text was made from ("YOU LOST {0} MEN, THEY LOST {1}"), takes the numbers and names out of it and puts them into the translation. A name or a
 * piece inside it is looked up the same way. In English the text comes back as it is.
 */
interface Pattern {
  test: RegExp;
  strict: RegExp; // L10N-4: the same with its own letters in their own case
  hint: string; // its longest run of letters, in capitals: a text without it cannot match
  letters: number; // the more letters of its own, the surer the match
  loud: boolean; // the English phrase is written in capitals
  entry: Entry;
  twin?: Entry; // L10N-3: the same phrase in the other letters: '{0} GOLD' on a button, '{0} gold' in a line
}

let patterns: { exact: Map<string, Entry>; made: Pattern[] } | null = null;
const seen = new Map<string, string>();
const SEEN_MOST = 4000;
const NUMBER = String.raw`([-+~<=]*\d[\d.,:/%+~-]*)`;
const letterCount = (s: string): number => (s.match(/[A-Za-z]/g) ?? []).length;

function build(): { exact: Map<string, Entry>; made: Pattern[] } {
  const exact = new Map<string, Entry>();
  const made: Pattern[] = [];
  const l = lang();
  for (const [key, entry] of Object.entries(l === 'en' ? {} : DICTIONARIES[l])) {
    if (key.includes('|') || entry === '') continue; // a marked word is asked for by tr() only
    const en = key.trim();
    if (!en.includes('{')) {
      if (!exact.has(en)) exact.set(en, entry);
      if (!exact.has(en.toUpperCase())) exact.set(en.toUpperCase(), entry);
      continue;
    }
    const parts = en.split(/\{\d\}/);
    const places = [...en.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1]));
    const letters = letterCount(parts.join(''));
    if (letters === 0) continue;
    // almost no letters of its own ("{0} M"), or a word that counts ("{0} GOLD"): the place takes a number only, or it would swallow every text that ends so
    const place = (no: number): string => (letters < 3 || en === 'YOU {0}' || new RegExp(`\\{${no}\\} (GOLD|MEN|BOW|STERN|SHIPS?|VILLAGES|T|M|KM|S|MIN)\\b`, 'i').test(en) ? NUMBER : '(.*?)');
    const source = parts
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .reduce((a, p, i) => `${a}${places.indexOf(places[i - 1]!) < i - 1 ? `\\k<p${places[i - 1]}>` : `(?<p${places[i - 1]}>${place(places[i - 1]!).slice(1)}`}${p}`);
    const loud = en === en.toUpperCase();
    const other = made.find((p) => p.test.source.toLowerCase() === `^${source}$`.toLowerCase());
    if (other) {
      if (other.loud !== loud) other.twin = entry;
      continue;
    }
    made.push({ loud, test: new RegExp(`^${source}$`, 'is'), strict: new RegExp(`^${source}$`, 's'), hint: parts.reduce((a, p) => (letterCount(p) > letterCount(a) ? p : a), '').trim().toUpperCase(), letters, entry });
  }
  made.sort((a, b) => b.letters - a.letters || b.test.source.length - a.test.source.length);
  return { exact, made };
}

/** One phrase, or null when the dictionary does not have it. */
function phrase(text: string): string | null {
  patterns ??= build();
  const capitals = text.toUpperCase();
  const loud = capitals === text;
  const quiet = !loud && text === text.toLowerCase(); // 'if you give it up: 50 gold for the load', made from a loud phrase
  const dress = (s: string): string => (loud ? s.toUpperCase() : s);
  const hush = (s: string): string => s.toLowerCase().replace(/^(англия|испания|франция|братство|голл|angleterre|espagne|france|guilde|confrérie)(?![а-яёa-zé])/, (w) => w[0]!.toUpperCase() + w.slice(1));
  const found = patterns.exact.get(text) ?? (loud ? patterns.exact.get(capitals) : undefined);
  if (found !== undefined) return dress(typeof found === 'string' ? found : found.one).trim();
  const low = quiet ? patterns.exact.get(capitals) : undefined;
  if (low !== undefined) return hush(typeof low === 'string' ? low : low.one).trim();
  for (const p of patterns.made) {
    if (!capitals.includes(p.hint)) continue;
    // a phrase in capitals is not found inside an ordinary sentence ('{0} AGAINST {1}' in 'shutters closed against the heat')
    const m = (p.loud && !quiet && p.twin === undefined ? p.strict : p.test).exec(text);
    if (!m?.groups) continue;
    const args: string[] = [];
    for (const [k, v] of Object.entries(m.groups)) args[Number(k.slice(1))] = v;
    const chosen = p.twin !== undefined && p.loud !== loud ? p.twin : p.entry;
    const n = typeof chosen === 'string' ? 0 : Number.parseFloat((args[chosen.n ?? 0] ?? '0').replace(/^[^\d]*/, ''));
    const words = args.map((a) => around(a, piece));
    const to = formOf(chosen, Number.isFinite(n) ? Math.trunc(n) : 0);
    // the places are filled before the capitals: "10 M" in a loud text is loud in every language
    return fill(quiet && p.loud && chosen === p.entry ? hush(to.trim()) : dress(to.trim()), words);
  }
  return null;
}

/** Keep the blanks at both ends. */
function around(text: string, make: (inner: string) => string): string {
  const inner = text.trim();
  return inner === '' ? text : text.replace(inner, () => make(inner));
}

/** A text that may be several phrases one after another: whole, else sentence by sentence, else the parts of a list. */
function piece(text: string): string {
  if (letterCount(text) < 2 && !/[A-Za-z]/.test(text)) return text;
  const whole = phrase(text);
  if (whole !== null) return whole;
  const bareText = text.replace(/[.!?]$/, '');
  const known = bareText === text ? null : phrase(bareText);
  if (known !== null) return known + text.slice(-1);
  for (const cut of [/([.!?] +)/, /( {2,})/, /(: )/, /(; )/, /(, )/, /( AND )/]) {
    const parts = text.split(cut);
    if (parts.length < 3) continue;
    // one phrase may have the sign inside it: first look for a place where one of the two sides is known as a whole
    for (let i = 1; parts.length > 3 && i < parts.length; i += 2) {
      const [head, rest] = [parts.slice(0, i).join(''), parts.slice(i + 1).join('')];
      if (phrase(rest) !== null || (i > 1 && phrase(head) !== null) || phrase(head + (/^[.!?]/.exec(parts[i]!)?.[0] ?? '')) !== null) return sentence(head, parts[i]) + glue(parts[i]!) + around(rest, piece);
    }
    const made = parts.map((p, i) => (i % 2 === 1 ? glue(p) : sentence(p, parts[i + 1])));
    if (made.some((p, i) => p !== parts[i])) return made.join('');
  }
  if (missed && lang() !== 'en') missed.add(text);
  return text;
}

const glue = (sign: string): string => (sign === ' AND ' ? around(sign, (x) => phrase(x) ?? x) : sign);

/** A sentence that lost its last sign to the cut: the dictionary may have it with the sign. */
function sentence(text: string, sign: string | undefined): string {
  const mark = sign && /^[.!?]/.test(sign) ? sign[0]! : '';
  const withMark = mark === '' ? null : phrase(text + mark);
  if (withMark !== null) return withMark.endsWith(mark) ? withMark.slice(0, -1) : withMark;
  const made = around(text + mark, piece); // (the last of several sentences needs its sign too)
  return mark !== '' && made.endsWith(mark) ? made.slice(0, -1) : made;
}

/** What the dictionary did not know (development: the list of what is left to translate). */
let missed: Set<string> | null = null;
export function watchMissed(): Set<string> {
  return (missed ??= new Set());
}

/** A finished English text in the language of the player. A word with a mark ('BOARD|ship') loses the mark. */
export function shown(text: string): string {
  if (text.includes('|') && /\|[a-z]+$/.test(text)) return tr(text);
  if (lang() === 'en' || !/[A-Za-z]/.test(text)) return text;
  const kept = seen.get(text);
  if (kept !== undefined) return kept;
  const made = phrase(text.trim()) !== null ? around(text, piece) : text.includes('\n') ? text.split('\n').map(shown).join('\n') : around(text, piece);
  if (seen.size >= SEEN_MOST) seen.clear();
  seen.set(text, made);
  return made;
}
