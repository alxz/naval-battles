// CR-3a: the words and the numbers of the governor's window. Pure: no Phaser, no page (scenes/LevelsWindow.ts shows it).
import governorsJson from '../data/governors.json';
import { goldOf } from '../sim/boarding';
import type { Faction } from '../sim/career';
import { SHIP_CLASSES } from '../sim/data';
import { GOVERNOR, governorProblem, hostsOf, letterFoes, letterPrice, pardonPrice, receives, rewardGold, speaksFor, trusts } from '../sim/governor';
import type { GovernorRefusal } from '../sim/governor';
import { contractOf, dropCost, huntName, slotOf } from '../sim/contracts';
import { JOBS, governorJob } from '../sim/governorJobs';
import { PORTS } from '../sim/port';
import type { Port } from '../sim/port';
import type { GovernorDeal, ShipState, SimEvent, World } from '../sim/types';
import { factionName } from './careerView';
import { MEND_REFUSED, dropWords, promiseWords } from './goodName';
import { mendPrice, mendProblem } from '../sim/goodName';
import { dropPrice, jobBonus, levelWith, standingOf } from '../sim/standing';
import { HOST_H, HOST_W, hostPicture } from './governorPicture';
import type { LevelRow, LevelsView } from './levels';

interface HostWords {
  office: string;
  tab: string;
  name: string;
  calm: string;
  ours: string;
  angry: string;
  taken: string;
}
export const HOST_WORDS: Record<Faction, HostWords> = governorsJson;
const OF: Record<string, string> = { england: 'ENGLISH', spain: 'SPANISH', france: 'FRENCH' };

const REFUSED: Record<GovernorRefusal, string> = {
  name: 'YOUR NAME IS BAD HERE',
  shut: 'YOU DROPPED HIS WORK: NOT TODAY',
  sunk: 'YOU HAVE NO SHIP',
  port: 'COME INTO THE PORT',
  here: 'NOT HERE',
  foe: 'MAKE PEACE FIRST',
  have: 'YOU HAVE A LETTER ALREADY',
  peace: 'YOU ARE AT PEACE',
  letter: 'GIVE BACK YOUR LETTER FIRST',
  gold: 'NOT ENOUGH GOLD',
  busy: 'ONE JOB AT A TIME',
  none: 'COME BACK TOMORROW',
};

/** The least and the most a ship brings. */
export function rewardWords(): string {
  const all = Object.keys(SHIP_CLASSES).map((c) => rewardGold(c));
  return `${Math.min(...all)}-${Math.max(...all)} GOLD`;
}

/** The row's key says what is asked: `letter:spain`. */
export function dealOf(key: string): { deal: GovernorDeal; faction: string } | null {
  const [deal, faction] = key.split(':');
  return (deal === 'letter' || deal === 'return' || deal === 'pardon' || deal === 'job') && faction ? { deal, faction } : null;
}

/** Can somebody in this port make peace for him? (A sign on the button.) */
export function peaceHere(me: Pick<ShipState, 'foes'>, port: Pick<Port, 'owner' | 'haven'> | undefined): boolean {
  return hostsOf(port).some((h) => speaksFor(h, me).some((s) => me.foes?.includes(s.faction)));
}

const plus = (bonus: number | undefined): string => (bonus ? `+${bonus}` : '');

/** REP-1: the Crown's share of a prize by the port where she is sold: 10-15%. */
export function shareWords(): string {
  const all = Object.values(GOVERNOR.prizeShare).map((s) => Math.round(s * 100));
  return `${Math.min(...all)}-${Math.max(...all)}%`;
}
const BAD_SPEECH = 'I HAVE HEARD OF YOU, AND NOTHING GOOD. FIRST MEND YOUR NAME, THEN WE TALK ABOUT WORK.';
const HERO_SPEECH = 'THE HERO OF THE ISLANDS! THE BEST CHAIR FOR THE CAPTAIN, AND THE BEST PAY.';

