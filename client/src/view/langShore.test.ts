// L10N-3: the shore speaks the language of the player: every text of the port card, the tavern, the shipyard, the governor and the captain, made by
// the game itself in many states. Nothing English may be left in Russian or French but the names of ships, pirates and players.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import tavernJson from '../data/tavern.json';
import portPictures from '../data/portPictures.json';
import { CAPTAIN_SKILLS } from '../sim/captain';
import { addCaptain } from '../sim/captains';
import { FACTIONS, startCareer } from '../sim/career';
import { governorDeal } from '../sim/governor';
import { newEconomy } from '../sim/economy';
import { JOBS } from '../sim/governorJobs';
import { PORTS } from '../sim/port';
import { STANDING } from '../sim/standing';
import type { Rumour, RumourKind, ShipState, World } from '../sim/types';
import { createWorld } from '../sim/world';
import { captainMessage, captainView, skillEffects } from './captain';
import { LEVEL_NAMES, dropWords, levelWords, nameMessage, promiseWords, sideName } from './goodName';
import { governorMessage, governorView } from './governor';
import { DICTIONARIES, shown, speak, tr } from './lang';
import type { LevelsView } from './levels';
import { jobWords, portCardView } from './portCard';
import { PAGE_WORDS, portHead, portTiles } from './portTiles';
import { refitEffects, refitMessage, shipyardView } from './shipyard';
import { rumourText, tavernView } from './tavern';

afterEach(() => speak(null));

/** Names stay as they are: these are the ones this test uses. */
const NAMES = new Set(['FORTUNE', 'ANN', 'BOB', 'CAYO', 'YOU', ...JOBS.names.flatMap((n) => n.toUpperCase().split(/[^A-Z]+/))]);

function world(seed: number, change: Partial<ShipState> = {}, port = 0): { w: World; me: ShipState } {
  const w = createWorld(seed, 12);
  w.economy ??= newEconomy(PORTS.length);
  addCaptain(w, 1, 'YOU', true);
  const me = w.ships.find((s) => s.id === 1)!;
  startCareer(w, me);
  Object.assign(me, { gold: 5000, x: PORTS[port]!.x, y: PORTS[port]!.y }, change);
  return { w, me };
}

const texts = new Set<string>();
const levels = (v: LevelsView | null): void => {
  if (!v) return;
  for (const t of [v.title, v.line, v.speech ?? '', ...(v.tabs ?? []).map((x) => x.label), ...(v.foot ?? []).map((x) => x.text), ...(v.scales ?? []).flatMap((x) => [x.name, x.word, x.text])]) texts.add(t);
  for (const r of v.rows) for (const t of [r.name, r.nextName, r.button, r.note, r.question, r.warning, ...r.now.map((x) => x.text), ...r.next.map((x) => x.text)]) texts.add(t);
};

