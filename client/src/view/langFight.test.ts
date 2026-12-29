import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { import.meta.env.VITE_SEA = 'caribbean'; });
import boardingData from '../data/boarding.json';
import { GHOST_CRIES } from '../sim/legends';
import type { SimEvent, ShipState, WaveStyle } from '../sim/types';
import { tipText } from './boardingTips';
import { choiceNote } from './boardingUi';
import { legendMessage, DUTCHMAN_LEGEND } from './legendUi';
import { findMessage, relativeWords } from './finds';
import { lobbyView } from './lobbyView';
import { gazette, gazetteLine, rumoursFor } from './gazette';
import { doesWords } from './aboard';
import { answersOf, answerDoes, INCIDENT_KINDS } from '../sim/aboard';
import { shown, speak } from './lang';
import { boardingToast } from './boardingUi';
import { villageToast, styleVerdict } from './villageUi';
import { aboardMessage } from './aboard';
import { diceMessage, diceView, NO_DICE, RULES, SEAT_NAMES, SEAT_NATURE } from './dice';
import { reportLines } from './boardingPlan';
import { waveWords, styleTally, crewName, lossWords } from './boardChoice';
import { siegeNews, reliefNews, reliefWords } from './siegeView';
import { whisperWords, peopleNews, spyWatchWords } from './spyView';
import { gunNews, assaultResult, SALVO_WORDS, LIGHT_WORDS, SMOKE_WORDS } from './assaultView';
import { wallsResult, trickHelp, TRICK_WORDS } from './wallsView';
import type { DiceGame, World, WaveReport } from '../sim/types';

/** L10N-4/5: nothing English may stay in the words of a fight, of a legend, of the lobby and of the gazette. */
const english = (lang: 'ru' | 'fr', texts: readonly string[]): string[] => {
  speak(lang);
  const fr = lang === 'fr';
  const bad = texts.filter((t) => {
    if (!/[A-Za-z]{3}/.test(t) || (lang === 'fr' && ['KRAKEN!', 'PIRATES', 'TORCHES'].includes(t))) return false; // the same word in French
    const s = shown(t);
    if (s === t) return true;
    return !fr && !/^JACK THE BOY/.test(t) && /\b(THE|AND|OF|IS|ARE|YOU|SHE|HER|WITH|MEN|GOLD|SHIP|the|and|of|is|are|you)\b/.test(s);
  });
  speak('en');
  return bad.map((t) => `${t} => ${(speak(lang), shown(t))}`);
};

const me = { id: 1, x: 0, y: 0, headingRad: 0, shipClass: 'sloop', hull: 100 } as unknown as ShipState;

function fightTexts(): string[] {
  const out: string[] = [];
  for (const k of ['ropes', 'boarders', 'snipers', 'holders', 'line1', 'line2', 'defSnipers', 'cutters', 'grape'] as const) out.push(tipText(k));
  const prize = { ...me, id: 2, shipClass: 'brig', gold: 100, hull: 200 } as ShipState;
  for (const c of ['take', 'prize', 'keep', 'sink', 'release'] as const)
    for (const person of [false, true]) {
      const n = choiceNote(me, prize, c, person);
      out.push(n.title, ...n.lines);
    }
  for (const lines of Object.values(boardingData.cries as Record<WaveStyle, string[]>)) out.push(...lines);
  for (const kind of INCIDENT_KINDS) for (const a of answersOf(kind)) out.push(doesWords(answerDoes(kind, a)!, true, 'SPAIN'));
  return out;
}