export function governorView(world: World, me: ShipState, index: number, picked: string, ports: readonly Port[] = PORTS): LevelsView | null {
  const c = world.career;
  const hosts = hostsOf(ports[index]);
  const host = hosts.find((h) => h === picked) ?? hosts[0];
  if (!c || c.shipId !== me.id || !host) return null;
  const words = HOST_WORDS[host];
  const gold = Math.floor(goldOf(world, me));
  const angry = !!me.foes?.includes(host);
  const mine = c.letter?.from === host;
  const row = (deal: GovernorDeal, faction: string, more: Omit<LevelRow, 'key' | 'level' | 'max' | 'canBuy' | 'note'>): LevelRow => {
    const problem = governorProblem(world, me, index, deal, faction, gold, ports);
    return { key: `${deal}:${faction}`, level: 0, max: 0, canBuy: problem === null, note: problem ? REFUSED[problem] : '', ...more };
  };
  const rows: LevelRow[] = [];
  for (const { faction, broker } of speaksFor(host, me)) {
    if (!me.foes?.includes(faction)) continue;
    const price = pardonPrice(c, faction, broker, GOVERNOR, me, host);
    const later = pardonPrice({ pardons: { ...c.pardons, [faction]: (c.pardons?.[faction] ?? 0) + 1 } }, faction, broker, GOVERNOR, me, host);
    rows.push(row('pardon', faction, {
      name: `PEACE WITH ${factionName(faction)}`, now: [], nextName: broker ? `HE SPEAKS FOR THEM, ${price.fee} GOLD IS HIS` : 'THEY FORGET WHAT YOU DID',
      next: [{ text: 'SHIPS, PORTS, VILLAGES LET YOU PASS', good: true }, { text: `THE NEXT TIME IT COSTS ${later.gold}`, good: false }],
      button: `${price.gold} GOLD`, question: `PEACE WITH ${factionName(faction)} FOR ${price.gold} GOLD?`, warning: 'IF YOU ARE SEEN ATTACKING THEM AGAIN, THE PEACE IS OVER.',
    }));
  }
  // REP-1: gold for a bad name with him
  if (!angry && standingOf(me, host) < 0) {
    const mend = mendProblem(world, me, host, ports);
    const now = standingOf(me, host);
    rows.push({
      key: `mend:${host}`, level: 0, max: 0, canBuy: mend === null, note: mend ? MEND_REFUSED[mend] : '', name: `YOUR NAME HERE: ${now}`, now: [], nextName: host === 'pirates' ? 'A BARREL OF RUM FOR THE BROTHERS' : 'A GIFT FOR THE HOSPITAL',
      next: [{ text: `YOUR NAME: ${now + 1}`, good: true }], button: `${mendPrice(me, host)} GOLD`, question: `${mendPrice(me, host)} GOLD FOR A BETTER NAME?`, warning: 'JOBS DONE MEND IT TOO, AND THEY PAY.',
    });
  }
  // CR-3b: his work of the day, or the job of his you are on
  const running = contractOf(world, me.id);
  const word = dropPrice(me, host, false);
  const promise = promiseWords(host, false, word.by, word.cheat);
  const job = angry ? null : governorJob(world, me, index, host, ports, slotOf(world));
  if (running?.payer === host) {
    rows.push({ ...row('job', host, {
      name: running.kind === 'warrant' ? 'YOU HUNT FOR HIM' : 'A MERCHANT IS IN YOUR CARE', now: [], nextName: running.toName ?? '',
      next: [{ text: `${running.pay}${plus(running.bonus)} GOLD WHEN IT IS DONE`, good: true }, { text: `IF YOU GIVE IT UP: ${dropWords(dropCost(world, me, running, ports))}`, good: false }], button: 'UNDER WAY', question: '', warning: '',
    }), note: 'SEE YOUR GOALS' });
  } else if (job?.kind === 'warrant') {
    rows.push(row('job', host, {
      name: `HUNT ${job.toName}`, now: [], nextName: 'SINK HIM OR TAKE HIM YOURSELF',
      next: [{ text: `${job.pay}${plus(jobBonus(me, host, job.pay))} GOLD${c.letter && mine ? ', MORE FOR OUR PRIVATEER' : ''}`, good: true }, { text: `MY SPIES SEND WORD EVERY ${JOBS.warrant.newsMinutes} MINUTES`, good: true }],
      button: 'TAKE IT', question: `HUNT ${job.toName} FOR ${job.pay} GOLD?`, warning: `IF SOMEBODY ELSE SINKS HIM FIRST, THERE IS NO PAY. ${promise}`,
    }));
  } else if (job) {
    const ward = world.ships.find((s) => s.id === job.wardId);
    rows.push(row('job', host, {
      name: `GUARD OUR SHIP TO ${job.toName.toUpperCase()}`, now: [], nextName: `THE ${ward ? huntName(ward) : 'MERCHANT'}, ${(job.km ?? 0).toFixed(1)} KM`,
      next: [{ text: `${job.pay}${plus(jobBonus(me, host, job.pay))} GOLD WHEN SHE IS IN PORT`, good: true }, { text: job.raiders === 1 ? 'A PIRATE WAITS FOR HER' : `${job.raiders} PIRATES WAIT FOR HER`, good: false }],
      button: 'TAKE IT', question: `GUARD THE MERCHANT TO ${job.toName.toUpperCase()} FOR ${job.pay} GOLD?`,
      warning: `SHE PUTS TO SEA AT ONCE. KEEP BY HER: SHE WAITS A LITTLE, BUT NOT FOR EVER. IF SHE IS SUNK OR TAKEN, THERE IS NO PAY. ${promise}`,
    }));
  }
  if (c.letter && mine) {
    rows.push(row('return', c.letter.against, {
      name: `YOUR LETTER AGAINST ${factionName(c.letter.against)}`,
      now: [{ text: `${c.letter.ships} ${c.letter.ships === 1 ? 'SHIP' : 'SHIPS'}, ${c.letter.paid} GOLD PAID`, good: true }, { text: `${rewardWords()} A SHIP`, good: true }, ...(c.letter.share ? [{ text: `${c.letter.share} GOLD WAS THE CROWN'S SHARE`, good: false }] : [])],
      nextName: 'IF YOU GIVE IT BACK', next: [{ text: 'FREE TO TAKE ANOTHER', good: true }, { text: 'NO REWARD, PLAIN PRICES', good: false }],
      button: 'GIVE BACK', question: 'GIVE THE LETTER BACK?', warning: 'THE GOLD YOU PAID FOR IT DOES NOT COME BACK.',
    }));
  } else {
    const price = letterPrice(me, host);
    for (const f of letterFoes(host)) {
      rows.push(row('letter', f, {
        name: `LETTER AGAINST ${factionName(f)}`, now: [], nextName: 'A LETTER OF MARQUE',
        next: [{ text: `${rewardWords()} FOR EVERY ${OF[f] ?? ''} SHIP`, good: true }, { text: 'OUR PORTS ASK YOU HALF', good: true }, { text: `THE CROWN'S SHARE OF A PRIZE: ${shareWords()}`, good: false }],
        button: `${price} GOLD`, question: `A LETTER AGAINST ${factionName(f)} FOR ${price} GOLD?`,
        warning: `${factionName(host)} PAYS FOR EVERY ${OF[f] ?? ''} SHIP YOU SINK OR TAKE. IT DOES NOT HIDE YOU: WHO SEES YOU ATTACK STILL TELLS. OF EVERY PRIZE YOU SELL THE CROWN TAKES A SHARE, BY THE CUSTOM OF THE PORT. ONE LETTER AT A TIME. STRIKE ${factionName(host)} AND IT IS GONE.`,
      }));
    }
  }
  return {
    title: words.name,
    line: `${words.office}   PURSE: ${gold} GOLD`,
    speech: angry ? words.angry : !receives(host, me) ? 'A BROTHER WHO BREAKS HIS WORD IS NO BROTHER. OUT.' : !trusts(host, me) ? BAD_SPEECH : levelWith(me, host).key === 'hero' ? HERO_SPEECH : mine ? words.ours : c.letter && letterFoes(host).length > 0 ? words.taken : words.calm,
    pictureKey: `host-${host}`,
    pictureW: HOST_W,
    pictureH: HOST_H,
    picture: (h) => hostPicture(host, h),
    rows,
    ...(hosts.length > 1 ? { tabs: hosts.map((h) => ({ key: h, label: HOST_WORDS[h].tab, on: h === host, alert: speaksFor(h, me).some((s) => !!me.foes?.includes(s.faction)) })) } : {}),
  };
}

