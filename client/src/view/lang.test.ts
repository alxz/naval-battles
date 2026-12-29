import { afterEach, describe, expect, it, vi } from 'vitest';
import sidesJson from '../data/sides.json';
import { reputation } from '../sim/career';
import { SHIP_CLASSES } from '../sim/data';
import { DICTIONARIES, LANGS, keepLang, lang, langOfBrowser, shown, speak, tr, trn } from './lang';
import type { Entry } from './lang';
import { CAREER_INTRO, CAREER_IN_FILE, CAREER_LABELS, CAREER_NOTES, factionName } from './careerView';
import { SHORT_CLASS } from './pauseStats';
import { SPLASH_LABELS } from './splash';
import { LETTER_WORDS } from './letters';

afterEach(() => {
  speak(null);
  vi.unstubAllGlobals();
});

const forms = (e: Entry): string[] => (typeof e === 'string' ? [e] : Object.values(e).filter((x): x is string => typeof x === 'string'));
const places = (s: string): string => [...new Set(s.match(/\{\d\}/g) ?? [])].sort().join(' ');

describe('L10N-1 the phrase in the language of the player', () => {
  it('English is the key itself, without the mark of its meaning', () => {
    expect(tr('LOAD FILE')).toBe('LOAD FILE');
    expect(tr('BACK|career')).toBe('BACK');
    expect(tr('{0} JOBS, {1} SUNK, {2} TAKEN', 1, 2, 3)).toBe('1 JOBS, 2 SUNK, 3 TAKEN');
  });
  it('Russian and French take the dictionary; what is not there stays English', () => {
    speak('ru');
    expect(tr('PAUSED')).toBe('ПАУЗА');
    expect(tr('ENEMIES: {0}', 'X, Y')).toBe('ВРАГИ: X, Y');
    expect(tr('NOBODY TRANSLATED {0}|never', 7)).toBe('NOBODY TRANSLATED 7');
    speak('fr');
    expect(tr('PAUSED')).toBe('PAUSE');
  });
  it('a number has its forms: 1 день, 2 дня, 5 дней', () => {
    const days = (n: number): string => trn('{1} MIN AT SEA, LEFT {0} DAY AGO', '{1} MIN AT SEA, LEFT {0} DAYS AGO', n, 9);
    expect([days(1), days(2)]).toEqual(['9 MIN AT SEA, LEFT 1 DAY AGO', '9 MIN AT SEA, LEFT 2 DAYS AGO']);
    speak('ru');
    expect([1, 2, 5, 11, 21, 22].map((n) => /\d+ (Д\S+)/.exec(days(n))![1])).toEqual(['ДЕНЬ', 'ДНЯ', 'ДНЕЙ', 'ДНЕЙ', 'ДЕНЬ', 'ДНЯ']);
    speak('fr');
    expect([1, 2].map((n) => /\d+ (JOURS?)/.exec(days(n))![1])).toEqual(['JOUR', 'JOURS']);
  });
  it('a name with a brace or a dollar goes in as it is', () => {
    expect(tr('ENEMIES: {0}', '$& {1}')).toBe('ENEMIES: $& {1}');
  });
});

describe('L10N-1 which language', () => {
  it('the first language of the browser that the game speaks', () => {
    expect(langOfBrowser(['de-DE', 'fr-CA', 'ru'])).toBe('fr');
    expect(langOfBrowser(['ru-RU'])).toBe('ru');
    expect(langOfBrowser(['ja'])).toBe('en');
    expect(langOfBrowser([])).toBe('en');
  });
  it('the kept choice is stronger than the browser; a broken storage breaks nothing', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', { languages: ['ru'], language: 'ru' });
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    expect(lang()).toBe('ru');
    expect(keepLang('fr')).toBe(true);
    expect(lang()).toBe('ru'); // until the page is loaded again
    speak(null);
    expect(lang()).toBe('fr');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('private'); }, setItem: () => { throw new Error('private'); } });
    speak(null);
    expect(lang()).toBe('ru');
    expect(keepLang('en')).toBe(false);
  });
  it('without a page (tests, the host) it is English, whatever the computer speaks', () => {
    vi.stubGlobal('navigator', { languages: ['ru-RU'], language: 'ru-RU' });
    expect(lang()).toBe('en');
  });
});

