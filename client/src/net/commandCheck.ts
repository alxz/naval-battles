/**
 * AUD-1a: what is INSIDE a command that came over the network. TypeScript checks our own code only; a message is text that anybody on the
 * LAN can write, so its fields must be looked at while the game runs. A bad rudder ("left" instead of a number) used to turn the places
 * of all ships into NaN, and a route without points stopped the host.
 *
 * One small check per command. The table has a line for EVERY command a client may send: a new command without a line does not compile.
 * The good messages are the same as before; only broken ones are refused. Pure TypeScript.
 */
import { AMMO } from '../sim/data';
import { REFIT_PLACES } from '../sim/refit';
import { FACTIONS } from '../sim/career';
import { MIND_WHYS } from '../sim/types';
import { MANOEUVRES } from '../sim/manoeuvre';
import type { IncidentAnswer, AttackPlan, Command, DefencePlan, PrizeChoice, Side, AssaultMeans, WaveStyle } from '../sim/types';

/** The host's own commands: a client may never send them. */
type HostOnly = 'setWind' | 'setNet' | 'placeShip' | 'addCaptain' | 'removeCaptain' | 'setBot' | 'grantMap' | 'newLife' | 'learnSkill' | 'governor' | 'squadOrder' | 'squadTemper' | 'squadMen' | 'squadSwap' | 'setStores' | 'goEasy' | 'shareOut' | 'squadLeave';
export type ClientCommandType = Exclude<Command['type'], HostOnly>;

/** The fields of a message, nothing known about them yet. */
type Fields = Readonly<Record<string, unknown>>;
/** Says what is wrong, or null when the field is fine. */
type Check = (f: Fields) => string | null;

/** No number of the game is near this (the sea is some 10 km wide). */
const BIG = 1e6;
const MAX_ROUTE_POINTS = 50;
const MAX_CHART_NAMES = 500;
const MAX_NAME = 80;

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= BIG;
const isObject = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);

const number = (key: string): Check => (f) => (isNumber(f[key]) ? null : `${key} is not a number`);
const whole = (key: string): Check => (f) => (isNumber(f[key]) && Number.isInteger(f[key]) ? null : `${key} is not a whole number`);
const count = (key: string): Check => (f) => (isNumber(f[key]) && f[key] >= 0 ? null : `${key} is not a count`);
const flag = (key: string): Check => (f) => (typeof f[key] === 'boolean' ? null : `${key} is not true or false`);
const word = (key: string, allowed: readonly string[]): Check => (f) => (allowed.some((w) => w === f[key]) ? null : `${key} is an unknown word`);
/** The field may be missing; when it is there it must be right. */
const maybe = (key: string, check: Check): Check => (f) => (f[key] === undefined ? null : check(f));
const all = (...checks: readonly Check[]): Check => (f) => {
  for (const check of checks) {
    const problem = check(f);
    if (problem) return problem;
  }
  return null;
};
const nothing: Check = () => null;
/** LOG-1: a reason from a browser: only its bosun gives one, and only a word of the list (it goes into the logs of all). */
const mind: Check = (f) => {
  const m = f['mind'];
  return isObject(m) && m['by'] === 'bosun' && MIND_WHYS.some((w) => w === m['why']) && (m['score'] === undefined || isNumber(m['score'])) && m['nature'] === undefined && m['plans'] === undefined ? null : 'mind is not a reason';
};
/** One entry for each of the three roads of a village. */
const three = (key: string, ok: (v: unknown) => boolean): Check => (f) => {
  const list = f[key];
  return Array.isArray(list) && list.length === 3 && list.every(ok) ? null : `${key} is not a list of three`;
};
const isCount = (v: unknown): boolean => isNumber(v) && v >= 0;
const MEANS: readonly AssaultMeans[] = ['axes', 'fire', 'smoke', 'grenades', 'powder', 'gun'];

const SIDES_OF_FIRE: readonly Side[] = ['port', 'starboard', 'stern', 'bow'];
const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];
const PRIZE_CHOICES: readonly PrizeChoice[] = ['take', 'prize', 'sink', 'release'];

const points: Check = (f) => {
  const list = f['points'];
  if (!Array.isArray(list)) return 'points is not a list';
  if (list.length > MAX_ROUTE_POINTS) return 'too many points';
  return list.every((p: unknown) => isObject(p) && isNumber(p['x']) && isNumber(p['y'])) ? null : 'a point is not a place';
};
const known: Check = (f) => {
  const list = f['known'];
  if (!Array.isArray(list)) return 'known is not a list';
  return list.length <= MAX_CHART_NAMES && list.every((n: unknown) => typeof n === 'string' && n.length <= MAX_NAME) ? null : 'known is not a list of names';
};

