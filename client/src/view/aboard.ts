// FUN-1: the words of the small incidents on board (sim/aboard.ts): the card, what each answer brings, the messages. What is written on a button
// comes from the numbers of data/aboard.json, so it is always what happens. Pure: no Phaser, no page.
import { ABOARD, answerDoes, answersOf, canAnswer } from '../sim/aboard';
import type { AnswerDoes } from '../sim/aboard';
import { roomFor } from '../sim/happenings';
import { PORTS } from '../sim/port';
import type { IncidentAnswer, IncidentKind, ShipState, SimEvent, World } from '../sim/types';
import type { FaceKey } from './crewPicture';

export interface AnswerView {
  key: IncidentAnswer;
  label: string;
  does: string;
  on: boolean;
}
export interface IncidentView {
  kind: IncidentKind;
  title: string;
  story: string;
  speech: string;
  face: FaceKey;
  answers: AnswerView[];
}

const TELL: Record<IncidentKind, { title: string; story: string; speech: string }> = {
  stowaway: { title: 'A STOWAWAY!', story: 'THE COOK FOUND A BOY BEHIND THE BISCUITS.', speech: 'DO NOT THROW ME OUT, SIR! I CAN CLIMB, AND I EAT VERY LITTLE.' },
  rat: { title: 'A RAT IN THE SOUP!', story: 'THE COOK LIFTED THE LID, AND THE DINNER LOOKED BACK AT HIM.', speech: 'THAT ONE IS NOT IN THE RECIPE, CAPTAIN.' },
  parrot: { title: 'WHOSE PARROT IS IT?', story: 'OLD TOM AND ONE-EYED PIERRE BOTH HOLD THE BIRD AND WILL NOT LET GO.', speech: 'HANDS OFF, YOU SEA COWS! (THAT WAS THE PARROT)' },
};

const LABEL: Record<Exclude<IncidentAnswer, 'none'>, string> = {
  stay: 'LET HIM STAY', ashore: 'PUT HIM ASHORE AT THE NEXT PORT', cook: 'HE SHALL HELP THE COOK',
  laugh: 'LAUGH ABOUT IT', food: 'GIVE THEM THE OFFICERS\' DINNER', keep: 'THE RAT JOINS THE CREW',
  tom: 'IT IS TOM\'S. HE IS A GUNNER', pierre: 'IT IS PIERRE\'S. HE IS A CARPENTER', ship: 'IT IS THE SHIP\'S PARROT NOW',
};

const FASTER = { guns: `GUNS LOAD ${Math.round((1 - ABOARD.cheerReload) * 100)}% FASTER`, mend: `REPAIRS ${Math.round((ABOARD.cheerMend - 1) * 100)}% FASTER` };

/** What an answer brings, in a few words. `room`: there is a place for one man more. */
export function doesWords(d: AnswerDoes, room: boolean): string {
  const minutes = Math.round((d.guns ?? d.mend ?? 0) / 60);
  const cheer = [d.guns ? FASTER.guns : '', d.mend ? FASTER.mend : ''].filter((x) => x !== '').join(', ');
  return [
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
  const kind = world.aboard?.[me.id]?.card?.kind;
  if (!kind) return null;
  return {
    kind, ...TELL[kind], face: kind,
    answers: answersOf(kind).map((key) => {
      const on = canAnswer(world, me, kind, key);
      return { key, label: LABEL[key as Exclude<IncidentAnswer, 'none'>], does: doesWords(answerDoes(kind, key)!, roomFor(me) > 0) + (on ? '' : ' (NOT ENOUGH GOLD)'), on };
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
};

const NEWS: Record<IncidentKind, string> = { stowaway: 'THE STOWAWAY', rat: 'THE RAT', parrot: 'THE PARROT' };

/** What the captain hears of it. */
export function aboardMessage(e: SimEvent, myId: number): AboardMessage | null {
  if (e.type === 'incidentDone' && e.shipId === myId && e.answer !== 'none') {
    const cheer = [e.guns ? FASTER.guns : '', e.mend ? FASTER.mend : ''].filter((x) => x !== '');
    const facts = [
      e.men ? `+${e.men} MAN` : '',
      e.gold ? (e.gold > 0 ? `HE GIVES YOU ${e.gold} GOLD HE FOUND` : `${e.gold} GOLD`) : '',
      cheer.length ? `${cheer.join(', ')} FOR ${e.guns ?? e.mend} MIN` : '',
    ].filter((x) => x !== '');
    return { title: NEWS[e.kind], line: [DONE[e.answer], ...facts].join('. '), good: true, toast: true };
  }
  if (e.type !== 'aboardNews' || e.shipId !== myId) return null;
  if (e.what === 'boyAshore') return { title: 'THE BOY IS ASHORE', line: `${(PORTS[e.port ?? -1]?.name ?? 'THE PORT').toUpperCase()} THANKS YOU. HE WAVES A STOLEN BISCUIT`, good: true, toast: true };
  if (e.what === 'ratFound') return { title: 'THE SHIP\'S RAT', line: `HE DROPS SOMETHING SHINY ON YOUR BOOT: +${e.gold ?? 0} GOLD`, good: true, toast: true };
  return { title: 'THE CREW', line: 'THE GOOD CHEER IS OVER. BACK TO WORK AS USUAL', good: true, toast: false };
}

/** The line of the ship card while the crew is cheerful, or null. */
export function cheerWords(world: World, me: ShipState): string | null {
  const a = world.aboard?.[me.id];
  if (!a || !me.cheer) return null;
  const left = (until: number | undefined): string => `${Math.max(1, Math.ceil(((until ?? 0) - world.tick) / 1800))} MIN`;
  return `GOOD CHEER: ${[me.cheer.guns ? `${FASTER.guns} (${left(a.guns)})` : '', me.cheer.mend ? `${FASTER.mend} (${left(a.mend)})` : ''].filter((x) => x !== '').join(', ')}`;
}