function gather(): void {
  const states: Partial<ShipState>[] = [{}, { gold: 0 }, { foes: ['spain'] }, { foes: ['england', 'pirates', 'netherlands', 'france'] }, ...[-10, -5, 5, 10].map((n): Partial<ShipState> => ({ repute: { points: Object.fromEntries(FACTIONS.map((f) => [f, n])), words: [] } as unknown as ShipState['repute'] }))];
  states.forEach((change, k) => {
    PORTS.forEach((p, i) => {
      const { w, me } = world(100 + k * 31 + i, change, i);
      me.offender = k === 1 ? ({ port: i, until: 1e9 } as unknown as ShipState['offender']) : undefined;
      if (k === 1) w.economy!.ports[i]!.treasury = 0;
      if (k === 2 && p.owner !== 'pirates') for (const f of ['england', 'spain', 'france']) governorDeal(w, me, 'letter', f);
      const v = portCardView({ world: w, ports: PORTS, index: i, viewer: me, finance: false, town: { size: i % 3 === 0 ? 'small' : i % 3 === 1 ? 'medium' : 'large', fort: true, tower: true, houses: 9 } });
      for (const t of [v.title, v.title.toUpperCase(), v.ownerName, v.caption, portHead(v).words]) texts.add(t);
      for (const t of portTiles({ ...v, tavern: true, shipyard: true, governor: { sign: false } })) [t.word, t.why ?? ''].forEach((x) => texts.add(x));
      for (const t of v.tabs) for (const r of t.rows) [r.label.replace(/^\d+\. /, ''), r.label, r.value, r.warn ?? ''].forEach((x) => texts.add(x));
      for (const a of v.boardActions ?? []) [a.label, a.ask?.q ?? '', a.ask?.what ?? ''].forEach((x) => texts.add(x));
      levels(shipyardView(w, me, i));
      levels(captainView(w, me));
      levels(captainView(w, me, 'name'));
      for (const h of ['', 'netherlands']) levels(governorView(w, me, i, h));
      for (const phase of ['morning', 'day', 'evening', 'night']) {
        for (const kind of [undefined, 'squall', 'snow', 'rain']) {
          if (kind) w.weather = { ...w.weather, cells: [{ x: p.x, y: p.y, kind }] } as unknown as World['weather'];
          const t = tavernView({ world: w, ports: PORTS, index: i, me, phase, day: k, docked: k, sitting: k * 45 });
          texts.add(t.scene);
          for (const s of [...t.sellers, ...t.tables]) [s.name, s.about, s.note, 'teaser' in s ? s.teaser : ''].forEach((x) => texts.add(String(x)));
          [t.name, `Keeper: ${t.keeper}`].forEach((x) => texts.add(x));
        }
      }
      for (const kind of ['treasure', 'merchant', 'village', 'outlaw', 'informer'] as RumourKind[]) {
        const prey = w.ships[2 + (i % 10)]!;
        if (i % 2 === 0) prey.name = 'Fortune';
        const angle = i + k;
        const r: Rumour = { id: 1, shipId: 1, kind, port: i, seller: 0, price: 100, x: p.x + 2000 * Math.cos(angle), y: p.y + 2000 * Math.sin(angle), boughtTick: 0, expireTick: 99, gold: 250, men: 14, place: i % 2 ? 'Cayo' : "Hawk's Nest", targetId: prey.id, good: ['sugar', 'coffee', 'guns', 'powder', 'tobacco'][i % 5]!, fromPort: 1, toPort: 2 };
        const t = rumourText(w, r, PORTS);
        [t.title, t.line, ...t.paragraphs].forEach((x) => texts.add(x));
      }
    });
  });
  tavernJson.talk.forEach((t) => texts.add(t));
  JSON.stringify(portPictures, (key, x: unknown) => (key === 'caption' && typeof x === 'string' ? void texts.add(x) : x));
  for (const kind of ['valuables', 'spy', 'vip', 'agent', 'scout', 'hunt', 'blockade', 'alive', 'relief', 'epicMap', 'epicBeak']) {
    for (const night of [false, true]) for (const stage of [undefined, 'fetch', 'deliver']) for (const race of ['', ' (RACE: Ann, Bob)']) texts.add(`2. ${jobWords(kind, 'Havana', night, stage)}${race}`);
  }
  for (const side of FACTIONS) {
    for (const key of STANDING.levels.map((l) => l.key as keyof typeof LEVEL_NAMES)) for (const career of [true, false]) [LEVEL_NAMES[key], levelWords(side, key, career)].forEach((x) => texts.add(x));
    for (const cheat of [true, false]) for (const costly of [true, false]) texts.add(promiseWords(side, costly, -4, cheat));
    for (const c of [{ free: true, gold: 0, by: 0 }, { free: false, gold: 50, by: -2, side }, { free: false, gold: 50, by: -9, side, cheat: true, theft: true }, { free: false, gold: 0, by: -2, side }, { free: false, gold: 0, by: 0 }]) {
      const d = dropWords(c as unknown as Parameters<typeof dropWords>[0]);
      [d, `If you give it up: ${d.toLowerCase()}`].forEach((x) => texts.add(x));
    }
    texts.add(`${50} GOLD: ${sideName(side)} -4 BECOMES -3`);
    const said = [
      governorMessage({ type: 'peaceBought', shipId: 1, faction: side, gold: 300 } as never, 1),
      ...['given', 'returned', 'lost', 'paid'].flatMap((state) => ['england', 'spain', 'france'].flatMap((against) => [0, 90].map((gold) => governorMessage({ type: 'letter', shipId: 1, from: side, against, state, gold } as never, 1)))),
      nameMessage({ type: 'repute', shipId: 1, side, by: 3, now: 12, why: 'job' } as never, 1),
    ];
    for (const m of said) if (m) [m.title, m.line].forEach((x) => texts.add(x));
  }
  for (const s of CAPTAIN_SKILLS) for (const n of [1, 2, 3]) skillEffects(s, n).forEach((e) => texts.add(e.text));
  for (const place of ['hull', 'guns', 'sails'] as const) {
    for (const n of [1, 2]) refitEffects(place, n).forEach((e) => texts.add(e.text));
    texts.add(refitMessage({ type: 'refitted', shipId: 1, place, level: 2, port: 0, gold: 300 } as never, 1, () => 'Havana')!.line);
  }
  for (const of of ['job', 'prize']) texts.add(captainMessage({ type: 'bargain', shipId: 1, port: 0, gold: 12, of } as never, 1)!.line);
  for (const m of [1, 2, 7]) texts.add(captainMessage({ type: 'surgeon', shipId: 1, men: m } as never, 1)!.line);
  // what the windows put together themselves
  for (const t of ['Written into your GOALS and MESSAGES.', 'ROLL IT UP', 'Told you already.', 'READ', 'Talk at the tables (worth what you pay for it)', 'Better news, cheaper by night (your purse: 40 gold)', 'Better news, for a price (your purse: 40 gold)', 'HEARD', 'YES, PAY', 'YES', 'NO', '150 GOLD', 'NOW', 'BEST', 'BAD|scale',
    'COME INTO THE PORT TO USE THE SHIPYARD', 'COME INTO THE PORT TO BE RECEIVED', 'COME INTO THE PORT TO VISIT THE TAVERN', 'NO PORT IN SIGHT', ...Object.values(PAGE_WORDS).filter((x) => x !== 'DEV'), ...['Tavern', 'Shipyard', 'Governor', 'Governor *', 'The chief', 'The chief *', 'Captain', 'Captain *'].map((x) => `${x}|door`), ...['Port', 'Services', 'Trade', 'Board', 'Gazette'].map((x) => `${x}|tab`)]) texts.add(t);
  for (const h of Object.values(tavernJson.houses)) for (const s of h.sellers) texts.add(`Pay ${s[0]!} 150 gold for a rumour?`);
  texts.delete('');
}
gather();

