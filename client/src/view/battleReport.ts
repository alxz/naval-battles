// LOG-1: one fight for people (a storm of a village, a boarding) in words, and once more as one line of JSON for tools/fights.py.
// What each side KNEW stands next to what was TRUE; every choice of a computer has its reason. Pure: no Phaser.
import { STEPS_PER_SECOND } from '../sim/time';
import { styleBeats } from '../sim/boarding2';
import type { AttackPlan, BattleReport, Commander, DefencePlan, MindWhy, ReportOrder, ReportRound, TrailEnd, WaveStyle } from '../sim/types';

/** The first word of the JSON line: the Python tool looks for it. */
export const FIGHT_JSON = 'FIGHT-JSON ';

const WHY: Record<MindWhy, string> = {
  cry: 'believed their shout',
  counter: 'answers the last style',
  strength: 'by the strength of the crew',
  habit: 'its habit',
  guess: 'a guess',
  small: 'too few men to split: all by the gate',
  split: 'one of its splits',
  weak: 'most men where the watch is thin',
  plain: 'most men by the gate',
  sworn: 'it came for this village',
  few: 'too few men left',
  odds: 'the odds are poor',
  path: 'a small party goes round through the forest',
  gate: 'all by the gate',
  even: 'on all roads, the most by the gate',
  sides: 'round by both sides',
  left: 'most men by the left',
  right: 'most men by the right',
  deed: 'first a secret deed',
  whisper: 'as the man inside whispers',
};

const BY: Record<Commander, string> = { human: 'a person', bosun: 'the bosun', bot: 'a bot', elder: 'the elder', village: 'the village' };

const WATCH = { human: 'posted by the captain on the walls', order: 'as the captain ordered', 'elder saw': 'the elder saw where they go', habit: 'its habit' } as const;

const SIDE = ['left', 'gate', 'right'] as const;
const TRAIL: Record<TrailEnd, string> = { passed: 'the forest party comes out UNSEEN and strikes in the back', noticed: 'the forest party is SEEN: they wait for it', late: 'felled trees on the forest path: the party is LATE' };

const GUNS = { salvo: 'the ship fires a BROADSIDE at the gate', gate: 'the FIELD GUN shoots the gate down', grape: 'the FIELD GUN fires grape', silent: 'they rush the field gun: NO SHOT', lost: 'the FIELD GUN is lost' } as const;

const clock = (tick: number): string => {
  const s = Math.floor(tick / STEPS_PER_SECOND);
  const two = (n: number): string => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};

const scored = (n: number | undefined): string => (n === undefined ? '' : `, score ${n}`);

function boardMen(p: AttackPlan | DefencePlan): string {
  const things = Object.entries(p).filter(([, v]) => v === true).map(([k]) => k);
  const men = 'boarders' in p ? `${p.boarders} over the side, ${p.snipers} in the tops, ${p.holders} at the ropes` : `${p.line1}+${p.line2} in line, ${p.snipers} in the tops, ${p.cutters} with axes`;
  return ` [${men}${things.length > 0 ? `; ${things.join(', ')}` : ''}]`;
}

function orderText(o: ReportOrder): string {
  const why = o.why ? `: ${WHY[o.why]}${scored(o.score)}` : '';
  const cry = o.cry === undefined ? '' : o.cry === o.style ? '; shouted the truth' : `; shouted ${o.cry.toUpperCase()}, a lie`;
  return `${o.style.toUpperCase()} (${BY[o.by]}${why}${cry})${o.board ? boardMen(o.board) : ''}`;
}

const edge = (a: WaveStyle, d: WaveStyle): string => (styleBeats(a, d) ? 'the attackers have the better style' : styleBeats(d, a) ? 'the defenders have the better style' : 'the same style');

function roundLines(r: ReportRound): string[] {
  const place = r.phase === 'wave' ? 'wave' : r.phase === 'citadel' ? 'the strong house' : `the ${r.phase}`;
  const dice = r.dice && r.dice.length > 0 ? `; dice ${r.dice.map(([a, d]) => `${a}:${d}`).join(' ')}` : '';
  return [
    `  ${r.n}. ${place}: ${r.menA.join('/')} men v ${r.menD.join('/')}, spirit ${r.spiritA} v ${r.spiritD}`,
    `     attack  ${orderText(r.a)}`,
    `     defence ${orderText(r.d)}`,
    ...(r.whisper ? [`     the man inside whispers: ${r.whisper} (${r.whisper === r.d.style ? 'true' : 'wrong'})`] : []),
    `     ${edge(r.a.style, r.d.style)}${dice}; lost ${r.lostA} v ${r.lostD}${r.ropes !== undefined ? `, ${r.ropes} ropes hold` : ''}`,
    ...(r.ambush ? [`     the AMBUSH breaks out: ${r.ambush.lost} of the attackers fall`] : []),
    ...(r.guns ?? []).map((g) => `     ${GUNS[g.what]}${g.fell > 0 ? `: ${g.fell} of the defenders fall` : ''}`),
    ...(r.relief ? [`     ${r.relief.what === 'came' ? `the RELIEF is in: ${r.relief.men} men` : `the RELIEF runs into men on the road: ${r.relief.fell} fall (they kill ${r.relief.lostA}), ${r.relief.men} ${r.relief.what === 'held' ? 'come a round later' : 'run home'}`}`] : []),
    ...(r.trail ? [`     ${TRAIL[r.trail]}`] : []),
  ];
}

