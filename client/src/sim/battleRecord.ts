// LOG-1: keeps the report of a fight while it goes on and hands it out at its end as the event `battleReport`.
// It only watches: no random draw, no number of the fight is changed here.
import type { BattleReport, Mind, OpenReport, ReportEnd, ReportRound, World } from './types';

/** A computer's order comes (or a person's: no mind): it is the reason of the next round. */
export function noteMind(rec: OpenReport | undefined, mind: Mind | undefined): void {
  if (!rec) return;
  if (mind) rec.mind = mind;
  else delete rec.mind;
}

export function addRound(rec: OpenReport | undefined, round: ReportRound): void {
  if (!rec) return;
  rec.rounds.push(round);
  rec.lostA += round.lostA;
  rec.lostD += round.lostD;
  delete rec.late;
}

/** The fight is over: the report goes out. */
export function closeReport(world: World, rec: OpenReport | undefined, end: ReportEnd, gold = 0): void {
  if (!rec) return;
  const { mind, whyA: _a, whyD: _d, late: _l, ...kept } = rec;
  const report: BattleReport = { ...kept, to: world.tick, end, gold };
  if (mind && (end === 'withdrew' || end === 'declined')) {
    report.endWhy = mind.why;
    if (mind.score !== undefined) report.endScore = mind.score;
  }
  world.events.push({ type: 'battleReport', shipId: rec.attId, report });
}
