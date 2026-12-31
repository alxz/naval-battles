// FUN-1: the words of the small incidents on board (sim/aboard.ts): the card, what each answer brings, the messages. What is written on a button
// comes from the numbers of data/aboard.json, so it is always what happens. Pure: no Phaser, no page.
import { STEPS_PER_MINUTE } from '../sim/time';
import { sideName } from './goodName';
import { huntName } from '../sim/contracts';
import { ABOARD, answerDoes, answersOf, canAnswer } from '../sim/aboard';
import type { AnswerDoes } from '../sim/aboard';
import { roomFor } from '../sim/happenings';
import { PORTS } from '../sim/port';
import type { IncidentAnswer, IncidentKind, ShipState, SimEvent, World } from '../sim/types';
import type { FaceKey } from './crewPicture';
import type { TaskPin } from './jobPins';

export interface AnswerView<K extends string = IncidentAnswer> {
  key: K;
  label: string;
  does: string;
  on: boolean;
}
/** A card that asks: ECO-1b shares its plunder with it too. */
export interface AskView<K extends string = IncidentAnswer> {
  title: string;
  story: string;
  speech: string;
  face: FaceKey;
  answers: AnswerView<K>[];
}
export interface IncidentView extends AskView {
  kind: IncidentKind;
}

const TELL: Record<IncidentKind, { title: string; story: string; speech: string }> = {
  stowaway: { title: 'A STOWAWAY!', story: 'THE COOK FOUND A BOY BEHIND THE BISCUITS.', speech: 'DO NOT THROW ME OUT, SIR! I CAN CLIMB, AND I EAT VERY LITTLE.' },
  rat: { title: 'A RAT IN THE SOUP!', story: 'THE COOK LIFTED THE LID, AND THE DINNER LOOKED BACK AT HIM.', speech: 'THAT ONE IS NOT IN THE RECIPE, CAPTAIN.' },
  parrot: { title: 'WHOSE PARROT IS IT?', story: 'OLD TOM AND ONE-EYED PIERRE BOTH HOLD THE BIRD AND WILL NOT LET GO.', speech: 'HANDS OFF, YOU SEA COWS! (THAT WAS THE PARROT)' },
  water: { title: 'A SHIP HAILS US', story: 'THEIR WATER HAS GONE GREEN, AND THE NEXT PORT IS FAR.', speech: 'CAPTAIN! HAVE YOU A CASK OF WATER? OURS HAS FROGS IN IT.' },
  letter: { title: 'A SHIP HAILS US', story: 'HER MASTER HOLDS UP A SEALED LETTER.', speech: 'ARE YOU BOUND THAT WAY? IT IS FOR MY WIFE. DO NOT READ PAGE TWO.' },
  brother: { title: 'A SHIP HAILS US', story: 'A WOMAN AT THE RAIL WAVES HER SHAWL.', speech: 'MY BROTHER\'S SHIP WAS LOST NEAR HERE. SMOKE WAS SEEN ON A BEACH! WILL YOU LOOK?' },
};

const LABEL: Record<Exclude<IncidentAnswer, 'none'>, string> = {
  stay: 'LET HIM STAY', ashore: 'PUT HIM ASHORE AT THE NEXT PORT', cook: 'HE SHALL HELP THE COOK',
  laugh: 'LAUGH ABOUT IT', food: 'GIVE THEM THE OFFICERS\' DINNER', keep: 'THE RAT JOINS THE CREW',
  tom: 'IT IS TOM\'S. HE IS A GUNNER', pierre: 'IT IS PIERRE\'S. HE IS A CARPENTER', ship: 'IT IS THE SHIP\'S PARROT NOW',
  give: 'GIVE THEM A CASK', sell: 'SELL THEM A CASK', take: 'TAKE THE LETTER', look: 'WE WILL LOOK FOR HIM', no: 'NO TIME, FAIR WINDS!',
};

const FASTER = { guns: `GUNS LOAD ${Math.round((1 - ABOARD.cheerReload) * 100)}% FASTER`, mend: `REPAIRS ${Math.round((ABOARD.cheerMend - 1) * 100)}% FASTER` };