/** What the captain hears about letters and pardons. */
export function governorMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean } | null {
  if (e.type === 'peaceBought' && e.shipId === myId) return { title: `PEACE WITH ${factionName(e.faction)}`, line: `${e.gold} GOLD PAID: THEIR SHIPS, PORTS AND VILLAGES LET YOU PASS`, good: true };
  if (e.type !== 'letter' || e.shipId !== myId) return null;
  const from = factionName(e.from);
  if (e.state === 'given') return { title: 'LETTER OF MARQUE', line: `${from} PAYS YOU FOR EVERY ${OF[e.against] ?? ''} SHIP YOU SINK OR TAKE. HER PORTS ASK YOU HALF`, good: true };
  if (e.state === 'returned') return { title: 'THE LETTER IS BACK', line: `YOU SERVE ${from} NO MORE`, good: true };
  if (e.state === 'lost') return { title: 'YOUR LETTER IS GONE', line: `YOU STRUCK ${from}, WHO SIGNED IT`, good: false };
  return e.gold > 0 ? { title: `${from} PAYS YOU`, line: `${e.gold} GOLD FOR THE ${OF[e.against] ?? ''} SHIP`, good: true } : { title: `${from} CANNOT PAY`, line: 'THE CROWN HAS NO GOLD LEFT', good: false };
}