// `satisfies` with every key of the plan: a new field of a plan must get its check here too.
const ATTACK = { ropes: count('ropes'), boarders: count('boarders'), snipers: count('snipers'), holders: count('holders'), style: word('style', STYLES), grape: flag('grape'), grenades: flag('grenades'), armour: flag('armour'), rum: flag('rum'), aim: maybe('aim', word('aim', ['cutters', 'officer'])) } satisfies Record<keyof AttackPlan, Check>;
const DEFENCE = { line1: count('line1'), line2: count('line2'), snipers: count('snipers'), cutters: count('cutters'), style: word('style', STYLES), nets: flag('nets'), grenades: flag('grenades'), armour: flag('armour'), rum: flag('rum'), aim: maybe('aim', word('aim', ['boarders', 'officer'])) } satisfies Record<keyof DefencePlan, Check>;
const attackPlan = all(...Object.values(ATTACK));
const defencePlan = all(...Object.values(DEFENCE));
const plan: Check = (f) => {
  const p = f['plan'];
  if (!isObject(p)) return 'plan is not a plan';
  if ('boarders' in p && 'line1' in p) return 'plan is for both sides'; // the ship's side decides which one is used
  const problem = 'boarders' in p ? attackPlan(p) : defencePlan(p);
  return problem ? `plan: ${problem}` : null;
};

const CHECKS: Readonly<Record<ClientCommandType, Check>> = {
  setRudder: all(number('value'), maybe('auto', flag('auto'))),
  setSails: all(number('value'), maybe('auto', flag('auto'))),
  setLanterns: flag('on'),
  setElevation: number('valueDeg'),
  setAmmo: word('ammo', AMMO.order),
  fire: all(word('side', SIDES_OF_FIRE), maybe('trainDeg', number('trainDeg'))),
  fireAt: all(number('x'), number('y'), maybe('targetId', whole('targetId')), maybe('volley', flag('volley')), maybe('settle', number('settle')), maybe('single', flag('single'))),
  setRoute: all(points, maybe('known', known)),
  clearRoute: nothing,
  setCourse: number('headingRad'),
  manoeuvre: all(word('order', MANOEUVRES), whole('targetId')),
  setOrders: (f) => (isObject(f['orders']) ? null : 'orders is not a table'), // the words inside are cleaned by sim/orders.ts cleanOrders
  callHelp: nothing,
  jettison: nothing,
  dig: nothing,
  prizeDecision: all(whole('prizeId'), word('choice', PRIZE_CHOICES)),
  board: whole('targetId'),
  boardPlan: plan,
  boardParley: number('share'),
  boardAnswer: all(word('answer', ['accept', 'refuse', 'counter']), maybe('share', number('share'))),
  boardLeave: nothing,
  boardYield: nothing,
  callBoats: nothing,
  acceptContract: whole('offer'),
  abandonContract: nothing,
  buyRefit: word('place', REFIT_PLACES),
  incident: word('answer', ['stay', 'ashore', 'cook', 'laugh', 'food', 'keep', 'tom', 'pierre', 'ship', 'give', 'sell', 'take', 'look', 'no', 'none'] satisfies IncidentAnswer[]),
  diceStart: nothing,
  diceBid: all(whole('count'), whole('face')),
  diceCall: nothing,
  diceNext: nothing,
  diceLeave: nothing,
  mendName: word('side', FACTIONS),
  buyRumour: all(whole('seller'), maybe('turn', number('turn'))),
  dropRumour: whole('rumourId'),
  villageLand: whole('villageId'),
  villageWithdraw: maybe('mind', mind),
  villageAttack: all(three('men', isCount), three('means', (v) => MEANS.some((m) => m === v)), maybe('style', word('style', STYLES)), maybe('torches', flag('torches')), maybe('burn', flag('burn')), maybe('salvo', flag('salvo')), maybe('mind', mind)),
  villageSiege: flag('on'),
  villageBlock: flag('on'),
  villageSortie: whole('villageId'),
  villageCounter: whole('villageId'),
  villageRound: all(word('style', STYLES), maybe('block', flag('block')), maybe('help', three('help', (v) => typeof v === 'boolean')), maybe('citadel', word('citadel', ['terms', 'storm'])), maybe('mind', mind)),
  villageDeed: all(word('deed', ['spy', 'bribe', 'gate', 'buy', 'revolt']), maybe('road', count('road'))),
  villageWatch: all(whole('villageId'), word('watch', ['auto', 'even', 'gate', 'sides', 'left', 'right'])),
  mendFirst: all(word('wound', ['auto', 'fire', 'leak', 'rudder', 'mast', 'jib', 'gun']), maybe('side', word('side', ['port', 'starboard']))),
  villageArms: all(whole('villageId'), word('arms', ['auto', 'pikes', 'muskets', 'water'])),
  villageAnswer: all(whole('villageId'), flag('accept')),
  villageCommand: all(whole('villageId'), flag('on')),
  villagePosts: all(whole('villageId'), three('men', isCount)),
  villageTrick: all(whole('villageId'), word('trick', ['none', 'ambush', 'fire', 'burn', 'grape', 'dummies'])),
  villageHelp: all(whole('villageId'), count('men')),
  villageDefend: all(whole('villageId'), word('style', STYLES)),
  villageCrew: whole('ashore'),
  villageLeave: nothing,
};

/** A Map, not the object itself: a type like "constructor" must not find anything. */
const TABLE: ReadonlyMap<string, Check> = new Map(Object.entries(CHECKS));

/** The commands a client may send, and only for his own ship. */
export const CLIENT_COMMANDS: readonly string[] = [...TABLE.keys()];

/** Is this a command that a client may send at all? */
export function isClientCommand(type: string): boolean {
  return TABLE.has(type);
}

/** What is wrong with the fields of this command, or null when they are fine. */
export function fieldProblem(type: string, fields: object): string | null {
  const check = TABLE.get(type);
  return check ? check(fields as Fields) : `unknown command ${type}`;
}