/** What an answer brings, in a few words. `room`: there is a place for one man more. */
export function doesWords(d: AnswerDoes, room: boolean, side = 'THEM'): string {
  const minutes = Math.round((d.guns ?? d.mend ?? 0) / 60);
  const cheer = [d.guns ? FASTER.guns : '', d.mend ? FASTER.mend : ''].filter((x) => x !== '').join(', ');
  return [
    d.thanks ? `YOUR NAME WITH ${side} +1` : '',
    d.pays ? `+${ABOARD.waterGold} GOLD` : '',
    d.costs ? `-${ABOARD.freshFoodGold} GOLD` : '',
    d.men ? (room ? `+${d.men} MAN` : 'NO ROOM IN THE CREW') : '',
    d.rumour ? 'HE KNOWS OF A WRECK' : '',
    d.guest ? 'THEY WILL THANK YOU: YOUR NAME THERE +1' : '',
    d.rat ? 'RATS FIND THINGS. WAIT AND SEE' : '',
    cheer === '' ? '' : `${cheer} FOR ${minutes} MIN`,
  ].filter((x) => x !== '').join('. ');
}

/** The card that waits for this captain, or null. */
export function incidentView(world: World, me: ShipState): IncidentView | null {
  const card = world.aboard?.[me.id]?.card;
  if (!card) return null;
  const kind = card.kind;
  const from = world.ships.find((s) => s.id === card.from);
  const side = card.side ? sideName(card.side) : 'THEM';
  const port = PORTS[card.port ?? -1]?.name.toUpperCase();
  const extra = (key: IncidentAnswer): string =>
    key === 'take' ? `TO ${port ?? 'THE PORT'} IN ${Math.round(ABOARD.letterSeconds / 60)} MIN: ${ABOARD.letterGold} GOLD, YOUR NAME WITH ${side} +1`
      : key === 'look' ? `THE BEACH IS MARKED. FOUND: ${ABOARD.brotherGold} GOLD, YOUR NAME WITH ${side} +1`
        : key === 'no' ? 'IT COSTS NOTHING' : '';
  return {
    kind, ...TELL[kind], face: kind, ...(from ? { story: `${huntName(from)} (${side}). ${TELL[kind].story}` } : {}),
    answers: answersOf(kind).map((key) => {
      const on = canAnswer(world, me, kind, key);
      return { key, label: LABEL[key as Exclude<IncidentAnswer, 'none'>], does: (extra(key) || doesWords(answerDoes(kind, key)!, roomFor(me) > 0, side)) + (on ? '' : ' (NOT ENOUGH GOLD)'), on };
    }),
  };
}

export interface AboardMessage {
  title: string;
  line: string;
  good: boolean;
  toast: boolean;
}

const DONE: Record<IncidentAnswer, string> = {
  stay: 'HE STAYS, AND TALKS WITHOUT END', ashore: 'HE SLEEPS IN THE SAIL LOCKER UNTIL THE NEXT PORT', cook: 'THE SOUP HAS A TASTE FOR THE FIRST TIME',
  laugh: 'THE CREW LAUGHS. THE COOK DOES NOT', food: 'THE CREW EATS LIKE ADMIRALS. THE OFFICERS EAT SOUP', keep: 'HE IS CALLED THE ADMIRAL AND HAS HIS OWN HAMMOCK',
  tom: 'TOM TEACHES IT TO COUNT GUNS', pierre: 'PIERRE TEACHES IT TO SAW. IT LEARNS THE NOISE', ship: 'IT SITS ON THE WHEEL AND GIVES ORDERS', none: '',
  give: 'THEY DRINK TO YOUR HEALTH. IN WATER', sell: 'THEY PAY, AND COUNT IT TWICE', take: 'THE LETTER IS IN YOUR CABIN. IT SMELLS OF ROSES', look: 'SMOKE ON A BEACH: IT IS ON YOUR CHART', no: '',
};

const NEWS: Record<IncidentKind, string> = { stowaway: 'THE STOWAWAY', rat: 'THE RAT', parrot: 'THE PARROT', water: 'WATER', letter: 'A LETTER ON BOARD', brother: 'THE LOST BROTHER' };

