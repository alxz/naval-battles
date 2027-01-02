/**
 * AU2-5: what the captain hears of the events of the world.
 *
 * One event may speak through several of the small functions below (`SPEAKERS`); each answers with a piece of news or with nothing.
 * The words are made here, without Phaser, so a test can read them. `scenes/sea/EventFeed.ts` only puts them where `show` says.
 * A new kind of news: one function in the table.
 */
import type { SimEvent, ShipState, World } from '../sim/types';
import { allHands } from '../sim/aboard';
import { contractOf } from '../sim/contracts';
import { DAYLIGHT, lanternsLit } from '../sim/daylight';
import { PORTS } from '../sim/port';
import { rumoursOf } from '../sim/tavern';
import { aboardMessage } from './aboard';
import { boardingToast } from './boardingUi';
import { captainMessage } from './captain';
import { standingMessage } from './careerView';
import { diceMessage } from './dice';
import { findMessage } from './finds';
import { nameMessage } from './goodName';
import { governorMessage } from './governor';
import { manoeuvreNews } from './helmPad';
import { jobWords, rivalName } from './jobWords';
import { legendMessage } from './legendUi';
import { jobNews } from './missionWords';
import { mythMessage } from './myths';
import { phaseMessage } from './night';
import { whereWords } from './placeWords';
import { refitMessage } from './shipyard';
import { shareMessage } from './shares';
import { guardMessage, upkeepMessage } from './upkeep';
import { targetName } from './squadPad';
import { squadMessage } from './squadView';
import { rumourText } from './tavern';
import { toastMs } from './toasts';
import { treasureMessage } from './treasureUi';
import { villageToast } from './villageUi';
import { weatherMessage } from './weather';

/** Where a piece of news shows, besides the MESSAGES list. */
export type Show =
  | { as: 'toast'; ms: number } // a parchment near the ship
  | { as: 'words'; ms: number } // short words in the middle, no parchment (in a fight)
  | { as: 'later' } // the parchment waits until the plunder window is closed
  | { as: 'dutchman'; story: boolean } // LS-7: the card with her picture
  | { as: 'mystic'; seconds: number } // LS-7b, LS-8: a neon card
  | { as: 'job'; title: string; body: string; seconds: number; bell: boolean }; // LS-7b

export interface News {
  title: string;
  line: string;
  good: boolean;
  /** Not in the MESSAGES list. */
  unlisted?: boolean;
  /** A line of the battle log. */
  log?: string;
  show?: Show;
}

export interface Listener {
  world: World;
  myId: number;
  me: ShipState | undefined;
  /** The village window is open: it tells of the siege itself. */
  villageOpen: boolean;
}

type Speaker = (e: SimEvent, to: Listener) => News | null;
interface Words {
  title: string;
  line: string;
  good: boolean;
}

/** LS-7b / LS-8: every mystic message is a neon card in the middle of the screen. */
const MYSTIC: ReadonlySet<string> = new Set(['dutchmanBorn', 'dutchmanMet', 'dutchmanSunk', 'dutchmanCurse', 'curseEnded', 'ghostBorn', 'ghostDestroyed', 'krakenBorn', 'krakenGrab', 'krakenSlain', 'hydraSlain']);
const RUMOUR_OF = { treasure: 'THE BURIED GOLD', merchant: 'THE LADEN MERCHANT', village: 'THE FULL CHEST', outlaw: 'THE OUTLAW', informer: 'YOUR MAN IN THE VILLAGE' };

const toast = (m: Words | null, ms: number, log?: (m: Words) => string): News | null => m && { title: m.title, line: m.line, good: m.good, show: { as: 'toast', ms: toastMs(ms) }, ...(log ? { log: log(m) } : {}) };
/** The messages that say themselves if they need a parchment. */
const maybeToast = (m: (Words & { toast: boolean }) | null, ms: number, log: string): News | null => m && { title: m.title, line: m.line, good: m.good, log, ...(m.toast ? { show: { as: 'toast', ms: toastMs(ms) } as const } : {}) };

/** CR-5a: whom he sent her against, for the battle log. */
const targetOf = (world: World, myId: number, id: number): string => {
  const me = world.ships.find((s) => s.id === myId);
  return me ? targetName(world, me, id) : '-';
};

/** NAV-2: how the companion does at this moment, for the battle log only. */
const mateState = (world: World, myId: number, mateId: number): string => {
  const [me, her, bot] = [world.ships.find((s) => s.id === myId), world.ships.find((s) => s.id === mateId), world.bots.find((b) => b.shipId === mateId)];
  if (!me || !her) return 'gone';
  return `${Math.round(Math.hypot(me.x - her.x, me.y - her.y))} m off, ${her.speed.toFixed(1)} m/s at (${Math.round(her.x)}, ${Math.round(her.y)}), ${bot?.mode ?? '-'}; you ${me.speed.toFixed(1)} m/s at (${Math.round(me.x)}, ${Math.round(me.y)})`;
};

