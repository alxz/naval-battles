// GN-2d (your wish 20 Dec): the town gazette, a tab of the port card. Two columns, each with its heading: THE SEA THIS DAY (the
// weather and wind round the port, the ships seen in the harbour today, the latest news of fights at sea) and RUMOURS AND NOTICES
// (outlaws with a price, tavern talk from data/gazette.json chosen by the port and the day). Pure: the scene gives the facts.

import { shown, tr } from './lang';
import gazetteJson from '../data/gazette.json';

export interface GazetteItem {
  title: string;
  text: string;
}

export interface GazetteColumn {
  head: string;
  items: GazetteItem[];
}

export interface Gazette {
  masthead: string;
  dateline: string;
  columns: GazetteColumn[];
}

export interface GazetteCell {
  kind: string; // rain, squall, snow
  dx: number; // metres from the port, east
  dy: number; // metres from the port, south
}

export interface GazetteInput {
  portName: string;
  portIndex: number;
  /** The game day (0 = the first) and the time of day in words. */
  day: number;
  timeWord: string;
  wind: { fromRad: number; strength: number };
  cells: readonly GazetteCell[];
  /** Ships seen in the harbour today (names), newest last. */
  visitors: readonly string[];
  /** Latest news of the sea, newest last. */
  news: readonly string[];
  /** Outlaws with a price on their head. */
  wanted: readonly { name: string; price: number }[];
}

const RUMOURS: readonly (readonly [string, string])[] = (gazetteJson.rumours as string[][]).map((r) => [r[0] ?? '', r[1] ?? ''] as const);
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Compass word for a direction in sim radians (0 = east, clockwise). */
export function compassWord(rad: number): string {
  const bearing = (((rad * 180) / Math.PI + 90) % 360 + 360) % 360; // 0 = north
  return POINTS[Math.round(bearing / 45) % 8]!;
}

export function windWords(fromRad: number, strength: number): string {
  const s = strength < 0.15 ? 'Hardly a breath of wind' : strength < 0.35 ? 'A light breeze' : strength < 0.65 ? 'A fresh breeze' : 'A strong wind';
  return `${s} from the ${compassWord(fromRad)}.`;
}

/** Three rumours for this port and day: the same all day, others tomorrow and in the next town. */
export function rumoursFor(portIndex: number, day: number, count = 3): (readonly [string, string])[] {
  const out: (readonly [string, string])[] = [];
  if (RUMOURS.length === 0) return out;
  let k = Math.abs((portIndex * 7 + day * 13) % RUMOURS.length);
  const step = 5; // gcd with the list length 1 for 24 lines
  while (out.length < Math.min(count, RUMOURS.length)) {
    const r = RUMOURS[k]!;
    if (!out.includes(r)) out.push(r);
    k = (k + step) % RUMOURS.length;
  }
  return out;
}

const KIND_WORD: Record<string, string> = { rain: 'Rain', squall: 'A squall', snow: 'Snow' };

/** L10N-5: a line of the gazette in the player's language. The ships in the harbour are a list: each one is told apart. */
export function gazetteLine(text: string): string {
  const seen = /^Seen in the harbour today: (.*)\.$/.exec(text);
  return seen ? tr('Seen in the harbour today: {0}.', seen[1]!.split(', ').map(shown).join(', ')) : shown(text);
}

export function gazette(input: GazetteInput): Gazette {
  const sea: GazetteItem[] = [];
  const near = input.cells
    .map((c) => ({ ...c, d: Math.hypot(c.dx, c.dy) }))
    .filter((c) => c.d <= 6000)
    .sort((a, b) => a.d - b.d)
    .slice(0, 2);
  const sky = near.length === 0
    ? 'Fair skies all round, the harbour master says.'
    : near.map((c) => `${KIND_WORD[c.kind] ?? 'Weather'} ${c.d < 600 ? 'over the town' : `${(c.d / 1000).toFixed(1)} km to the ${compassWord(Math.atan2(c.dy, c.dx))}`}.`).join(' ');
  sea.push({ title: 'WEATHER', text: `${windWords(input.wind.fromRad, input.wind.strength)} ${sky}` });
  const v = [...new Set(input.visitors)].slice(-6);
  sea.push({ title: 'IN THE HARBOUR', text: v.length === 0 ? 'A quiet day on the quays: no ship came in.' : `Seen in the harbour today: ${v.join(', ')}.` });
  const news = input.news.slice(-3).reverse();
  if (news.length === 0) sea.push({ title: 'FROM THE SEA', text: 'No news of fighting. The sea is calm, or the survivors are silent.' });
  else news.forEach((n, i) => sea.push({ title: i === 0 ? 'FROM THE SEA' : 'ALSO', text: n }));
  const notes: GazetteItem[] = [];
  for (const w of [...input.wanted].sort((a, b) => b.price - a.price).slice(0, 2)) notes.push({ title: 'WANTED', text: `${w.name}. The Crown pays ${w.price} gold.` });
  for (const [title, text] of rumoursFor(input.portIndex, input.day)) notes.push({ title, text });
  return {
    masthead: `THE ${input.portName.toUpperCase()} GAZETTE`,
    dateline: `Day ${input.day + 1}, ${input.timeWord}`,
    columns: [
      { head: 'THE SEA THIS DAY', items: sea },
      { head: 'RUMOURS AND NOTICES', items: notes },
    ],
  };
}