function legendTexts(): string[] {
  const out: string[] = [...GHOST_CRIES, DUTCHMAN_LEGEND(10, 5)];
  const types = ['whirlpoolBorn', 'whirlpoolHit', 'ghostBorn', 'dutchmanBorn', 'dutchmanMet', 'dutchmanSunk', 'dutchmanCurse', 'curseEnded', 'ghostSalvo', 'ghostLeap', 'ghostFaded', 'ghostDestroyed', 'krakenBorn', 'krakenGrab', 'krakenSlain', 'hydraBorn', 'hydraRises', 'hydraHit', 'hydraGrown', 'hydraSlain', 'hydraGone'];
  for (const type of types)
    for (const flag of [false, true]) {
      const e = { type, shipId: 1, x: 100, y: 100, activeInSeconds: 20, men: 2, graceSeconds: 300, fast: flag, gold: 500, grape: 2, chain: 2, clue: flag, why: flag ? 'map' : 'time', minutes: 5, hull: 30, cut: true, left: flag ? 1 : 3, shares: flag ? 2 : 1, slain: false, line: 0 } as unknown as SimEvent;
      const m = legendMessage(e, 1, me);
      if (m) out.push(m.title, m.line);
    }
  for (const kind of ['castaways', 'bottle', 'flotsam'])
    for (const [type, more] of [['happeningSeen', {}], ['happeningTaken', { men: 3, vets: 2, gold: 40, item: 'grape' }], ['happeningTaken', { men: 0, vets: 0, gold: 0 }], ['rumour', { boy: true }], ['rumour', {}]] as const) {
      const m = findMessage({ type, kind, shipId: 1, x: 300, y: 40, ...more } as unknown as SimEvent, me);
      if (m) out.push(m.title, m.line);
    }
  for (let a = 0; a < 8; a++) out.push(relativeWords(me, { x: Math.cos(a * 0.8), y: Math.sin(a * 0.8) }));
  return out;
}

function lanTexts(): string[] {
  const out: string[] = [];
  const base = { host: '192.168.1.5:8080', reason: 'wrong code', players: [], me: null };
  for (const status of ['idle', 'connecting', 'rejected', 'closed'] as const)
    for (const needInvite of [false, true]) {
      const v = lobbyView({ ...base, status, needInvite } as unknown as Parameters<typeof lobbyView>[0]);
      out.push(v.heading, v.actionLabel, ...v.lines.filter((l) => l !== 'WRONG CODE'));
    }
  return out;
}

function paperTexts(): string[] {
  const out: string[] = [];
  for (let port = 0; port < 8; port++)
    for (let day = 0; day < 6; day++) {
      const g = gazette({
        portName: 'Tortuga', portIndex: port, day, timeWord: 'morning',
        wind: { fromRad: port, strength: day / 5 },
        cells: [{ kind: 'squall', dx: 900, dy: -900 }, { kind: 'fog', dx: -100, dy: 2000 }] as never,
        visitors: ['Dutch fluyt Blauwe Reiger', 'your sloop'], news: [], wanted: [{ name: 'Black Bart', price: 500 }],
      });
      out.push(...(Object.values(g).flat(3) as unknown[]).filter((x): x is string => typeof x === 'string'));
      out.push(...rumoursFor(port, day).flat(), g.masthead, g.dateline);
      for (const c of g.columns) out.push(c.head, ...c.items.flatMap((i) => [i.title, ...(i.text.startsWith('Seen in') ? [] : [i.text])]));
      speak('ru');
      for (const c of g.columns) for (const i of c.items) if (i.text.startsWith('Seen in')) expect(gazetteLine(i.text)).not.toMatch(/Seen|your/);
      speak('en');
    }
  return [...new Set(out)];
}