/** LS-2: night falls, dawn breaks; your lanterns lit or dark. */
const light: Speaker = (e, { me, myId }) => {
  if (e.type === 'daylight') return toast(phaseMessage(e.phase, me ? lanternsLit(me) : null), 6000);
  if (e.type !== 'lanterns' || e.shipId !== myId) return null;
  return toast({ title: 'LANTERNS', line: e.on ? 'LIT: YOU ARE SEEN FAR OFF AT NIGHT' : `PUT OUT: YOU SAIL DARK, AT NIGHT ${Math.round((1 - DAYLIGHT.darkSpeedFactor) * 100)}% SLOWER`, good: true }, 6000);
};

/** LS-5, LS-7, HYD-1: the whirlpool, the Dutchman, the kraken, the hydra. */
const legends: Speaker = (e, { me, myId }) => {
  const m = legendMessage(e, myId, me);
  if (!m) return null;
  const { title, line, good } = m;
  if (e.type === 'dutchmanBorn' || e.type === 'dutchmanMet') return { title, line, good, show: { as: 'dutchman', story: e.type === 'dutchmanMet' } };
  if (MYSTIC.has(e.type)) return { title, line, good, show: { as: 'mystic', seconds: e.type === 'dutchmanCurse' ? 14 : 9 } };
  if (e.type === 'hydraHit' || e.type === 'hydraGrown') return { title, line, good, show: { as: 'words', ms: 2200 } }; // in the middle of a fight
  return { title, line, good, show: e.type === 'hydraRises' ? { as: 'toast', ms: 4500 } : { as: 'toast', ms: toastMs(8000) } };
};

/** VIL-2; 13c (test 12 Dec): the news of your own villages (alarm, lost, held, fight) also shows near the ship. */
const villages: Speaker = (e, { world, myId, villageOpen }) => {
  const m = villageToast(world, e, myId);
  if (!m) return null;
  const loud = (e.type === 'villageSiege' && !villageOpen) || e.type === 'villageFired' || e.type === 'villageGunHit' || e.type === 'villageTerms' || (e.type === 'villageStormed' && e.shipId !== myId);
  return { ...m, ...(loud ? { show: { as: 'toast', ms: toastMs(15000) } as const } : {}) };
};

/** M4-7: the message of a won boarding comes after the plunder window and its note. */
const boardings: Speaker = (e, { myId }) => {
  const m = boardingToast(e, myId);
  return m && { title: m.title, line: m.line, good: m.good, show: e.type === 'captured' ? { as: 'later' } : { as: 'toast', ms: 10000 } };
};

/** FUN-1: a small thing on board, the dice. */
const crew: Speaker = (e, { world, myId, me }) => {
  const m = aboardMessage(e, myId) ?? diceMessage(e, myId);
  if (!m) return null;
  const { title, line, good } = m;
  const quiet = me !== undefined && allHands(world, me); // everybody is at the guns
  return { title, line, good, log: `ON BOARD: ${title} ${line}`, ...(e.type === 'dice' && !m.toast ? { unlisted: true } : {}), ...(m.toast && !quiet ? { show: { as: 'toast', ms: toastMs(8000) } as const } : {}) };
};

/** TAV-1: a rumour bought in the tavern, a rumour that is over. */
const rumours: Speaker = (e, { world, myId }) => {
  if (e.type === 'rumourBought' && e.shipId === myId) {
    const r = rumoursOf(world, myId).find((q) => q.id === e.rumourId);
    if (!r) return null;
    const line = `${rumourText(world, r, PORTS).line} (PAID ${e.gold} GOLD)`;
    return { title: 'RUMOUR', line, good: true, log: `TAVERN: ${line}` };
  }
  if (e.type !== 'rumourOver' || e.shipId !== myId) return null;
  const what = RUMOUR_OF[e.kind];
  const line = e.why === 'stale' ? `THE NEWS OF ${what} IS STALE NOW` : e.why === 'dropped' ? `YOU GIVE UP ${what}` : e.why === 'taken' ? `${what}: ${rivalName(world, e.byShipId)} WAS FASTER` : `${what} IS NO MORE TO BE HAD`;
  return { title: 'RUMOUR', line, good: false, log: `TAVERN: ${line}` };
};

const words = (text: string, good: boolean, ms: number): News => ({ title: text, line: '', good, unlisted: true, show: { as: 'words', ms } });

