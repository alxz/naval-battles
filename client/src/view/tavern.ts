// TAV-1: the words of the tavern window and of the rumour scroll. Pure: no Phaser, no DOM (scenes/TavernWindow.ts draws them).
import { TAVERN, buyProblem, houseOf, rumoursOf, tavernNight, tavernOffers } from '../sim/tavern';
import type { BuyRefusal } from '../sim/tavern';
import type { Port } from '../sim/port';
import type { Rumour, ShipState, World } from '../sim/types';
import { calledShip } from './arenaLog';
import { compassWord } from './gazette';

export interface TavernSeller {
  seller: number;
  name: string;
  about: string;
  price: number;
  /** buy: you may pay; heard: you have his rumour (tap: read it again); no: he is silent, `note` says why. */
  state: 'buy' | 'heard' | 'no';
  note: string;
}

export interface TavernView {
  name: string;
  keeper: string;
  scene: string;
  talk: string[];
  sellers: TavernSeller[];
  gold: number;
  /** TAV-2: the night's prices are on. */
  night: boolean;
}

export interface TavernInput {
  world: World;
  ports: readonly Port[];
  index: number;
  me: ShipState;
  /** The time of day in words (morning, day, evening, night), the number of the day. */
  phase: string;
  day: number;
  /** Ships lying in the harbour. */
  docked: number;
}

const WHY: Record<BuyRefusal, string> = {
  sunk: 'No ship, no talk.',
  port: 'Come into the port first.',
  offender: 'Nobody here will speak to a man the fort is looking for.',
  nothing: 'Has nothing worth your gold today.',
  full: `You follow ${TAVERN.maxHeld} rumours already.`,
  gold: 'Your purse is too light.',
};

const WHEN: Record<string, string> = {
  morning: 'The morning sun comes through the panes and a boy is still sweeping last night away',
  day: 'It is broad day and the shutters are half closed against the heat',
  evening: 'The lamps are being lit and the day\'s work walks in at the door',
  night: 'It is night: candles gutter, voices are low and somebody is singing badly',
};

/** What is going on in the room now. */
export function sceneText(input: TavernInput): string {
  const { world, ports, index, phase, docked } = input;
  const port = ports[index]!;
  const house = houseOf(port);
  const wet = (world.weather?.cells ?? []).find((c) => Math.hypot(c.x - port.x, c.y - port.y) < 900);
  const crowd = docked >= 5 ? 'Every bench is taken: the harbour is full of ships.' : docked >= 2 ? 'Crews from the ships in harbour share the long tables.' : 'With few ships in, there is room to stretch your legs.';
  const sky = wet ? (wet.kind === 'squall' ? ' A squall rattles the shutters and nobody is in a hurry to leave.' : wet.kind === 'snow' ? ' Snow, of all things, and the whole room is at the window.' : ' Rain drums on the roof and wet coats steam by the wall.') : '';
  return `${WHEN[phase] ?? WHEN.day}. ${crowd}${sky} ${house.keeper} watches the room from behind the counter.`;
}

/** The free talk of the day: worth nothing, the same all day, others tomorrow and next door. */
export function talkFor(index: number, day: number, count = TAVERN.talkPerDay): string[] {
  const n = TAVERN.talk.length;
  const out: string[] = [];
  let k = Math.abs(index * 7 + day * 11) % n;
  while (out.length < Math.min(count, n)) {
    if (!out.includes(TAVERN.talk[k]!)) out.push(TAVERN.talk[k]!);
    k = (k + 5) % n;
  }
  return out;
}