function toastTexts(): string[] {
  const out: string[] = [];
  const add = (m: { title: string; line: string } | null): void => { if (m) out.push(m.title, m.line); };
  const world = {
    ships: [{ id: 1, team: 1, nation: 'england' }, { id: 2, team: 2, nation: 'spain' }],
    captains: [],
    bots: [],
    villages: [{ id: 3, name: 'Arawak', owner: 'england' }],
  } as unknown as World;
  for (const n of [0, 1, 3]) {
    const e = {
      shipId: 1, byShipId: 1, targetId: 1, ownerId: 1, villageId: 3, port: 0, e: 0, men: n + 1, gold: n * 40, wait: 20, called: n, total: 90, left: n, tons: 12, bounty: n * 10, crown: n * 5, island: 'Gonave',
      lostAttackers: n, lostDefenders: n + 1, attackers: 20, defenders: 30, waves: n + 1, first: true, silenced: n > 0, hits: 1, won: n > 0, ammo: n > 1, relation: 'own', fee: 30, state: ['accepted', 'silent', 'refused'][n % 3],
      ownerBefore: 'england', guns: n, mend: n, news: { what: 'begun' },
    };
    for (const type of ['rescued', 'helpCalled', 'offender', 'portFee', 'cargoSold', 'portUnpaid', 'debt', 'debtPaid', 'patched', 'prizeSold', 'repelled', 'captured', 'parted', 'withdrew', 'ransom', 'boarding']) {
      add(boardingToast({ ...e, type } as unknown as SimEvent, 1));
      add(boardingToast({ ...e, type, shipId: 2 } as unknown as SimEvent, 1));
    }
    for (const refused of ['cooldown', 'noFoe', 'noFriend']) add(boardingToast({ ...e, type: 'helpCalled', refused } as unknown as SimEvent, 1));
    for (const what of ['land', 'enemy', 'evade', 'alarm', 'attack', 'breakoff', 'alongside', 'silenced', 'giveUp', 'resume', 'persist', 'round', 'aground', 'none'])
      for (const kind of ['pirate', 'merchant', 'warship']) add(boardingToast({ ...e, type: 'helm', what, kind } as unknown as SimEvent, 1));
    for (const type of ['villageFired', 'villageGunHit', 'villageStormed', 'villageLanded', 'villageWithdraw', 'villageTerms', 'villageAlarm']) {
      add(villageToast(world, { ...e, type } as unknown as SimEvent, 1));
      add(villageToast(world, { ...e, type, shipId: 2, byShipId: 2, lostAttackers: n } as unknown as SimEvent, 1));
    }
    for (const what of ['begun', 'watch', 'sortie', 'relief', 'beaten', 'flag', 'over'])
      for (const mine of [true, false]) {
        const news = { what, gone: n, good: n > 0, lostA: n, lostD: 2, came: 5 } as never;
        add(villageToast(world, { ...e, type: 'villageSiege', shipId: mine ? 1 : 2, news } as unknown as SimEvent, 1));
        const x = siegeNews(news, mine);
        if (x) out.push(x.text);
      }
    for (const what of ['boyAshore', 'ratFound', 'letterDone', 'letterLate', 'brotherFound', 'brotherLost', 'over']) add(aboardMessage({ ...e, type: 'aboardNews', what } as unknown as SimEvent, 1));
    for (const kind of [...INCIDENT_KINDS, 'water', 'letter', 'brother'] as const)
      for (const answer of ['feed', 'keep', 'ashore', 'chase', 'teach', 'give', 'sell', 'take', 'look']) {
        const m = aboardMessage({ ...e, type: 'incidentDone', kind, answer } as unknown as SimEvent, 1);
        if (m) add(m);
      }
    for (const what of ['sail', 'left', 'late', 'won', 'lost']) add(diceMessage({ type: 'dice', shipId: 1, what, gold: 80 } as unknown as SimEvent, 1));
  }
  return [...new Set(out)];
}