/** LS-6, CR-3b: the jobs of the quest board. */
const jobs: Speaker = (e, { world, myId, me }) => {
  if (!('shipId' in e) || e.shipId !== myId) return null;
  switch (e.type) {
    case 'contractStage':
      return words(e.kind === 'epicMap' ? `YOU HAVE THE MAP: BRING IT TO ${e.toName.toUpperCase()}` : `THE BEAK IS YOURS: BRING IT TO ${e.toName.toUpperCase()}`, true, 6000);
    case 'contractWait':
      return words('THE CONTACT MEETS YOU ONLY IN THE DARK: WAIT HERE', true, 5000);
    case 'contractAccepted':
    case 'contractDone':
    case 'contractFailed': {
      const { title, line, good, card } = jobWords(e, world, myId);
      return { title, line, good, log: `CONTRACT: ${title} ${line}`, show: { as: 'job', ...card, bell: e.type === 'contractDone' } };
    }
    case 'jobNews': {
      const id = e.what === 'far' ? contractOf(world, myId)?.wardId : e.otherId;
      const about = id === undefined ? undefined : world.ships.find((s) => s.id === id);
      return toast(jobNews(e, me && about ? whereWords(me, about).toUpperCase() : ''), 8000, (m) => `JOB: ${m.title} ${m.line}`);
    }
    default:
      return null;
  }
};

/** CR-1: the raider of the village you defend sets out. */
const relief: Speaker = (e, { world, myId }) => {
  if (e.type !== 'reliefHour' || contractOf(world, myId)?.toVillage !== e.villageId) return null;
  const at = world.villages?.find((v) => v.id === e.villageId)?.name.toUpperCase() ?? 'THE VILLAGE';
  return toast({ title: `THEY GO FOR ${at}!`, line: 'THE RAIDER MAKES FOR THE PIER. STOP HIM AT SEA, OR LIE AT THE PIER AND COMMAND THE WALLS', good: false }, 10000, (m) => `MISSION: ${m.title}`);
};

/** In this order; when two of them show a parchment for one event, the last one stays. */
const SPEAKERS: readonly Speaker[] = [
  light,
  (e, { myId }) => toast(standingMessage(e, myId) ?? governorMessage(e, myId), 9000, (m) => `CAREER: ${m.title}. ${m.line}`), // CR-0: a side thinks otherwise of the free captain
  (e, { myId }) => toast(weatherMessage(e, myId), 7000), // LS-3: a split sail, a waterspout
  legends,
  (e, { myId, me }) => toast(mythMessage(e, myId, me), e.type === 'elmo' ? 6000 : 9000, (m) => `MYTH: ${m.title} ${m.line}`), // FUN-2
  (e, { me }) => toast(findMessage(e, me), 8000), // LS-1 (D110): finds at sea
  (e, { me }) => toast(treasureMessage(e, me), 8000), // LS-4 (D110): treasure maps, digging, secret places
  villages,
  (e, { myId }) => {
    if (e.type !== 'manoeuvre' || e.shipId !== myId) return null;
    const m = manoeuvreNews(e); // ST-3
    return words(m.words, m.good, 2500);
  },
  boardings,
  (e, { myId }) => {
    const m = captainMessage(e, myId); // CR-2
    return m && maybeToast(m, 7000, `CAPTAIN: ${m.title} ${m.line}`);
  },
  (e, { myId }) => {
    const m = shareMessage(e, myId); // ECO-1b
    return m && maybeToast(m, 7000, `SHARES: ${m.title}. ${m.line}`);
  },
  (e, { myId }) => {
    const m = upkeepMessage(e, myId); // ECO-1a
    return m && maybeToast(m, 7000, `UPKEEP: ${m.title}. ${m.line}`);
  },
  (e, { world, myId }) => {
    const m = guardMessage(e, myId, (id) => world.villages?.find((v) => v.id === id)?.name ?? 'the village'); // ECO-1c
    return m && maybeToast(m, 7000, `GUARD: ${m.title}. ${m.line}`);
  },
  (e, { world, myId }) => {
    if (e.type === 'squadNews' && e.shipId === myId && e.what === 'ordered') return { title: '', line: '', good: true, log: `SQUADRON: ORDER ${(e.order ?? 'own').toUpperCase()}${e.distM !== undefined ? ` ${e.distM} M` : ''}${e.targetId !== undefined ? ` ${targetOf(world, myId, e.targetId)}` : ''} (${mateState(world, myId, e.otherId)})`, unlisted: true };
    if (e.type === 'squadNews' && e.shipId === myId && e.what === 'temper') return { title: '', line: '', good: true, log: `SQUADRON: TEMPER ${(e.temper ?? 'peaceful').toUpperCase()}`, unlisted: true };
    const m = squadMessage(e, world, myId); // CR-4a
    return m && maybeToast(m, 7000, `SQUADRON: ${m.title} (${mateState(world, myId, e.type === 'squadNews' ? e.otherId : -1)})`);
  },
  crew,
  (e, { myId }) => {
    const m = nameMessage(e, myId); // REP-1
    return m && maybeToast(m, 7000, `NAME: ${m.title}: ${m.line}`);
  },
  (e, { myId }) => {
    const m = refitMessage(e, myId, (i) => PORTS[i]?.name ?? '?'); // SH-1
    return m && { title: m.title, line: m.line, good: m.good, log: `SHIPYARD: ${m.line}` };
  },
  rumours,
  jobs,
  relief,
];

/** Everything the captain hears of one event. */
export function newsOf(e: SimEvent, to: Listener): News[] {
  return SPEAKERS.map((speak) => speak(e, to)).filter((n): n is News => n !== null);
}