describe('L10N-3 the shore speaks the language of the player', () => {
  for (const l of ['ru', 'fr'] as const) {
    const ours = new Set(Object.values(DICTIONARIES[l]).flatMap((e) => (typeof e === 'string' ? [e] : Object.values(e).filter((x): x is string => typeof x === 'string'))).flatMap((s) => s.toUpperCase().split(/[^A-ZÀ-ÿŒ]+/)));
    it(`${l}: every text the game makes`, () => {
      speak(l);
      const left: string[] = [];
      for (const t of texts) {
        const s = shown(t);
        const foreign = s.toUpperCase().split(/[^A-ZÀ-ÿŒ]+/).filter((w) => w.length > 1 && !NAMES.has(w) && !['II', 'III', 'MON', 'CAPITAINE'].includes(w) && !(l === 'fr' && ours.has(w)));
        if (foreign.length > 0 || (s === t && l === 'ru' && /[A-Za-z]{2}/.test(t))) left.push(`${t} => ${s}`);
        if (/\{\d\}|undefined/.test(s)) left.push(`a hole: ${t} => ${s}`);
      }
      expect(left).toEqual([]);
    });
  }
  it('the words of the windows, each way they are said', () => {
    speak('ru');
    expect(shown('300 GOLD')).toBe('300\u00a0ЗОЛ.'); // a button; the number and its word stay on one line
    expect(shown('300 gold')).toBe('300 зол.'); // a line
    expect(shown('Port|tab')).toBe('Порт'); // not the port side of a ship
    expect(shown('If you give it up: 50 gold for the load. spain -2, no work there for a day')).toBe('Если бросить: 50 зол. за груз. Испания -2, день там не будет работы');
    expect(shown('PEACE WITH SPAIN FOR 300 GOLD?')).toBe('МИР С ИСПАНИЕЙ ЗА 300 ЗОЛ.?');
    expect(tr('{0} GUNS|fort', 8)).toBe('ПУШЕК: 8');
    speak('en');
    for (const t of texts) expect(shown(t)).toBe(t.replace(/\|[a-z]+$/, ''));
  });
});