/** What the captain hears of it. */
export function aboardMessage(e: SimEvent, myId: number): AboardMessage | null {
  if (e.type === 'incidentDone' && e.shipId === myId && e.answer !== 'none' && e.answer !== 'no') {
    const cheer = [e.guns ? FASTER.guns : '', e.mend ? FASTER.mend : ''].filter((x) => x !== '');
    const facts = [
      e.men ? `+${e.men} MAN` : '',
      e.port !== undefined ? `IT GOES TO ${PORTS[e.port]?.name.toUpperCase() ?? 'THE PORT'}` : '',
      e.gold ? (e.answer === 'sell' ? `+${e.gold} GOLD` : e.gold > 0 ? `HE GIVES YOU ${e.gold} GOLD HE FOUND` : `${e.gold} GOLD`) : '',
      cheer.length ? `${cheer.join(', ')} FOR ${e.guns ?? e.mend} MIN` : '',
    ].filter((x) => x !== '');
    return { title: NEWS[e.kind], line: [DONE[e.answer], ...facts].join('. '), good: true, toast: true };
  }
  if (e.type !== 'aboardNews' || e.shipId !== myId) return null;
  if (e.what === 'boyAshore') return { title: 'THE BOY IS ASHORE', line: `${(PORTS[e.port ?? -1]?.name ?? 'THE PORT').toUpperCase()} THANKS YOU. HE WAVES A STOLEN BISCUIT`, good: true, toast: true };
  if (e.what === 'ratFound') return { title: 'THE SHIP\'S RAT', line: `HE DROPS SOMETHING SHINY ON YOUR BOOT: +${e.gold ?? 0} GOLD`, good: true, toast: true };
  if (e.what === 'letterDone') return { title: 'LETTER DELIVERED', line: `SHE READS IT TWICE AND LAUGHS AT PAGE TWO: +${e.gold ?? 0} GOLD`, good: true, toast: true };
  if (e.what === 'letterLate') return { title: 'THE LETTER IS OLD', line: 'NOBODY WAITS FOR IT NOW. THE COOK WRAPS FISH IN IT', good: true, toast: true };
  if (e.what === 'brotherFound') return { title: 'THE BROTHER IS FOUND!', line: `ALIVE, AND VERY HUNGRY. HIS SISTER SENDS ${e.gold ?? 0} GOLD`, good: true, toast: true };
  if (e.what === 'brotherLost') return { title: 'THE BEACH IS EMPTY', line: 'ANOTHER SHIP WAS THERE FIRST. LET US HOPE HE LIKES HER COOK', good: true, toast: true };
  return { title: 'THE CREW', line: 'THE GOOD CHEER IS OVER. BACK TO WORK AS USUAL', good: true, toast: false };
}

/** FUN-2: the pin of what he has promised to a ship: a letter's port, the brother's beach. */
export function errandPins(world: Pick<World, 'aboard' | 'tick'>, myId: number): TaskPin[] {
  const e = world.aboard?.[myId]?.errand;
  if (!e) return [];
  const min = Math.max(1, Math.ceil((e.untilTick - world.tick) / STEPS_PER_MINUTE));
  return [{ no: 0, mark: '?', x: e.x, y: e.y, note: `${e.kind === 'letter' ? 'THE LETTER' : 'THE BROTHER'} ${min} MIN` }];
}

/** The line of the ship card while the crew is cheerful, or null. */
export function cheerWords(world: World, me: ShipState): string | null {
  const a = world.aboard?.[me.id];
  if (!a || !me.cheer) return null;
  const left = (until: number | undefined): string => `${Math.max(1, Math.ceil(((until ?? 0) - world.tick) / STEPS_PER_MINUTE))} MIN`;
  return `GOOD CHEER: ${[me.cheer.guns ? `${FASTER.guns} (${left(a.guns)})` : '', me.cheer.mend ? `${FASTER.mend} (${left(a.mend)})` : ''].filter((x) => x !== '').join(', ')}`;
}