function screenTexts(): string[] {
  const out: string[] = [];
  const styles = ['rush', 'volley', 'hold'] as const;
  const reports: WaveReport[] = [];
  for (const a of styles)
    for (const d of styles)
      for (const k of [0, 1, 2]) {
        const r = { wave: 2, lostA: 3, lostD: 4, styleA: a, styleD: d, styleWinner: a === d ? null : { rush: 'volley', volley: 'hold', hold: 'rush' }[a] === d ? 'attacker' : 'defender', ropesCut: k, ropesLeft: 3, decks: k === 1 && a === 'rush', broke: k === 1, crossed: k === 2 ? 5 : 0, officerA: k === 2, officerD: a === 'hold', pikesBroken: 4 } as unknown as WaveReport;
        reports.push(r);
        out.push(...reportLines(r), ...reportLines(r, 'defender'), styleVerdict(a, d));
        for (const mode of ['attack', 'defence'] as const) out.push(...Object.values(waveWords(r, mode)).filter((x): x is string => typeof x === 'string'));
      }
  for (const mode of ['attack', 'defence'] as const) out.push(styleTally(reports, mode).line, styleTally(reports.slice(0, 2), mode).line);
  for (const n of ['england', 'spain', 'france', 'netherlands', 'pirates', 'renegade', 'x']) out.push(crewName(n));
  out.push(lossWords(5, 2));
  for (const mine of [true, false]) {
    for (const what of ['salvo', 'gate', 'grape', 'silent', 'lost']) out.push(gunNews([{ what, fell: 3 }] as never, mine));
    for (const what of ['came', 'beaten', 'held']) out.push(reliefNews({ what, men: 8, fell: 2 } as never, mine));
    for (const rounds of [1, 2])
      for (const siege of [true, false])
        for (const block of [0, 4])
          for (const may of [0, 5])
            for (const ship of [true, false]) {
              out.push(...reliefWords({ men: 8, rounds, ship, block, may }, mine, siege), ...reliefWords({ men: 8, rounds, ship, block, may }, mine, siege, true));
            }
    for (const v of [{ revolt: 4 }, { straw: { men: 5, road: 1 } }]) {
      const x = peopleNews(v as never, mine);
      if (x) out.push(x.text);
    }
  }
  for (const w of [null, 'rush'] as const) for (const walls of [true, false]) out.push(...whisperWords(w, walls), ...whisperWords(w, walls, 2));
  for (const st of ['off', 'watch', 'found'] as const) out.push(...spyWatchWords(st, 200));
  for (const siege of [true, false]) for (const won of [true, false]) for (const men of [0, 20]) for (const terms of [true, false]) {
    const e = { siege, won, lostAttackers: 4, lostDefenders: 9, gold: men * 5, men, terms };
    const a = assaultResult('ARAWAK', e, terms);
    const b = wallsResult('ARAWAK', e);
    out.push(a.title, ...a.lines, b.title, ...b.lines);
  }
  out.push(...SALVO_WORDS.on, ...SALVO_WORDS.off, ...LIGHT_WORDS.dark, ...LIGHT_WORDS.torches, ...Object.values(SMOKE_WORDS), ...Object.values(TRICK_WORDS));
  for (const t of Object.keys(TRICK_WORDS) as (keyof typeof TRICK_WORDS)[]) for (const s of [null, 'village', 'beach', 'left', 'right'] as const) out.push(trickHelp(t, s));
  return [...new Set(out)];
}

function diceTexts(): string[] {
  const out: string[] = [...RULES, ...Object.values(NO_DICE), ...Object.values(SEAT_NAMES), ...Object.values(SEAT_NATURE)];
  const seats = (left: number) => (['captain', 'tom', 'pierre', 'jack'] as const).map((key, i) => ({ key, left: i === 3 ? 0 : left, dice: [1, 2, 3, 4, 5].slice(0, left), said: { count: 2, face: 4, by: i } }));
  for (const left of [1, 5])
    for (const turn of [0, 1, 2, 3])
      for (const by of [0, 1, 2]) {
        for (const g of [
          { phase: 'bid', round: 3, turn, seats: seats(left), stake: 20, bid: { count: 5, face: 6, by } },
          { phase: 'bid', round: 3, turn, seats: seats(left), stake: 20 },
          { phase: 'show', round: 3, turn, seats: seats(left), stake: 20, bid: { count: 1, face: 1, by }, show: { caller: turn, loser: by, count: 3 } },
          { phase: 'over', round: 3, turn, seats: seats(left), stake: 20, winner: turn },
        ]) {
          const v = diceView(g as unknown as DiceGame);
          out.push(v.speech, v.under, v.help, v.myLeft, ...v.sailors.flatMap((s) => [s.name, s.nature, s.left, s.said]));
        }
      }
  return [...new Set(out)];
}

describe('L10N-4/5: the fight, the legends, the lobby and the gazette', () => {
  for (const lang of ['ru', 'fr'] as const) {
    it(`messages of a fight (${lang})`, () => expect(english(lang, toastTexts())).toEqual([]));
    it(`boarding, village and siege screens (${lang})`, () => expect(english(lang, screenTexts())).toEqual([]));
    it(`dice (${lang})`, () => expect(english(lang, diceTexts())).toEqual([]));
    it(`boarding and aboard (${lang})`, () => expect(english(lang, fightTexts())).toEqual([]));
    it(`legends and finds (${lang})`, () => expect(english(lang, legendTexts())).toEqual([]));
    it(`lobby (${lang})`, () => expect(english(lang, lanTexts())).toEqual([]));
    it(`gazette (${lang})`, () => expect(english(lang, paperTexts())).toEqual([]));
  }
});