function endText(r: BattleReport): string {
  const n = `${r.rounds.length} ${r.kind === 'village' ? 'round' : 'wave'}${r.rounds.length === 1 ? '' : 's'}`;
  const why = r.endWhy ? ` (${WHY[r.endWhy]}${scored(r.endScore)})` : '';
  const taken = r.kind === 'village' ? 'the village is TAKEN' : 'the ship is TAKEN';
  const words: Record<BattleReport['end'], string> = {
    won: taken,
    terms: 'they GIVE UP on terms',
    yielded: 'the defender STRIKES',
    lost: 'the attack is BEATEN OFF',
    withdrew: 'the attacker GOES BACK',
    declined: 'NO ATTACK: the attacker goes away',
    ransom: 'a RANSOM is paid',
    parted: 'all ropes are cut, the ships PART',
    cut: 'the fight was CUT SHORT',
  };
  return `  end: ${words[r.end]}${why} after ${n}; lost ${r.lostA} v ${r.lostD}${r.gold > 0 ? `; ${r.gold} gold` : ''}`;
}

export interface FightNames {
  att: string;
  def: string;
}

/** The report in words. */
export function fightText(r: BattleReport, no: number, names: FightNames): string {
  const v = r.village;
  const out = [`FIGHT ${no}  ${clock(r.from)}-${clock(r.to)}  ${v ? `VILLAGE ${v.name} (${v.kind}, held by ${v.owner})` : `BOARDING of ${names.def}`}${r.night ? ', night' : ''}`];
  out.push(`  attacker: ${names.att}, ${r.attMen} men, led by ${BY[r.attBy]}${v?.nature && v.nature !== 'steady' ? `, ${v.nature.toUpperCase()}` : ''}`);
  if (v) {
    if (r.defId !== undefined) out.push(`  its captain: ${names.def}`);
    out.push(`  knew: flag ${v.shown}, about ${v.guess} men${v.spied ? ', a spy saw the watch' : ''}`);
    out.push(`  true: held by ${v.owner}, ${r.defMen} men, ${v.guns} guns${v.watch.length > 0 ? `, watch ${v.watch.join('/')} (${WATCH[v.watchBy]})` : ''}${v.arms ? `, arms: ${v.arms}` : ''}`);
    if (v.torches !== undefined) out.push(`  night: the attackers come ${v.torches ? 'with TORCHES' : 'WITHOUT LIGHTS'}${(v.fireAt ?? -1) >= 0 ? `; a bonfire lights the ${SIDE[v.fireAt!]} road` : ''}`);
    if (v.burn) out.push(`  the field BURNS (set alight by the ${v.burn.by === 'a' ? 'attackers' : 'defenders'}): smoke over ${v.burn.smoke === 'village' ? 'the village' : v.burn.smoke === 'beach' ? 'the beach' : `the ${v.burn.smoke} road`}`);
    if (v.salvo) out.push(`  the SHIP fires first (${Math.round(v.salvo * 100)}% of a full broadside): the village is awake`);
    if (v.grape) out.push('  a GUN of the village points at the gate');
    if (v.siege) out.push(`  before: a SIEGE of ${v.siege.watches} watches: courage -${v.siege.worn}, ${v.siege.fled} slipped away${v.siege.sorties > 0 ? `, ${v.siege.sorties} sorties` : ''}`);
    if (v.relief) out.push(`  RELIEF on the way: ${v.relief.men} men from ${v.relief.from === 'ship' ? 'a ship' : 'the next village'}, in ${v.relief.rounds} rounds`);
    if (v.ambush) out.push(`  AMBUSH: ${v.ambush.men} men hide in the bushes by the ${SIDE[v.ambush.road]} road`);
    out.push(`  land: left ${v.land[0]}, gate ${v.land[1]}, right ${v.land[2]}`);
    if (v.deeds.length > 0) out.push(`  before: ${v.deeds.map((d) => `${d.deed} ${d.ok ? 'done' : 'FAILED'}`).join(', ')}`);
    if (v.insider) out.push(`  a man INSIDE the village: ${v.insider === 'spy' ? 'the spy stayed' : v.insider === 'informer' ? 'an informer from a tavern' : 'but he was BOUGHT and lies'}`);
    if (v.straw) out.push(`  MEN OF STRAW: ${v.straw.men} on the ${SIDE[v.straw.road]} road`);
    if (v.revolt !== undefined) out.push(`  REVOLT: the villagers rise, ${v.revolt} of the guard must hold the square`);
    if (v.men.length > 0) out.push(`  plan: ${v.men.join('/')} men with ${v.means.join('/')}${v.why ? `: ${WHY[v.why]}${scored(v.score)}` : ''}`);
    for (const p of v.plans ?? []) out.push(`    it weighed: ${WHY[p.why]}, ${p.men} men: wins ${Math.round(p.win * 100)}%, loses ${Math.round(p.loss * 100)}% of them`);
  } else out.push(`  defender: ${r.defMen} men`);
  for (const round of r.rounds) out.push(...roundLines(round));
  out.push(endText(r));
  return out.join('\n');
}

/** The same as one line for a program. */
export function fightJson(r: BattleReport, no: number, names: FightNames, build: string): string {
  return FIGHT_JSON + JSON.stringify({ no, build, att: names.att, def: names.def, ...r });
}