export function tavernView(input: TavernInput): TavernView {
  const { world, ports, index, me, day } = input;
  const house = houseOf(ports[index]!);
  const held = rumoursOf(world, me.id);
  const sellers = tavernOffers(world, index, me, ports).map((o): TavernSeller => {
    const mine = held.find((r) => r.port === index && r.seller === o.seller);
    const base = { seller: o.seller, name: o.name, about: o.about, price: o.price };
    if (o.heard) return { ...base, state: mine ? 'heard' : 'no', note: mine ? 'Told you already. Tap to read it again.' : 'Has said all he will today.' };
    const why = buyProblem(world, me, index, o, ports);
    return { ...base, state: why ? 'no' : 'buy', note: why ? WHY[why] : '' };
  });
  return { name: house.name, keeper: house.keeper, scene: sceneText(input), talk: talkFor(index, day), sellers, gold: Math.floor(me.gold ?? 0), night: tavernNight(world) };
}

const NATION_ADJ: Record<string, string> = { england: 'English', spain: 'Spanish', france: 'French', netherlands: 'Dutch', pirates: 'pirate' };

function where(from: Port, x: number, y: number): string {
  const d = Math.hypot(x - from.x, y - from.y);
  return d < 500 ? `just off ${from.name}` : `about ${(d / 1000).toFixed(1)} km to the ${compassWord(Math.atan2(y - from.y, x - from.x))} of ${from.name}`;
}

export interface RumourText {
  title: string;
  /** One line for the MESSAGES list and the GOALS scroll. */
  line: string;
  paragraphs: string[];
}

/** The rumour as it is told (the same words every time you read it). */
export function rumourText(world: World, r: Rumour, ports: readonly Port[]): RumourText {
  const here = ports[r.port]!;
  const house = houseOf(here);
  const seller = house.sellers[r.seller]?.[0] ?? 'A stranger';
  const open = `${seller} looks round the room, takes your coins and leans close.`;
  if (r.kind === 'treasure') {
    return {
      title: 'A CHART TO BURIED GOLD',
      line: `BURIED GOLD ON ${(r.place ?? 'AN ISLAND').toUpperCase()}`,
      paragraphs: [open, `"A man who owed me died of the fever. This was sewn in his coat. He buried it on ${r.place ?? 'an island'}, he said, and never got back for it."`, 'Your chart now has the circle. Sail there, find the X from close by, and dig (G).'],
    };
  }
  if (r.kind === 'merchant') {
    const s = world.ships.find((q) => q.id === r.targetId);
    const name = s ? calledShip(world, s.id) : 'a merchantman';
    const flag = s?.nation ? `${NATION_ADJ[s.nation] ?? ''} `.trimStart() : '';
    const from = ports[r.fromPort ?? -1]?.name ?? 'somewhere';
    const to = ports[r.toPort ?? -1]?.name ?? 'somewhere';
    return {
      title: 'A LADEN MERCHANT',
      line: `${name.toUpperCase()}: ${(r.good ?? 'CARGO').toUpperCase()} FOR ${to.toUpperCase()}`,
      paragraphs: [open, `"${flag}merchant, ${name}. She loaded ${r.good ?? 'cargo'} at ${from} and she is bound for ${to}."`, `"A fisherman saw her ${where(here, r.x, r.y)}. Ships move, Captain: do not sit over your mug."`],
    };
  }
  if (r.kind === 'outlaw') {
    const name = r.targetId !== undefined ? calledShip(world, r.targetId) : 'an outlaw';
    return {
      title: 'A PRICE ON A HEAD',
      line: `OUTLAW ${name.toUpperCase()}: ${r.gold ?? 0} GOLD`,
      paragraphs: [open, `"${name} has robbed one merchant too many. The Crown pays ${r.gold ?? 0} gold for her, sunk or taken, to a captain under a nation's flag."`, `"She was last seen ${where(here, r.x, r.y)}."`],
    };
  }
  return {
    title: 'A FULL CHEST ASHORE',
    line: `THE CHEST OF ${(r.place ?? 'A VILLAGE').toUpperCase()}: ${r.gold ?? 0} GOLD`,
    paragraphs: [open, `"${r.place ?? 'The village'}, ${where(here, r.x, r.y)}. They have not sent their gold away. I make it some ${r.gold ?? 0} pieces in the chest."`, `"There are about ${r.men ?? 0} men who will not care to part with it. Take your boats to the pier, and take enough hands."`],
  };
}