describe('L10N-1 the dictionaries', () => {
  for (const l of ['ru', 'fr'] as const) {
    const all = Object.entries(DICTIONARIES[l]);
    // a side that would be named twice, the "s" of a plural: one place less is right
    const fewer = /^YOU HIT A SHIP OF |^Your flag is \{0\}|^\{0\} sunk, \{1\} trader\{2\}/;
    it(`${l}: the same places {0} as in English, in every form`, () => {
      for (const [en, e] of all) for (const f of forms(e)) {
        // L10N-4: a place glued to a word is the "S" of an English plural ("ROPE{1}"): another language may leave it out
        const noS = places(en.replace(/([A-Z])\{\d\}/g, '$1'));
        if (places(f) !== noS) expect(places(f), en).toBe(fewer.test(en) ? places(en).split(' ').slice(0, places(f).split(' ').length).join(' ') : places(en));
      }
    });
    it(`${l}: only letters that the pixel fonts have`, () => {
      // Latin-1, Œ œ, the Russian letters, and the few signs of the fonts
      for (const [en, e] of all) for (const f of forms(e)) expect(f.replace(/[\n\x20-\x7e\u00a0-\u00ffŒœА-Яа-яЁё№–—‘’“”…]/g, ''), en).toBe('');
    });
    it(`${l}: a number has all the forms that the language asks for`, () => {
      const asked = new Intl.PluralRules(l);
      for (const [en, e] of all) if (typeof e !== 'string') for (let n = 0; n <= 25; n++) expect(e[asked.select(n) as 'one' | 'few' | 'many' | 'other'], `${en}: ${n}`).toBeTruthy();
    });
  }

  // A changed English phrase loses its translation: this test says so.
  it('every phrase that the code gives to tr() is translated', () => {
    const files = import.meta.glob<string>(['../view/**/*.ts', '../scenes/**/*.ts', '!../**/*.test.ts', '!../view/lang.ts'], { query: '?raw', import: 'default', eager: true });
    const asked = new Set<string>();
    const str = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`;
    const read = (m: RegExpExecArray | RegExpMatchArray, i: number): string => (m[i] ?? m[i + 1]!).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
    for (const text of Object.values(files)) {
      for (const m of text.matchAll(new RegExp(String.raw`\btr\(${str}`, 'g'))) asked.add(read(m, 1));
      for (const m of text.matchAll(new RegExp(String.raw`\btrn\(${str},\s*${str}`, 'g'))) asked.add(read(m, 3));
    }
    expect(asked.size).toBeGreaterThan(40);
    // ... and the lists that go through it
    const foes = ['pirates', 'england'];
    const lists = [
      ...Object.values(SPLASH_LABELS), ...Object.values(CAREER_LABELS), ...Object.values(CAREER_NOTES), ...CAREER_INTRO, ...CAREER_IN_FILE, ...LETTER_WORDS, ...Object.values(SHORT_CLASS),
      ...sidesJson.sides.flatMap((s) => [s.label, s.text]), sidesJson.header, 'NEXT', 'BACK', 'TOUCH|controls', 'KEYS|controls', 'CANCEL', 'NO SHIP',
      'WANTED|scroll', 'ROYAL|scroll', '500 GOLD|scroll', 'PATENT|scroll', 'RESUME', 'RESUME (ESC)', 'SAVE LOG', 'END GAME',
      ...['england', 'spain', 'france', 'netherlands', 'pirates'].map(factionName), ...Object.values(SHIP_CLASSES).map((c) => c.name.toUpperCase()),
      ...[{}, { foes }, { foes: ['pirates'] }, { foes: ['spain'] }, { foes: ['spain', 'france'] }, { patron: 'france' }].map((m) => reputation(m as Parameters<typeof reputation>[0])),
    ];
    for (const l of LANGS) if (l !== 'en') for (const p of [...asked, ...lists]) expect(DICTIONARIES[l][p], `${l}: ${p}`).toBeTruthy();
  });
});

describe('L10N-2a a finished English text on its way to the screen', () => {
  const words = DICTIONARIES.ru as Record<string, Entry>;
  const kept = { ...words };
  const put = (more: Record<string, Entry>): void => {
    for (const k of Object.keys(words)) delete words[k];
    Object.assign(words, more);
    speak('ru');
  };
  afterEach(() => {
    for (const k of Object.keys(words)) delete words[k];
    Object.assign(words, kept);
  });

  it('English comes back as it is', () => {
    speak('en');
    expect(shown(' YOU LOST 5 MEN, THEY LOST 3 ')).toBe(' YOU LOST 5 MEN, THEY LOST 3 ');
  });
  it('the phrase is found again by its pattern; names inside it are looked up too', () => {
    put({ 'YOU LOST {0} MEN, THEY LOST {1}': 'ПОТЕРИ: ВАШИ {0}, ИХ {1}', 'BOUND FOR {0}': 'ИДЁТ В ПОРТ: {0}', 'Port Royal': 'Порт-Ройал', '{0} M': '{0} М', '{0} TO {1}': '{0} К {1}' });
    expect(shown('YOU LOST 5 MEN, THEY LOST 13')).toBe('ПОТЕРИ: ВАШИ 5, ИХ 13');
    expect(shown('BOUND FOR PORT ROYAL')).toBe('ИДЁТ В ПОРТ: ПОРТ-РОЙАЛ');
    expect(shown('BOUND FOR QUEEN ANNE')).toBe('ИДЁТ В ПОРТ: QUEEN ANNE');
    expect(shown('340 M')).toBe('340 М');
    expect(shown('COME TO M')).not.toContain(' М');
    expect(shown('Port Royal')).toBe('Порт-Ройал');
  });
  it('a number chooses the form, a place may stand twice', () => {
    put({ 'YOU HAVE {0}, {1} DAYS LEFT': { n: 1, one: 'У ВАС {0}, ЕЩЁ {1} ДЕНЬ', few: 'У ВАС {0}, ЕЩЁ {1} ДНЯ', many: 'У ВАС {0}, ЕЩЁ {1} ДНЕЙ' }, '{0} AND {0} AGAIN': '{0} И СНОВА {0}' });
    expect(shown('YOU HAVE 9, 2 DAYS LEFT')).toBe('У ВАС 9, ЕЩЁ 2 ДНЯ');
    expect(shown('7 AND 7 AGAIN')).toBe('7 И СНОВА 7');
  });
  it('several phrases in one line, and what the dictionary does not know', () => {
    put({ 'SHE SINKS!': 'ОНА ТОНЕТ!', 'WELL DONE': 'ОТЛИЧНО', RAIN: 'ДОЖДЬ' });
    expect(shown('SHE SINKS! WELL DONE.')).toBe('ОНА ТОНЕТ! ОТЛИЧНО.');
    expect(shown('RAIN: WELL DONE')).toBe('ДОЖДЬ: ОТЛИЧНО');
    expect(shown('RAIN\nWELL DONE')).toBe('ДОЖДЬ\nОТЛИЧНО');
    expect(shown('BLACK PEARL')).toBe('BLACK PEARL');
  });
});
